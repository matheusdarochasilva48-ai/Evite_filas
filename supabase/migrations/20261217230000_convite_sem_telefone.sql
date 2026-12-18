-- Convite sem telefone como credencial (decisão de 17/12/2026):
-- o acesso do cidadão é pelo CPF do titular; o telefone/WhatsApp é só
-- contato para a equipe enviar o convite manualmente. Sem WhatsApp, a
-- equipe entrega código e link presencialmente.
-- NÃO aplicar em produção sem o ok do Matheus no lançamento, junto com a
-- publicação das funções create-applicant-invite e activate-applicant.

-- Telefone do convite vira opcional (registro de contato, quando houver).
alter table public.convites_solicitantes
  alter column telefone drop not null;

-- Validação do convite só com protocolo + código (16 dígitos, hash).
create or replace function public.validar_convite_solicitante(
  p_protocolo text,
  p_codigo_hash text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  convite public.convites_solicitantes%rowtype;
begin
  if p_codigo_hash !~ '^[0-9a-f]{64}$' then
    return null;
  end if;

  select c.*
  into convite
  from public.convites_solicitantes c
  join public.solicitacoes s on s.id = c.solicitacao_id
  where s.protocolo = p_protocolo
    and c.usado_em is null
    and c.revogado_em is null
  order by c.criado_em desc
  limit 1;

  if not found
    or convite.expira_em <= now()
    or convite.codigo_hash <> p_codigo_hash
  then
    return null;
  end if;

  return convite.solicitacao_id;
end;
$$;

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
      select 1
      from public.perfis
      where user_id = p_user_id
        and papel <> 'solicitante'
    )
  then
    return false;
  end if;

  update public.solicitacoes
  set solicitante_user_id = p_user_id
  where id = convite.solicitacao_id
    and solicitante_user_id is null;

  if not found then
    return false;
  end if;

  insert into public.perfis (user_id, papel)
  values (p_user_id, 'solicitante')
  on conflict (user_id) do nothing;

  update public.convites_solicitantes
  set usado_em = now()
  where id = convite.id;

  return true;
end;
$$;

revoke all on function public.validar_convite_solicitante(text, text)
  from public, anon, authenticated;
revoke all on function public.finalizar_ativacao_solicitante(text, text, uuid)
  from public, anon, authenticated;
grant execute on function public.validar_convite_solicitante(text, text)
  to service_role;
grant execute on function public.finalizar_ativacao_solicitante(text, text, uuid)
  to service_role;

-- Remove as versões antigas que exigiam telefone, para ninguém chamar
-- a validação antiga por engano depois do lançamento.
drop function if exists public.validar_convite_solicitante(text, text, text);
drop function if exists public.finalizar_ativacao_solicitante(text, text, text, uuid);
