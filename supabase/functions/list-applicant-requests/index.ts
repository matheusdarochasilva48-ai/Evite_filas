import { corsHeaders, jsonResponse } from "../_shared/http.ts";
import { createServiceClient, requireStaff } from "../_shared/auth.ts";

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "Método não permitido." }, 405);
  }

  let supabase;
  try {
    supabase = createServiceClient();
  } catch (error) {
    console.error("Configuração do Supabase inválida:", error);
    return jsonResponse({ error: "Serviço indisponível." }, 500);
  }

  const { response } = await requireStaff(request, supabase);
  if (response) return response;

  const { data: requests, error } = await supabase
    .from("solicitacoes")
    .select(
      "id, protocolo, tipo_carteirinha, status, criado_em, solicitante_user_id, whatsapp_contato, dados",
    )
    .neq("status", "enviando_anexos")
    .order("criado_em", { ascending: false })
    .limit(100);

  if (error) {
    console.error("Falha ao listar solicitações sem conta:", error.code);
    return jsonResponse(
      { error: "Não foi possível carregar as solicitações." },
      500,
    );
  }

  const { data: vias, error: viasError } = await supabase
    .from("solicitacoes_segundavia")
    .select("id, solicitacao_id, status, criado_em")
    .in("status", ["pendente", "em_analise", "aprovada"])
    .order("criado_em", { ascending: false })
    .limit(100);

  if (viasError) {
    console.error("Falha ao listar segundas vias:", viasError.code);
    return jsonResponse({
      error: "Não foi possível carregar as segundas vias.",
    }, 500);
  }

  const idsSolicitacoes = [
    ...new Set((vias || []).map((via) => via.solicitacao_id)),
  ];
  const { data: pedidosDasVias, error: pedidosError } = idsSolicitacoes.length
    ? await supabase
      .from("solicitacoes")
      .select("id, protocolo")
      .in("id", idsSolicitacoes)
    : { data: [], error: null };

  if (pedidosError) {
    console.error(
      "Falha ao buscar protocolos das segundas vias:",
      pedidosError.code,
    );
    return jsonResponse({
      error: "Não foi possível carregar as segundas vias.",
    }, 500);
  }
  const protocolos = new Map(
    (pedidosDasVias || []).map((pedido) => [pedido.id, pedido.protocolo]),
  );

  return jsonResponse({
    solicitacoes: (requests || []).map((solicitacao) => ({
      id: solicitacao.id,
      protocolo: solicitacao.protocolo,
      status: solicitacao.status,
      criadoEm: solicitacao.criado_em,
      nome: typeof solicitacao.dados?.nome === "string"
        ? solicitacao.dados.nome
        : "",
      tipoCarteirinha: solicitacao.tipo_carteirinha,
      cidsAprovados: typeof solicitacao.dados?.cidsAprovados === "string"
        ? solicitacao.dados.cidsAprovados
        : "",
      condicaoAprovada: typeof solicitacao.dados?.condicaoAprovada === "string"
        ? solicitacao.dados.condicaoAprovada
        : "",
      poloRetirada: typeof solicitacao.dados?.poloRetirada === "string"
        ? solicitacao.dados.poloRetirada
        : "",
      vinculada: Boolean(solicitacao.solicitante_user_id),
      whatsappContato: solicitacao.whatsapp_contato,
    })),
    segundasVias: (vias || []).map((via) => ({
      id: via.id,
      protocolo: protocolos.get(via.solicitacao_id) || "Indisponível",
      status: via.status,
      criadoEm: via.criado_em,
    })),
  });
});
