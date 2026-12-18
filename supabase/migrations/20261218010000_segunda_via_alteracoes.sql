-- Segunda via: registra o que o solicitante precisa mudar
-- (número, foto, laudo ou outros dados) e os novos valores informados.
alter table public.solicitacoes_segundavia
  add column if not exists alteracoes jsonb;
