-- Arte da carteirinha anexada pela prefeitura (demonstração para outras
-- prefeituras, 31/12/2026). Uma linha por face: ciptea-frente,
-- ciptea-verso, girassol-frente, girassol-verso. A imagem fica no bucket
-- público arte-carteirinha (é arte de demonstração, sem dado pessoal);
-- só a equipe escreve, todo mundo lê a arte ativa.
create table if not exists public.arte_carteirinha (
  chave text primary key check (chave in ('ciptea-frente', 'ciptea-verso', 'girassol-frente', 'girassol-verso')),
  caminho text not null,
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references auth.users (id)
);

alter table public.arte_carteirinha enable row level security;

drop policy if exists arte_carteirinha_leitura_publica on public.arte_carteirinha;
create policy arte_carteirinha_leitura_publica
  on public.arte_carteirinha for select
  to anon, authenticated
  using (true);

drop policy if exists arte_carteirinha_escrita_equipe on public.arte_carteirinha;
create policy arte_carteirinha_escrita_equipe
  on public.arte_carteirinha for all
  to authenticated
  using (exists (
    select 1 from public.perfis
    where perfis.user_id = auth.uid() and perfis.papel = 'equipe'
  ))
  with check (exists (
    select 1 from public.perfis
    where perfis.user_id = auth.uid() and perfis.papel = 'equipe'
  ));

grant select on public.arte_carteirinha to anon, authenticated;
grant insert, update, delete on public.arte_carteirinha to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'arte-carteirinha',
  'arte-carteirinha',
  true,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
)
on conflict (id) do update
set
  public = true,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists arte_carteirinha_storage_escrita_equipe on storage.objects;
create policy arte_carteirinha_storage_escrita_equipe
  on storage.objects for all
  to authenticated
  using (
    bucket_id = 'arte-carteirinha'
    and exists (
      select 1 from public.perfis
      where perfis.user_id = auth.uid() and perfis.papel = 'equipe'
    )
  )
  with check (
    bucket_id = 'arte-carteirinha'
    and exists (
      select 1 from public.perfis
      where perfis.user_id = auth.uid() and perfis.papel = 'equipe'
    )
  );
