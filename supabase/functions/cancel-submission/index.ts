import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders, jsonResponse } from "../_shared/http.ts";

const LAUDO_BUCKET = "solicitacao-laudos";
const FOTO_BUCKET = "solicitacao-fotos";

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "Método não permitido." }, 405);
  }

  let corpo: { id?: unknown };
  try {
    corpo = await request.json();
  } catch {
    return jsonResponse({ error: "Corpo da solicitação inválido." }, 400);
  }
  if (typeof corpo.id !== "string" || !/^[0-9a-f-]{36}$/i.test(corpo.id)) {
    return jsonResponse(
      { error: "Identificador da solicitação inválido." },
      400,
    );
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse(
      { error: "O serviço de envio não está configurado." },
      500,
    );
  }
  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: solicitacao, error: consultaErro } = await supabase
    .from("solicitacoes")
    .select("id, status, laudo_path, foto_path")
    .eq("id", corpo.id)
    .maybeSingle();
  if (consultaErro) {
    return jsonResponse({ error: "Não foi possível cancelar o envio." }, 500);
  }
  if (!solicitacao) {
    return jsonResponse({ error: "Solicitação não encontrada." }, 404);
  }
  if (solicitacao.status !== "enviando_anexos") {
    return jsonResponse({
      error: "A solicitação já foi concluída e não pode ser cancelada.",
    }, 409);
  }

  const [laudoRemovido, fotoRemovida] = await Promise.all([
    supabase.storage.from(LAUDO_BUCKET).remove([solicitacao.laudo_path]),
    supabase.storage.from(FOTO_BUCKET).remove([solicitacao.foto_path]),
  ]);
  if (laudoRemovido.error || fotoRemovida.error) {
    return jsonResponse({
      error: "Não foi possível limpar os anexos temporários.",
    }, 500);
  }

  const { error: excluirErro } = await supabase
    .from("solicitacoes")
    .delete()
    .eq("id", solicitacao.id)
    .eq("status", "enviando_anexos");
  if (excluirErro) {
    return jsonResponse({ error: "Não foi possível cancelar o envio." }, 500);
  }

  return jsonResponse({ cancelada: true });
});
