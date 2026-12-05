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
    .select("id, protocolo, criado_em, status, laudo_path, foto_path")
    .eq("id", corpo.id)
    .maybeSingle();
  if (consultaErro) {
    return jsonResponse(
      { error: "Não foi possível verificar os anexos." },
      500,
    );
  }
  if (!solicitacao) {
    return jsonResponse({ error: "Solicitação não encontrada." }, 404);
  }
  if (solicitacao.status === "recebida") {
    return jsonResponse({
      protocolo: solicitacao.protocolo,
      criadoEm: solicitacao.criado_em,
      status: solicitacao.status,
    });
  }
  if (solicitacao.status !== "enviando_anexos") {
    return jsonResponse(
      { error: "A solicitação não está aguardando anexos." },
      409,
    );
  }

  const laudoNome = solicitacao.laudo_path.split("/").pop();
  const fotoNome = solicitacao.foto_path.split("/").pop();
  const [laudoLista, fotoLista] = await Promise.all([
    supabase.storage.from(LAUDO_BUCKET).list(solicitacao.id, { limit: 10 }),
    supabase.storage.from(FOTO_BUCKET).list(solicitacao.id, { limit: 10 }),
  ]);
  if (laudoLista.error || fotoLista.error) {
    return jsonResponse({
      error: "Não foi possível confirmar os anexos enviados.",
    }, 500);
  }
  if (
    !laudoLista.data?.some((arquivo) => arquivo.name === laudoNome) ||
    !fotoLista.data?.some((arquivo) => arquivo.name === fotoNome)
  ) {
    return jsonResponse({
      error: "O laudo e a foto precisam ser enviados antes de concluir.",
    }, 409);
  }

  const { data: atualizada, error: atualizarErro } = await supabase
    .from("solicitacoes")
    .update({ status: "recebida" })
    .eq("id", solicitacao.id)
    .eq("status", "enviando_anexos")
    .select("protocolo, criado_em, status")
    .maybeSingle();
  if (atualizarErro || !atualizada) {
    return jsonResponse({
      error: "Não foi possível concluir o envio da solicitação.",
    }, 500);
  }

  return jsonResponse({
    protocolo: atualizada.protocolo,
    criadoEm: atualizada.criado_em,
    status: atualizada.status,
  });
});
