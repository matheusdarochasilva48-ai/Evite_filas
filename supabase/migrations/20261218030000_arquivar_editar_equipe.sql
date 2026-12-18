-- Arquivar e editar pela equipe (decisão de 18/12/2026):
-- arquivar tira a solicitação da fila sem apagar histórico nem documentos;
-- excluir continua existindo só para teste ou erro grave, com confirmação
-- forte digitando o protocolo na tela. A edição pela equipe corrige erro
-- sério de preenchimento sem a pessoa refazer tudo, e cada ação fica
-- registrada com quem fez, quando e quais campos mudaram (sem duplicar
-- os valores pessoais no histórico).
-- NÃO aplicar em produção sem o ok do Matheus no lançamento, junto com
-- a publicação das funções gerenciar-solicitacao-equipe e
-- list-applicant-requests atualizada.

alter table public.solicitacoes
  add column if not exists arquivada_em timestamptz,
  add column if not exists arquivada_por uuid
    references auth.users(id) on delete set null;

create index if not exists solicitacoes_arquivadas_idx
  on public.solicitacoes (arquivada_em desc)
  where arquivada_em is not null;

create table if not exists public.solicitacoes_historico_equipe (
  id uuid primary key default gen_random_uuid(),
  solicitacao_id uuid not null
    references public.solicitacoes(id) on delete cascade,
  acao text not null
    check (acao in ('edicao', 'arquivamento', 'desarquivamento')),
  campos_alterados text[] not null default '{}',
  responsavel_user_id uuid references auth.users(id) on delete set null,
  responsavel_email text,
  criado_em timestamptz not null default now()
);

create index if not exists solicitacoes_historico_equipe_solicitacao_idx
  on public.solicitacoes_historico_equipe (solicitacao_id, criado_em desc);

alter table public.solicitacoes_historico_equipe enable row level security;
revoke all on table public.solicitacoes_historico_equipe
  from public, anon, authenticated;
grant all on table public.solicitacoes_historico_equipe to service_role;

-- Aplica arquivar/desarquivar/editar e grava o histórico na mesma
-- transação: ou acontece tudo, ou nada. Chamada só pela função da
-- equipe (service_role), que já validou papel e campos.
create or replace function public.gerenciar_solicitacao_equipe(
  p_solicitacao_id uuid,
  p_acao text,
  p_responsavel_user_id uuid,
  p_responsavel_email text,
  p_dados jsonb default null,
  p_whatsapp_contato text default null,
  p_campos_alterados text[] default '{}'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_arquivada_em timestamptz;
begin
  if p_acao not in ('edicao', 'arquivamento', 'desarquivamento') then
    raise exception 'ACAO_INVALIDA';
  end if;

  select arquivada_em
    into v_arquivada_em
    from public.solicitacoes
    where id = p_solicitacao_id
    for update;

  if not found then
    raise exception 'SOLICITACAO_NAO_ENCONTRADA';
  end if;

  if p_acao = 'arquivamento' then
    if v_arquivada_em is not null then
      raise exception 'JA_ARQUIVADA';
    end if;
    update public.solicitacoes
      set arquivada_em = now(),
          arquivada_por = p_responsavel_user_id
      where id = p_solicitacao_id;
  elsif p_acao = 'desarquivamento' then
    if v_arquivada_em is null then
      raise exception 'NAO_ARQUIVADA';
    end if;
    update public.solicitacoes
      set arquivada_em = null,
          arquivada_por = null
      where id = p_solicitacao_id;
  else
    if p_dados is null or jsonb_typeof(p_dados) <> 'object' then
      raise exception 'DADOS_INVALIDOS';
    end if;
    update public.solicitacoes
      set dados = p_dados,
          whatsapp_contato = p_whatsapp_contato
      where id = p_solicitacao_id;
  end if;

  insert into public.solicitacoes_historico_equipe (
    solicitacao_id,
    acao,
    campos_alterados,
    responsavel_user_id,
    responsavel_email
  ) values (
    p_solicitacao_id,
    p_acao,
    coalesce(p_campos_alterados, '{}'),
    p_responsavel_user_id,
    p_responsavel_email
  );

  return jsonb_build_object(
    'id', p_solicitacao_id,
    'acao', p_acao,
    'arquivadaEm', (
      select arquivada_em
      from public.solicitacoes
      where id = p_solicitacao_id
    )
  );
end;
$$;

revoke all on function public.gerenciar_solicitacao_equipe(
  uuid, text, uuid, text, jsonb, text, text[]
) from public, anon, authenticated;
grant execute on function public.gerenciar_solicitacao_equipe(
  uuid, text, uuid, text, jsonb, text, text[]
) to service_role;
