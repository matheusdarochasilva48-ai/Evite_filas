-- Nome de exibição definitivo: a pessoa escolhe uma única vez.
-- Depois de salvo, o próprio usuário não consegue mais trocar;
-- troca só manualmente pelo administrador (banco/service_role).
drop policy if exists usuarios_atualizam_proprio_nome on public.perfis;
create policy usuarios_atualizam_proprio_nome on public.perfis
  for update to authenticated
  using (
    user_id = (select auth.uid())
    and (nome_exibicao is null or btrim(nome_exibicao) = '')
  )
  with check (
    user_id = (select auth.uid())
    and nome_exibicao is not null
    and btrim(nome_exibicao) <> ''
  );
