alter table public.solicitacoes
  drop constraint if exists solicitacoes_status_check;

alter table public.solicitacoes
  add constraint solicitacoes_status_check
  check (
    status in (
      'enviando_anexos',
      'recebida',
      'em_analise',
      'aprovada',
      'recusada',
      'emitida',
      'disponivel_para_retirada'
    )
  );

update public.solicitacoes
set qr_token = gen_random_uuid()
where status in ('aprovada', 'emitida', 'disponivel_para_retirada')
  and qr_token is null;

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
      from public.solicitacoes
      where id = solicitacao_id
        and solicitante_user_id = (select auth.uid())
        and status in ('emitida', 'disponivel_para_retirada')
    )
  );
