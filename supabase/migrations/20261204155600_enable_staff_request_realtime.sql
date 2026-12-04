create policy equipe_le_solicitacoes_em_tempo_real
  on public.solicitacoes
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.perfis
      where user_id = (select auth.uid())
        and papel = 'equipe'
    )
  );
