-- Segunda via: pessoa escolhe o polo de retirada novamente no pedido.
alter table public.solicitacoes_segundavia
  add column if not exists polo_retirada text;

alter table public.solicitacoes_segundavia
  drop constraint if exists solicitacoes_segundavia_polo_retirada_check;

alter table public.solicitacoes_segundavia
  add constraint solicitacoes_segundavia_polo_retirada_check
  check (polo_retirada is null or polo_retirada in ('polo-1', 'polo-2', 'polo-3'));
