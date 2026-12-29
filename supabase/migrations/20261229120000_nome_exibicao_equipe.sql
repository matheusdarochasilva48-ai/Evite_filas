-- Nome de exibição da equipe: histórico mostra o nome escolhido
-- em vez do e-mail de login.
alter table public.perfis add column if not exists nome_exibicao text;

-- Cada pessoa só atualiza o próprio nome_exibicao:
-- grant apenas nesta coluna (papel/cpf_titular seguem sem UPDATE)
-- e policy restrita ao próprio user_id.
grant update (nome_exibicao) on public.perfis to authenticated;

drop policy if exists usuarios_atualizam_proprio_nome on public.perfis;
create policy usuarios_atualizam_proprio_nome on public.perfis
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
