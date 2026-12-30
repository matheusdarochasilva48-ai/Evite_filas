import { corsHeaders, jsonResponse } from "../_shared/http.ts";
import { createServiceClient } from "../_shared/auth.ts";

const CARD_STATUSES = [
  "aprovada",
  "emitida",
  "disponivel_para_retirada",
  "entregue",
];
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PHOTO_MIME_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

function mimeTypeFromPath(path: string) {
  return PHOTO_MIME_TYPES[path.split(".").pop()?.toLowerCase() || ""] || "";
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "Método não permitido." }, 405);
  }

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return jsonResponse({ error: "Dados da carteirinha inválidos." }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: "Dados da carteirinha inválidos." }, 400);
  }

  const id = typeof body.id === "string" ? body.id : "";
  if (!UUID_PATTERN.test(id)) {
    return jsonResponse({ error: "Solicitação não encontrada." }, 404);
  }
  const segundaViaId = typeof body.segundaViaId === "string"
    ? body.segundaViaId
    : "";
  if (segundaViaId && !UUID_PATTERN.test(segundaViaId)) {
    return jsonResponse({ error: "Segunda via não encontrada." }, 404);
  }

  let supabase;
  try {
    supabase = createServiceClient();
  } catch (error) {
    console.error("Configuração do Supabase inválida:", error);
    return jsonResponse({ error: "Serviço indisponível." }, 500);
  }

  const accessToken = request.headers.get("authorization")
    ?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken) {
    return jsonResponse({ error: "Autenticação necessária." }, 401);
  }
  const { data: userData, error: userError } = await supabase.auth.getUser(
    accessToken,
  );
  if (userError || !userData.user) {
    return jsonResponse({ error: "Sessão inválida ou expirada." }, 401);
  }

  const { data: profile, error: profileError } = await supabase
    .from("perfis")
    .select("papel")
    .eq("user_id", userData.user.id)
    .maybeSingle();
  if (profileError) {
    console.error("Falha ao verificar perfil da carteirinha:", profileError.code);
    return jsonResponse({ error: "Não foi possível validar o acesso." }, 500);
  }
  if (profile?.papel !== "equipe" && profile?.papel !== "solicitante") {
    return jsonResponse({ error: "Acesso não autorizado." }, 403);
  }

  const { data: solicitacao, error: requestError } = await supabase
    .from("solicitacoes")
    .select(
      "id, protocolo, tipo_carteirinha, dados, status, qr_token, solicitante_user_id, foto_path",
    )
    .eq("id", id)
    .maybeSingle();
  if (requestError) {
    console.error("Falha ao carregar dados da carteirinha:", requestError.code);
    return jsonResponse({ error: "Não foi possível carregar a carteirinha." }, 500);
  }
  if (!solicitacao) {
    return jsonResponse({ error: "Solicitação não encontrada." }, 404);
  }
  if (
    profile.papel === "solicitante" &&
    solicitacao.solicitante_user_id !== userData.user.id
  ) {
    return jsonResponse({ error: "Solicitação não encontrada." }, 404);
  }
  if (!CARD_STATUSES.includes(solicitacao.status)) {
    return jsonResponse({
      error: "A carteirinha ficará disponível após a aprovação do laudo.",
    }, 409);
  }
  if (
    solicitacao.tipo_carteirinha === "girassol" &&
    (
      typeof solicitacao.dados?.cidsAprovados !== "string" ||
      !solicitacao.dados.cidsAprovados.trim() ||
      typeof solicitacao.dados?.condicaoAprovada !== "string" ||
      !solicitacao.dados.condicaoAprovada.trim()
    )
  ) {
    return jsonResponse({
      error: "A equipe precisa registrar os CID(s) e a condição aprovados antes da emissão.",
    }, 409);
  }
  // Carteirinha de uma segunda via específica: mostra os dados como
  // aquela via foi finalizada, aplicando as alterações estruturadas
  // pedidas nela sobre os dados da solicitação original.
  let segundaVia = null;
  let dadosCartao = solicitacao.dados;
  if (segundaViaId) {
    const { data: via, error: viaError } = await supabase
      .from("solicitacoes_segundavia")
      .select("id, solicitacao_id, status, criado_em, alteracoes")
      .eq("id", segundaViaId)
      .maybeSingle();
    if (viaError) {
      console.error("Falha ao carregar segunda via:", viaError.code);
      return jsonResponse({ error: "Não foi possível carregar a segunda via." }, 500);
    }
    if (!via || via.solicitacao_id !== solicitacao.id) {
      return jsonResponse({ error: "Segunda via não encontrada." }, 404);
    }
    if (!CARD_STATUSES.includes(via.status)) {
      return jsonResponse({
        error: "A carteirinha da segunda via ficará disponível após a aprovação do pedido.",
      }, 409);
    }
    const novos = (via.alteracoes?.novosDados || {}) as Record<string, unknown>;
    const camposAplicaveis = [
      "telefoneEmergencia", "responsavelNome", "responsavelCpf", "cep",
      "rua", "numero", "semNumero", "complemento", "bairro", "cidade",
      "estado", "tipoSanguineo", "nascimento", "naturalidadeCidade",
      "naturalidadeUf",
    ];
    dadosCartao = { ...solicitacao.dados };
    for (const campo of camposAplicaveis) {
      if (novos[campo] !== undefined && novos[campo] !== "") {
        dadosCartao[campo] = novos[campo];
      }
    }
    segundaVia = { id: via.id, status: via.status, criadoEm: via.criado_em };
  }
  if (!solicitacao.qr_token) {
    console.error("Token do laudo ausente para solicitação aprovada:", id);
    return jsonResponse({ error: "O QR do laudo ainda não está disponível." }, 503);
  }
  if (
    !solicitacao.foto_path.startsWith(`${solicitacao.id}/`) ||
    !mimeTypeFromPath(solicitacao.foto_path)
  ) {
    console.error("Caminho da foto inválido para solicitação:", id);
    return jsonResponse({ error: "Não foi possível validar a foto." }, 500);
  }

  const { data: foto, error: fotoError } = await supabase.storage
    .from("solicitacao-fotos")
    .createSignedUrl(solicitacao.foto_path, 3600);
  if (fotoError || !foto?.signedUrl) {
    console.error("Falha ao criar URL da foto:", fotoError?.message);
    return jsonResponse({ error: "Não foi possível carregar a foto." }, 500);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  if (!supabaseUrl) {
    console.error("URL do Supabase ausente para gerar o QR.");
    return jsonResponse({ error: "Serviço indisponível." }, 500);
  }

  const laudoUrl = new URL(
    "/functions/v1/get-public-report",
    supabaseUrl,
  );
  laudoUrl.searchParams.set("token", solicitacao.qr_token);

  return jsonResponse({
    solicitacao: {
      id: solicitacao.id,
      protocolo: solicitacao.protocolo,
      tipoCarteirinha: solicitacao.tipo_carteirinha,
      dados: dadosCartao,
      status: solicitacao.status,
    },
    segundaVia,
    fotoUrl: foto.signedUrl,
    qrUrl: laudoUrl.toString(),
  });
});
