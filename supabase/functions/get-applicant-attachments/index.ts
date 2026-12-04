import { corsHeaders, jsonResponse } from "../_shared/http.ts";
import { createServiceClient, requireStaff } from "../_shared/auth.ts";

const SIGNED_URL_TTL_SECONDS = 300;
const MIME_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

function mimeTypeFromPath(path: string) {
  const extensao = path.split(".").pop()?.toLowerCase() || "";
  return MIME_TYPES[extensao] || "";
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "Método não permitido." }, 405);
  }

  let corpo: { solicitacaoId?: unknown };
  try {
    corpo = await request.json();
  } catch {
    return jsonResponse({ error: "Corpo da solicitação inválido." }, 400);
  }
  if (
    typeof corpo.solicitacaoId !== "string" ||
    !/^[0-9a-f-]{36}$/i.test(corpo.solicitacaoId)
  ) {
    return jsonResponse(
      { error: "Identificador da solicitação inválido." },
      400,
    );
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

  const { data: solicitacao, error: consultaErro } = await supabase
    .from("solicitacoes")
    .select("id, protocolo, status, laudo_path, foto_path")
    .eq("id", corpo.solicitacaoId)
    .maybeSingle();

  if (consultaErro) {
    console.error("Falha ao buscar anexos da solicitação:", consultaErro.code);
    return jsonResponse({ error: "Não foi possível carregar os anexos." }, 500);
  }
  if (!solicitacao) {
    return jsonResponse({ error: "Solicitação não encontrada." }, 404);
  }
  if (solicitacao.status === "enviando_anexos") {
    return jsonResponse(
      { error: "Os anexos ainda estão sendo recebidos." },
      409,
    );
  }
  if (
    !solicitacao.laudo_path.startsWith(`${solicitacao.id}/`) ||
    !solicitacao.foto_path.startsWith(`${solicitacao.id}/`)
  ) {
    console.error("Caminho de anexo inválido na solicitação:", solicitacao.id);
    return jsonResponse({ error: "Não foi possível validar os anexos." }, 500);
  }

  const laudoContentType = mimeTypeFromPath(solicitacao.laudo_path);
  const fotoContentType = mimeTypeFromPath(solicitacao.foto_path);
  if (
    !laudoContentType ||
    !fotoContentType ||
    fotoContentType === "application/pdf"
  ) {
    console.error("Formato de anexo inválido na solicitação:", solicitacao.id);
    return jsonResponse(
      { error: "O formato de um anexo não é compatível." },
      500,
    );
  }

  const [laudo, foto] = await Promise.all([
    supabase.storage
      .from("solicitacao-laudos")
      .createSignedUrl(solicitacao.laudo_path, SIGNED_URL_TTL_SECONDS),
    supabase.storage
      .from("solicitacao-fotos")
      .createSignedUrl(solicitacao.foto_path, SIGNED_URL_TTL_SECONDS),
  ]);
  if (laudo.error || foto.error || !laudo.data || !foto.data) {
    console.error(
      "Falha ao gerar links temporários dos anexos:",
      laudo.error?.message,
      foto.error?.message,
    );
    return jsonResponse({ error: "Não foi possível abrir os anexos." }, 500);
  }

  return jsonResponse({
    solicitacaoId: solicitacao.id,
    protocolo: solicitacao.protocolo,
    expiraEmSegundos: SIGNED_URL_TTL_SECONDS,
    laudo: {
      url: laudo.data.signedUrl,
      contentType: laudoContentType,
    },
    foto: {
      url: foto.data.signedUrl,
      contentType: fotoContentType,
    },
  });
});
