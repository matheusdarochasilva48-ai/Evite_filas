create table public.solicitacoes (
  id uuid primary key,
  protocolo text not null unique,
  tipo_carteirinha text not null check (tipo_carteirinha in ('ciptea', 'girassol')),
  dados jsonb not null check (jsonb_typeof(dados) = 'object'),
  whatsapp_contato text,
  solicitante_user_id uuid references auth.users(id) on delete set null,
  laudo_path text not null unique,
  foto_path text not null unique,
  status text not null default 'enviando_anexos'
    check (status in ('enviando_anexos', 'recebida', 'em_analise', 'aprovada', 'recusada', 'emitida')),
  qr_token uuid unique,
  criado_em timestamptz not null default now()
);

create index solicitacoes_status_criado_em_idx
  on public.solicitacoes (status, criado_em desc);

alter table public.solicitacoes enable row level security;
revoke all on table public.solicitacoes from public, anon, authenticated;
grant select on table public.solicitacoes to authenticated;
grant all on table public.solicitacoes to service_role;

create policy solicitantes_leem_seus_pedidos
  on public.solicitacoes
  for select
  to authenticated
  using (solicitante_user_id = (select auth.uid()));

create table public.perfis (
  user_id uuid primary key references auth.users(id) on delete cascade,
  papel text not null check (papel in ('solicitante', 'equipe')),
  criado_em timestamptz not null default now()
);

alter table public.perfis enable row level security;
revoke all on table public.perfis from public, anon, authenticated;
grant select on table public.perfis to authenticated;
grant all on table public.perfis to service_role;

create policy usuarios_leem_proprio_perfil
  on public.perfis
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create table public.convites_solicitantes (
  id uuid primary key default gen_random_uuid(),
  solicitacao_id uuid not null references public.solicitacoes(id) on delete cascade,
  telefone text not null check (telefone ~ '^\+55[1-9][0-9]9[0-9]{8}$'),
  codigo_hash text not null unique check (codigo_hash ~ '^[0-9a-f]{64}$'),
  criado_por uuid not null references auth.users(id),
  expira_em timestamptz not null,
  usado_em timestamptz,
  revogado_em timestamptz,
  criado_em timestamptz not null default now()
);

create index convites_solicitantes_solicitacao_criado_idx
  on public.convites_solicitantes (solicitacao_id, criado_em desc);

alter table public.convites_solicitantes enable row level security;
revoke all on table public.convites_solicitantes from public, anon, authenticated;
grant all on table public.convites_solicitantes to service_role;

create or replace function public.validar_convite_solicitante(
  p_protocolo text,
  p_codigo_hash text,
  p_telefone text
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
  then
    return null;
  end if;

  if convite.codigo_hash <> p_codigo_hash
    or convite.telefone <> p_telefone
  then
    return null;
  end if;

  return convite.solicitacao_id;
end;
$$;

create or replace function public.finalizar_ativacao_solicitante(
  p_protocolo text,
  p_codigo_hash text,
  p_telefone text,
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
    or convite.telefone <> p_telefone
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
    and whatsapp_contato = p_telefone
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

revoke all on function public.validar_convite_solicitante(text, text, text)
  from public, anon, authenticated;
revoke all on function public.finalizar_ativacao_solicitante(text, text, text, uuid)
  from public, anon, authenticated;
grant execute on function public.validar_convite_solicitante(text, text, text)
  to service_role;
grant execute on function public.finalizar_ativacao_solicitante(text, text, text, uuid)
  to service_role;

create table public.solicitacoes_segundavia (
  id uuid primary key default gen_random_uuid(),
  solicitacao_id uuid not null references public.solicitacoes(id) on delete cascade,
  solicitante_user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pendente'
    check (status in ('pendente', 'em_analise', 'aprovada', 'recusada', 'emitida')),
  criado_em timestamptz not null default now()
);

create unique index solicitacoes_segundavia_uma_ativa_por_pedido_idx
  on public.solicitacoes_segundavia (solicitacao_id)
  where status in ('pendente', 'em_analise', 'aprovada');

alter table public.solicitacoes_segundavia enable row level security;
revoke all on table public.solicitacoes_segundavia from public, anon, authenticated;
grant select, insert on table public.solicitacoes_segundavia to authenticated;
grant all on table public.solicitacoes_segundavia to service_role;

create policy solicitantes_leem_suas_segundas_vias
  on public.solicitacoes_segundavia
  for select
  to authenticated
  using (solicitante_user_id = (select auth.uid()));

create policy solicitantes_pedem_segunda_via
  on public.solicitacoes_segundavia
  for insert
  to authenticated
  with check (
    solicitante_user_id = (select auth.uid())
    and status = 'pendente'
    and exists (
      select 1
      from public.solicitacoes
      where id = solicitacao_id
        and solicitante_user_id = (select auth.uid())
        and status = 'emitida'
    )
  );

alter publication supabase_realtime add table public.solicitacoes;
alter publication supabase_realtime add table public.solicitacoes_segundavia;

create table public.limites_envio_publico (
  fingerprint text primary key check (fingerprint ~ '^[0-9a-f]{64}$'),
  inicio_janela timestamptz not null,
  tentativas integer not null check (tentativas > 0)
);

alter table public.limites_envio_publico enable row level security;
revoke all on table public.limites_envio_publico from public, anon, authenticated;
grant all on table public.limites_envio_publico to service_role;

create or replace function public.consumir_limite_envio_publico(p_fingerprint text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  permitido boolean;
begin
  if p_fingerprint !~ '^[0-9a-f]{64}$' then
    raise exception 'Fingerprint inválido';
  end if;

  delete from public.limites_envio_publico
  where inicio_janela < now() - interval '2 days';

  insert into public.limites_envio_publico as limite (fingerprint, inicio_janela, tentativas)
  values (p_fingerprint, now(), 1)
  on conflict (fingerprint) do update
  set
    inicio_janela = case
      when limite.inicio_janela <= now() - interval '1 hour' then now()
      else limite.inicio_janela
    end,
    tentativas = case
      when limite.inicio_janela <= now() - interval '1 hour' then 1
      else limite.tentativas + 1
    end
  where limite.inicio_janela <= now() - interval '1 hour'
     or limite.tentativas < 20
  returning true into permitido;

  return coalesce(permitido, false);
end;
$$;

revoke all on function public.consumir_limite_envio_publico(text) from public, anon, authenticated;
grant execute on function public.consumir_limite_envio_publico(text) to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'solicitacao-laudos',
    'solicitacao-laudos',
    false,
    20971520,
    array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'solicitacao-fotos',
    'solicitacao-fotos',
    false,
    5242880,
    array['image/jpeg', 'image/png', 'image/webp']
  )
on conflict (id) do update
set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
