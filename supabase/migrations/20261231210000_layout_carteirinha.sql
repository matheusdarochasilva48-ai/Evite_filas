-- Layout (posições dos campos) da carteirinha, editável no editor visual
-- da equipe (Fase 1 multi-prefeitura, 31/12/2026). Uma linha por face:
-- ciptea-frente, ciptea-verso, girassol-frente, girassol-verso. O JSON
-- guarda posição/tamanho/fonte/alinhamento/cor/visível de cada campo.
-- Sem linha, valem as posições padrão do código. Leitura pública do
-- layout ativo (não tem dado pessoal); só a equipe escreve.
create table if not exists public.layout_carteirinha (
  chave text primary key check (chave in ('ciptea-frente', 'ciptea-verso', 'girassol-frente', 'girassol-verso')),
  campos jsonb not null,
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references auth.users (id)
);

alter table public.layout_carteirinha enable row level security;

drop policy if exists layout_carteirinha_leitura_publica on public.layout_carteirinha;
create policy layout_carteirinha_leitura_publica
  on public.layout_carteirinha for select
  to anon, authenticated
  using (true);

drop policy if exists layout_carteirinha_escrita_equipe on public.layout_carteirinha;
create policy layout_carteirinha_escrita_equipe
  on public.layout_carteirinha for all
  to authenticated
  using (exists (
    select 1 from public.perfis
    where perfis.user_id = auth.uid() and perfis.papel = 'equipe'
  ))
  with check (exists (
    select 1 from public.perfis
    where perfis.user_id = auth.uid() and perfis.papel = 'equipe'
  ));

grant select on public.layout_carteirinha to anon, authenticated;
grant insert, update, delete on public.layout_carteirinha to authenticated;
