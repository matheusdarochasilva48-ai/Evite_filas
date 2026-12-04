import { corsHeaders, jsonResponse } from "../_shared/http.ts";
import { createServiceClient, requireStaff } from "../_shared/auth.ts";

const LAUDO_BUCKET = "solicitacao-laudos";
const FOTO_BUCKET = "solicitacao-fotos";
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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

  let parsedBody: unknown;
  try {
    parsedBody = await request.json();
  } catch {
    return jsonResponse({ error: "Corpo da solicitação inválido." }, 400);
  }
  if (
    !parsedBody ||
    typeof parsedBody !== "object" ||
    Array.isArray(parsedBody)
  ) {
    return jsonResponse({ error: "Corpo da solicitação inválido." }, 400);
  }
  const body = parsedBody as Record<string, unknown>;
  if (
    typeof body.solicitacaoId !== "string" ||
    !UUID_PATTERN.test(body.solicitacaoId)
  ) {
    return jsonResponse(
      { error: "Identificador da solicitação inválido." },
      400,
    );
  }

  const { data: solicitacao, error: consultaErro } = await supabase
    .from("solicitacoes")
    .select("id, laudo_path, foto_path")
    .eq("id", body.solicitacaoId)
    .maybeSingle();

  if (consultaErro) {
    console.error(
      "Falha ao consultar solicitação para exclusão:",
      consultaErro.code,
    );
    return jsonResponse(
      { error: "Não foi possível excluir a solicitação." },
      500,
    );
  }
  if (!solicitacao) {
    return jsonResponse({ error: "Solicitação não encontrada." }, 404);
  }
  if (
    !solicitacao.laudo_path.startsWith(`${solicitacao.id}/`) ||
    !solicitacao.foto_path.startsWith(`${solicitacao.id}/`)
  ) {
    console.error("Caminho de anexo inválido na solicitação:", solicitacao.id);
    return jsonResponse({ error: "Não foi possível validar os anexos." }, 500);
  }

  const [laudo, foto] = await Promise.all([
    supabase.storage
      .from(LAUDO_BUCKET)
      .remove([solicitacao.laudo_path]),
    supabase.storage
      .from(FOTO_BUCKET)
      .remove([solicitacao.foto_path]),
  ]);
  if (laudo.error || foto.error) {
    console.error(
      "Falha ao remover anexos da solicitação:",
      laudo.error?.message,
      foto.error?.message,
    );
    return jsonResponse({
      error: "Não foi possível remover os anexos; a solicitação foi mantida.",
    }, 500);
  }

  const { data: excluida, error: excluirErro } = await supabase
    .from("solicitacoes")
    .delete()
    .eq("id", solicitacao.id)
    .select("id")
    .maybeSingle();

  if (excluirErro) {
    console.error("Falha ao excluir solicitação:", excluirErro.code);
    return jsonResponse({
      error:
        "Os anexos foram removidos, mas não foi possível excluir o registro. Tente novamente.",
    }, 500);
  }
  if (!excluida) {
    return jsonResponse({
      error: "A solicitação já foi removida. Atualize a lista.",
    }, 409);
  }

  return jsonResponse({ excluida: true });
});
