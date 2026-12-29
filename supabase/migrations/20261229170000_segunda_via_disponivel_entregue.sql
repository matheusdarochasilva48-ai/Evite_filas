-- Segunda via ganha as mesmas etapas finais da primeira via:
-- emitida -> disponivel_para_retirada -> entregue.
alter table public.solicitacoes_segundavia
  drop constraint if exists solicitacoes_segundavia_status_check;

alter table public.solicitacoes_segundavia
  add constraint solicitacoes_segundavia_status_check
  check (status in (
    'pendente',
    'em_analise',
    'aprovada',
    'recusada',
    'emitida',
    'disponivel_para_retirada',
    'entregue'
  ));

alter table public.solicitacoes_segundavia
  add column if not exists disponivel_em timestamptz,
  add column if not exists entregue_em timestamptz;

-- Uma segunda via ativa por pedido até a entrega (antes liberava
-- novo pedido já na emissão).
drop index if exists public.solicitacoes_segundavia_uma_ativa_por_pedido_idx;

create unique index solicitacoes_segundavia_uma_ativa_por_pedido_idx
  on public.solicitacoes_segundavia (solicitacao_id)
  where status in (
    'pendente',
    'em_analise',
    'aprovada',
    'emitida',
    'disponivel_para_retirada'
  );
