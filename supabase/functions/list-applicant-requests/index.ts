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

  const consultarSolicitacoes = (colunas: string) =>
    supabase
      .from("solicitacoes")
      .select(colunas)
      .neq("status", "enviando_anexos")
      .order("criado_em", { ascending: false })
      .limit(100);
  let { data: requests, error } = await consultarSolicitacoes(
    "id, protocolo, tipo_carteirinha, status, criado_em, solicitante_user_id, whatsapp_contato, dados, entregue_em",
  );
  if (error && ["42703", "PGRST204"].includes(error.code || "")) {
    // Banco ainda sem a migration do status "entregue": lista sem a
    // data de entrega em vez de derrubar a fila.
    ({ data: requests, error } = await consultarSolicitacoes(
      "id, protocolo, tipo_carteirinha, status, criado_em, solicitante_user_id, whatsapp_contato, dados",
    ));
  }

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

  // Estado do convite de acesso por solicitação (gerado/expirado/usado),
  // para o selo no cartão da fila. Sem código nem telefone do convite.
  const idsPedidos = (requests || []).map((solicitacao) => solicitacao.id);
  const { data: convites, error: convitesError } = idsPedidos.length
    ? await supabase
      .from("convites_solicitantes")
      .select("solicitacao_id, criado_em, expira_em, usado_em, revogado_em")
      .in("solicitacao_id", idsPedidos)
      .order("criado_em", { ascending: false })
    : { data: [], error: null };
  if (convitesError) {
    // Degrada sem derrubar a fila: a tela mostra o selo como indisponível.
    console.error("Falha ao listar convites:", convitesError.code);
  }
  const convitePorSolicitacao = new Map();
  for (const convite of convites || []) {
    if (!convitePorSolicitacao.has(convite.solicitacao_id)) {
      convitePorSolicitacao.set(convite.solicitacao_id, convite);
    }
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
      entregueEm: solicitacao.entregue_em ?? null,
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
      validadeCarteirinha:
        typeof solicitacao.dados?.validadeCarteirinha === "string"
          ? solicitacao.dados.validadeCarteirinha
          : null,
      poloRetirada: typeof solicitacao.dados?.poloRetirada === "string"
        ? solicitacao.dados.poloRetirada
        : "",
      vinculada: Boolean(solicitacao.solicitante_user_id),
      convite: (() => {
        const convite = convitePorSolicitacao.get(solicitacao.id);
        if (!convite) return { gerado: false };
        return {
          gerado: true,
          geradoEm: convite.criado_em,
          expiraEm: convite.expira_em,
          expirado: !convite.usado_em && !convite.revogado_em &&
            new Date(convite.expira_em).getTime() <= Date.now(),
          usado: Boolean(convite.usado_em),
          revogado: Boolean(convite.revogado_em),
        };
      })(),
      whatsappContato: solicitacao.whatsapp_contato,
      // Dados do formulário para conferência lado a lado com laudo/foto
      // no modal da equipe. Só campos de exibição; sem caminhos de anexos.
      dadosFormulario: (() => {
        const dados = solicitacao.dados || {};
        const texto = (campo: string) =>
          typeof dados[campo] === "string" ? dados[campo] : "";
        return {
          nome: texto("nome"),
          cpf: texto("cpf"),
          filiacao: texto("filiacao"),
          nascimento: texto("nascimento"),
          naturalidadeCidade: texto("naturalidadeCidade"),
          naturalidadeUf: texto("naturalidadeUf"),
          tipoSanguineo: texto("tipoSanguineo"),
          responsavelTipo: texto("responsavelTipo"),
          responsavelOutro: texto("responsavelOutro"),
          responsavelNome: texto("responsavelNome"),
          responsavelCpf: texto("responsavelCpf"),
          telefoneEmergencia: texto("telefoneEmergencia"),
          cep: texto("cep"),
          rua: texto("rua"),
          numero: texto("numero"),
          semNumero: dados.semNumero === true,
          complemento: texto("complemento"),
          bairro: texto("bairro"),
          cidade: texto("cidade"),
          estado: texto("estado"),
        };
      })(),
    })),
    segundasVias: (vias || []).map((via) => ({
      id: via.id,
      protocolo: protocolos.get(via.solicitacao_id) || "Indisponível",
      status: via.status,
      criadoEm: via.criado_em,
    })),
  });
});
