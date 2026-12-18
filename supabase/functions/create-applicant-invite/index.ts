import { corsHeaders, jsonResponse } from "../_shared/http.ts";
import { createServiceClient, requireStaff } from "../_shared/auth.ts";

function gerarCodigo() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  let valor = 0n;
  for (const byte of bytes) {
    valor = (valor << 8n) | BigInt(byte);
  }
  return (valor % 10_000_000_000_000_000n).toString().padStart(16, "0");
}

async function hashCodigo(codigo: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(codigo),
  );
  return Array.from(
    new Uint8Array(digest),
    (byte) => byte.toString(16).padStart(2, "0"),
  ).join("");
}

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

  const { user, response } = await requireStaff(request, supabase);
  if (response) return response;

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return jsonResponse({ error: "Dados do convite inválidos." }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: "Dados do convite inválidos." }, 400);
  }

  const solicitacaoId = typeof body.solicitacaoId === "string"
    ? body.solicitacaoId
    : "";
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
      .test(solicitacaoId)
  ) {
    return jsonResponse({ error: "Solicitação inválida." }, 400);
  }

  const { data: solicitacao, error: solicitacaoError } = await supabase
    .from("solicitacoes")
    .select(
      "id, protocolo, status, solicitante_user_id, whatsapp_contato, dados",
    )
    .eq("id", solicitacaoId)
    .maybeSingle();

  if (solicitacaoError) {
    console.error(
      "Falha ao buscar solicitação para convite:",
      solicitacaoError.code,
    );
    return jsonResponse(
      { error: "Não foi possível consultar a solicitação." },
      500,
    );
  }
  if (!solicitacao || solicitacao.status === "enviando_anexos") {
    return jsonResponse({
      error: "Solicitação não encontrada ou ainda incompleta.",
    }, 404);
  }
  if (solicitacao.solicitante_user_id) {
    return jsonResponse({
      error: "Esta solicitação já está vinculada a uma conta.",
    }, 409);
  }
  // WhatsApp é só contato para envio manual: sem ele, a equipe entrega
  // código e link presencialmente. O acesso é pelo CPF do titular.

  const agora = new Date();
  const expiraEm = new Date(agora.getTime() + 7 * 24 * 60 * 60 * 1000)
    .toISOString();
  const codigo = gerarCodigo();
  const codigoHash = await hashCodigo(codigo);

  const { error: revogacaoError } = await supabase
    .from("convites_solicitantes")
    .update({ revogado_em: agora.toISOString() })
    .eq("solicitacao_id", solicitacaoId)
    .is("usado_em", null)
    .is("revogado_em", null);

  if (revogacaoError) {
    console.error("Falha ao revogar convite anterior:", revogacaoError.code);
    return jsonResponse({ error: "Não foi possível gerar o convite." }, 500);
  }

  const { error: insertError } = await supabase
    .from("convites_solicitantes")
    .insert({
      solicitacao_id: solicitacaoId,
      telefone: solicitacao.whatsapp_contato || null,
      codigo_hash: codigoHash,
      criado_por: user.id,
      expira_em: expiraEm,
    });

  if (insertError) {
    console.error("Falha ao registrar convite:", insertError.code);
    return jsonResponse({ error: "Não foi possível gerar o convite." }, 500);
  }

  return jsonResponse({
    protocolo: solicitacao.protocolo,
    nome: typeof solicitacao.dados?.nome === "string"
      ? solicitacao.dados.nome
      : "",
    whatsappContato: solicitacao.whatsapp_contato || null,
    codigo,
    expiraEm,
  });
});
