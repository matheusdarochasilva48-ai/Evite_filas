-- CPF do titular como identidade única (decisão de 18/12/2026):
-- o login é sempre o CPF de quem usa a carteirinha, independente de
-- quem preencheu; a conta enxerga TODAS as solicitações daquele CPF
-- (Girassol, CIPTEA e segundas vias), não só a do convite. O convite é
-- só a chave para criar a senha da conta daquele CPF.
-- NÃO aplicar em produção sem o ok do Matheus no lançamento, junto com
-- a publicação das funções activate-applicant e verificar-cpf-titular.

alter table public.perfis
  add column if not exists cpf_titular text
    check (cpf_titular is null or cpf_titular ~ '^[0-9]{11}$');

create unique index if not exists perfis_cpf_titular_unico_idx
  on public.perfis (cpf_titular)
  where cpf_titular is not null;

create index if not exists solicitacoes_cpf_titular_idx
  on public.solicitacoes ((regexp_replace(coalesce(dados ->> 'cpf', ''), '\D', '', 'g')));

-- Backfill: perfil de solicitante recebe o CPF das solicitações já
-- vinculadas (só quando é um único CPF, sem ambiguidade).
update public.perfis p
set cpf_titular = sub.cpf
from (
  select solicitante_user_id,
         min(regexp_replace(coalesce(dados ->> 'cpf', ''), '\D', '', 'g')) as cpf
  from public.solicitacoes
  where solicitante_user_id is not null
  group by solicitante_user_id
  having count(distinct regexp_replace(coalesce(dados ->> 'cpf', ''), '\D', '', 'g')) = 1
) sub
where p.user_id = sub.solicitante_user_id
  and p.papel = 'solicitante'
  and p.cpf_titular is null
  and sub.cpf ~ '^[0-9]{11}$';

-- Vincula à conta todas as solicitações do mesmo CPF ainda sem conta.
update public.solicitacoes s
set solicitante_user_id = p.user_id
from public.perfis p
where p.papel = 'solicitante'
  and p.cpf_titular is not null
  and s.solicitante_user_id is null
  and regexp_replace(coalesce(s.dados ->> 'cpf', ''), '\D', '', 'g') = p.cpf_titular;

-- Ativação: convite cria a senha e vincula TODAS as solicitações do CPF.
create or replace function public.finalizar_ativacao_solicitante(
  p_protocolo text,
  p_codigo_hash text,
  p_user_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  convite public.convites_solicitantes%rowtype;
  v_cpf text;
begin
  if p_codigo_hash !~ '^[0-9a-f]{64}$' then
    return false;
  end if;

  select c.*
  into convite
  from public.convites_solicitantes c
  join public.solicitacoes s on s.id = c.solicitacao_id
  where s.protocolo = p_protocolo
    and c.usado_em is null
    and c.revogado_em is null
  order by c.criado_em desc
  limit 1
  for update of c;

  if not found
    or convite.expira_em <= now()
    or convite.codigo_hash <> p_codigo_hash
    or exists (
      select 1 from public.perfis
      where user_id = p_user_id and papel <> 'solicitante'
    )
  then
    return false;
  end if;

  select regexp_replace(coalesce(dados ->> 'cpf', ''), '\D', '', 'g')
  into v_cpf
  from public.solicitacoes
  where id = convite.solicitacao_id;

  if v_cpf !~ '^[0-9]{11}$' then
    return false;
  end if;

  insert into public.perfis (user_id, papel, cpf_titular)
  values (p_user_id, 'solicitante', v_cpf)
  on conflict (user_id) do update
    set cpf_titular = coalesce(public.perfis.cpf_titular, excluded.cpf_titular);

  update public.solicitacoes
  set solicitante_user_id = p_user_id
  where solicitante_user_id is null
    and regexp_replace(coalesce(dados ->> 'cpf', ''), '\D', '', 'g') = v_cpf;

  update public.convites_solicitantes
  set usado_em = now()
  where id = convite.id;

  return true;
end;
$$;

revoke all on function public.finalizar_ativacao_solicitante(text, text, uuid)
  from public, anon, authenticated;
grant execute on function public.finalizar_ativacao_solicitante(text, text, uuid)
  to service_role;

-- Leitura pelo CPF do perfil, além do vínculo direto: solicitação nova
-- do mesmo CPF aparece na conta mesmo antes de qualquer novo convite.
drop policy if exists solicitantes_leem_seus_pedidos on public.solicitacoes;
create policy solicitantes_leem_seus_pedidos
  on public.solicitacoes
  for select
  to authenticated
  using (
    solicitante_user_id = (select auth.uid())
    or exists (
      select 1 from public.perfis p
      where p.user_id = (select auth.uid())
        and p.papel = 'solicitante'
        and p.cpf_titular is not null
        and regexp_replace(coalesce(dados ->> 'cpf', ''), '\D', '', 'g') = p.cpf_titular
    )
  );

drop policy if exists solicitantes_leem_suas_segundas_vias
  on public.solicitacoes_segundavia;
create policy solicitantes_leem_suas_segundas_vias
  on public.solicitacoes_segundavia
  for select
  to authenticated
  using (
    solicitante_user_id = (select auth.uid())
    or exists (
      select 1
      from public.solicitacoes s
      join public.perfis p
        on p.user_id = (select auth.uid())
       and p.papel = 'solicitante'
       and p.cpf_titular is not null
       and regexp_replace(coalesce(s.dados ->> 'cpf', ''), '\D', '', 'g') = p.cpf_titular
      where s.id = solicitacao_id
    )
  );

drop policy if exists solicitantes_pedem_segunda_via
  on public.solicitacoes_segundavia;
create policy solicitantes_pedem_segunda_via
  on public.solicitacoes_segundavia
  for insert
  to authenticated
  with check (
    solicitante_user_id = (select auth.uid())
    and status = 'pendente'
    and exists (
      select 1
      from public.solicitacoes s
      where s.id = solicitacao_id
        and s.status in ('emitida', 'disponivel_para_retirada', 'entregue')
        and (
          s.solicitante_user_id = (select auth.uid())
          or exists (
            select 1 from public.perfis p
            where p.user_id = (select auth.uid())
              and p.papel = 'solicitante'
              and p.cpf_titular is not null
              and regexp_replace(coalesce(s.dados ->> 'cpf', ''), '\D', '', 'g') = p.cpf_titular
          )
        )
    )
  );
