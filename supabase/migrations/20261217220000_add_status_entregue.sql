-- Status final "entregue": fecha o ciclo da solicitação
-- (recebida -> em análise -> aprovada -> emitida ->
--  disponível para retirada -> entregue).
-- Registra quando a carteirinha foi entregue e qual pessoa da
-- equipe marcou a entrega. Migration idempotente: pode rodar
-- mais de uma vez sem erro.

alter table public.solicitacoes
  add column if not exists entregue_em timestamptz;

alter table public.solicitacoes
  add column if not exists entregue_por uuid
    references auth.users(id) on delete set null;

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
      'disponivel_para_retirada',
      'entregue'
    )
  );

-- Carteirinha entregue mantém QR do laudo (conferência rápida, sem senha).
update public.solicitacoes
set qr_token = gen_random_uuid()
where status = 'entregue'
  and qr_token is null;

-- Quem já retirou a carteirinha também pode pedir segunda via.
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
        and status in ('emitida', 'disponivel_para_retirada', 'entregue')
    )
  );
