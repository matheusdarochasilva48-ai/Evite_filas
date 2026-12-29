import { corsHeaders, jsonResponse } from "../_shared/http.ts";
import { createServiceClient, requireStaff } from "../_shared/auth.ts";

const transicoes: Record<string, string[]> = {
  pendente: ["em_analise", "aprovada", "recusada"],
  em_analise: ["aprovada", "recusada"],
  aprovada: ["emitida"],
  emitida: ["disponivel_para_retirada"],
  disponivel_para_retirada: ["entregue"],
};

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

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return jsonResponse({ error: "Dados de atualização inválidos." }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: "Dados de atualização inválidos." }, 400);
  }

  const id = typeof body.id === "string" ? body.id : "";
  const novoStatus = typeof body.status === "string" ? body.status : "";
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
      .test(id) ||
    !Object.values(transicoes).flat().includes(novoStatus)
  ) {
    return jsonResponse({ error: "Pedido ou status inválido." }, 400);
  }

  let { data: atual, error: leituraError } = await supabase
    .from("solicitacoes_segundavia")
    .select("status, solicitacao_id, polo_retirada, alteracoes")
    .eq("id", id)
    .maybeSingle();
  if (leituraError && ["42703", "PGRST204"].includes(leituraError.code || "")) {
    ({ data: atual, error: leituraError } = await supabase
      .from("solicitacoes_segundavia")
      .select("status, solicitacao_id, alteracoes")
      .eq("id", id)
      .maybeSingle());
  }
  if (leituraError) {
    console.error(
      "Falha ao consultar status da segunda via:",
      leituraError.code,
    );
    return jsonResponse(
      { error: "Não foi possível atualizar a segunda via." },
      500,
    );
  }
  if (!atual) {
    return jsonResponse({ error: "Segunda via não encontrada." }, 404);
  }
  if (!transicoes[atual.status]?.includes(novoStatus)) {
    return jsonResponse({
      error: "Essa mudança de status não é permitida.",
    }, 409);
  }

  const campos: Record<string, string> = { status: novoStatus };
  if (novoStatus === "disponivel_para_retirada") {
    campos.disponivel_em = new Date().toISOString();
  }
  if (novoStatus === "entregue") {
    campos.entregue_em = new Date().toISOString();
  }

  const { data: atualizada, error: updateError } = await supabase
    .from("solicitacoes_segundavia")
    .update(campos)
    .eq("id", id)
    .eq("status", atual.status)
    .select("id, status")
    .maybeSingle();

  if (updateError) {
    console.error(
      "Falha ao atualizar status da segunda via:",
      updateError.code,
    );
    return jsonResponse(
      { error: "Não foi possível atualizar a segunda via." },
      500,
    );
  }
  if (!atualizada) {
    return jsonResponse({
      error:
        "O status foi alterado por outra pessoa. Atualize a lista e tente novamente.",
    }, 409);
  }

  // Polo escolhido na segunda via passa a valer na solicitação ao
  // aprovar, igual às demais mudanças aprovadas.
  if (novoStatus === "aprovada") {
    const poloEscolhido = atual.polo_retirada || atual.alteracoes?.poloRetirada;
    if (["polo-1", "polo-2", "polo-3"].includes(poloEscolhido)) {
      const { data: solicitacao, error: buscaError } = await supabase
        .from("solicitacoes")
        .select("dados")
        .eq("id", atual.solicitacao_id)
        .maybeSingle();
      if (!buscaError && solicitacao) {
        const { error: poloError } = await supabase
          .from("solicitacoes")
          .update({
            dados: { ...(solicitacao.dados || {}), poloRetirada: poloEscolhido },
          })
          .eq("id", atual.solicitacao_id);
        if (poloError) {
          console.error("Falha ao atualizar polo da segunda via:", poloError.code);
        }
      } else if (buscaError) {
        console.error("Falha ao buscar solicitação da segunda via:", buscaError.code);
      }
    }
  }

  return jsonResponse({ id: atualizada.id, status: atualizada.status });
});
