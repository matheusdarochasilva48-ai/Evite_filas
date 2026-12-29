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
    "id, protocolo, tipo_carteirinha, status, criado_em, solicitante_user_id, whatsapp_contato, dados, entregue_em, arquivada_em",
  );
  if (error && ["42703", "PGRST204"].includes(error.code || "")) {
    // Banco ainda sem as migrations de "entregue"/arquivamento: lista
    // sem essas datas em vez de derrubar a fila.
    ({ data: requests, error } = await consultarSolicitacoes(
      "id, protocolo, tipo_carteirinha, status, criado_em, solicitante_user_id, whatsapp_contato, dados, entregue_em",
    ));
  }
  if (error && ["42703", "PGRST204"].includes(error.code || "")) {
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

  // Todos os status: pedido emitido/disponível/entregue continua
  // visível para a equipe acompanhar até a entrega.
  let { data: vias, error: viasError } = await supabase
    .from("solicitacoes_segundavia")
    .select("id, solicitacao_id, status, criado_em, alteracoes, disponivel_em, entregue_em, polo_retirada")
    .order("criado_em", { ascending: false })
    .limit(100);
  if (viasError && ["42703", "PGRST204"].includes(viasError.code || "")) {
    ({ data: vias, error: viasError } = await supabase
      .from("solicitacoes_segundavia")
      .select("id, solicitacao_id, status, criado_em, alteracoes, disponivel_em, entregue_em")
      .order("criado_em", { ascending: false })
      .limit(100));
  }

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

  // Histórico da equipe (edições, arquivamento): quem, quando e campos.
  // Sem a tabela (migration pendente), degrada para lista vazia.
  const { data: historico, error: historicoError } = idsPedidos.length
    ? await supabase
      .from("solicitacoes_historico_equipe")
      .select("solicitacao_id, acao, campos_alterados, responsavel_email, criado_em")
      .in("solicitacao_id", idsPedidos)
      .order("criado_em", { ascending: false })
      .limit(300)
    : { data: [], error: null };
  if (historicoError) {
    console.error("Falha ao listar histórico da equipe:", historicoError.code);
  }
  // Nome de exibição da equipe: responsavel_email -> auth user ->
  // perfis.nome_exibicao. Sem nome escolhido, a tela mostra o e-mail.
  const nomePorEmail = new Map<string, string>();
  try {
    const emailsHistorico = new Set(
      (historico || [])
        .map((registro) => String(registro.responsavel_email || "").toLowerCase())
        .filter(Boolean),
    );
    if (emailsHistorico.size) {
      const { data: perfisEquipe } = await supabase
        .from("perfis")
        .select("user_id, nome_exibicao")
        .eq("papel", "equipe")
        .not("nome_exibicao", "is", null);
      const nomePorUserId = new Map(
        (perfisEquipe || [])
          .filter((perfil) => String(perfil.nome_exibicao || "").trim())
          .map((perfil) => [perfil.user_id, String(perfil.nome_exibicao).trim()]),
      );
      if (nomePorUserId.size) {
        // listUsers paginado; equipe é pequena, poucas páginas bastam.
        for (let pagina = 1; pagina <= 10; pagina++) {
          const { data: lista, error: listaError } = await supabase.auth.admin
            .listUsers({ page: pagina, perPage: 200 });
          if (listaError || !lista?.users?.length) break;
          for (const usuario of lista.users) {
            const email = String(usuario.email || "").toLowerCase();
            const nome = nomePorUserId.get(usuario.id);
            if (nome && emailsHistorico.has(email)) {
              nomePorEmail.set(email, nome);
            }
          }
          if (lista.users.length < 200) break;
        }
      }
    }
  } catch (error) {
    // Degrada para e-mail no histórico, sem derrubar a fila.
    console.error("Falha ao resolver nomes da equipe:", error);
  }
  const historicoPorSolicitacao = new Map();
  for (const registro of historico || []) {
    const lista = historicoPorSolicitacao.get(registro.solicitacao_id) || [];
    if (lista.length < 5) lista.push(registro);
    historicoPorSolicitacao.set(registro.solicitacao_id, lista);
  }

  const idsSolicitacoes = [
    ...new Set((vias || []).map((via) => via.solicitacao_id)),
  ];
  const { data: pedidosDasVias, error: pedidosError } = idsSolicitacoes.length
    ? await supabase
      .from("solicitacoes")
      .select("id, protocolo, tipo_carteirinha, dados")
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
  const pedidoPorId = new Map((pedidosDasVias || []).map((pedido) => [pedido.id, pedido]));

  return jsonResponse({
    solicitacoes: (requests || []).map((solicitacao) => ({
      id: solicitacao.id,
      protocolo: solicitacao.protocolo,
      status: solicitacao.status,
      criadoEm: solicitacao.criado_em,
      entregueEm: solicitacao.entregue_em ?? null,
      arquivadaEm: solicitacao.arquivada_em ?? null,
      historicoEquipe: (historicoPorSolicitacao.get(solicitacao.id) || []).map(
        (registro) => ({
          acao: registro.acao,
          camposAlterados: registro.campos_alterados || [],
          responsavelEmail: registro.responsavel_email || "",
          responsavelNome: nomePorEmail.get(
            String(registro.responsavel_email || "").toLowerCase(),
          ) || "",
          criadoEm: registro.criado_em,
        }),
      ),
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
          filiacaoPai: texto("filiacaoPai"),
          filiacaoMae: texto("filiacaoMae"),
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
      solicitacaoId: via.solicitacao_id,
      protocolo: protocolos.get(via.solicitacao_id) || "Indisponível",
      nome: pedidoPorId.get(via.solicitacao_id)?.dados?.nome || "",
      tipoCarteirinha: pedidoPorId.get(via.solicitacao_id)?.tipo_carteirinha || "",
      alteracoes: via.alteracoes || null,
      status: via.status,
      criadoEm: via.criado_em,
      poloRetirada: via.polo_retirada || via.alteracoes?.poloRetirada || "",
      disponivelEm: via.disponivel_em || null,
      entregueEm: via.entregue_em || null,
    })),
  });
});
