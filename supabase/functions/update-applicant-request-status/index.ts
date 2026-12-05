import { corsHeaders, jsonResponse } from "../_shared/http.ts";
import { createServiceClient, requireStaff } from "../_shared/auth.ts";

const transicoes: Record<string, string[]> = {
  recebida: ["em_analise", "recusada"],
  em_analise: ["aprovada", "recusada"],
  aprovada: ["emitida"],
  emitida: ["disponivel_para_retirada"],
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
    return jsonResponse({ error: "Solicitação ou status inválido." }, 400);
  }

  const { data: atual, error: leituraError } = await supabase
    .from("solicitacoes")
    .select("status, qr_token, tipo_carteirinha, dados")
    .eq("id", id)
    .maybeSingle();
  if (leituraError) {
    console.error(
      "Falha ao consultar status da solicitação:",
      leituraError.code,
    );
    return jsonResponse({ error: "Não foi possível atualizar o status." }, 500);
  }
  if (!atual) {
    return jsonResponse({ error: "Solicitação não encontrada." }, 404);
  }
  const estadoComCartao = [
    "aprovada",
    "emitida",
    "disponivel_para_retirada",
  ].includes(atual.status);
  const atualizacaoDeCartao =
    atual.status === novoStatus &&
    estadoComCartao &&
    atual.tipo_carteirinha === "girassol";
  if (!transicoes[atual.status]?.includes(novoStatus) && !atualizacaoDeCartao) {
    return jsonResponse({
      error: "Essa mudança de status não é permitida.",
    }, 409);
  }

  const dadosAtualizacao: {
    status: string;
    qr_token?: string;
    dados?: Record<string, unknown>;
  } = {
    status: novoStatus,
  };
  const precisaDadosGirassol = atual.tipo_carteirinha === "girassol" &&
    (novoStatus === "aprovada" || atualizacaoDeCartao);
  if (precisaDadosGirassol) {
    const cidsAprovados = typeof body.cidsAprovados === "string"
      ? body.cidsAprovados.trim().slice(0, 120)
      : "";
    const condicaoAprovada = typeof body.condicaoAprovada === "string"
      ? body.condicaoAprovada.trim().slice(0, 160)
      : "";
    if (!cidsAprovados || !condicaoAprovada) {
      return jsonResponse({
        error: "Informe os CID(s) e a condição conferidos no laudo.",
      }, 400);
    }
    if (
      !atual.dados ||
      typeof atual.dados !== "object" ||
      Array.isArray(atual.dados)
    ) {
      console.error("Dados inválidos para atualizar a carteirinha:", id);
      return jsonResponse({ error: "Não foi possível atualizar a carteirinha." }, 500);
    }
    dadosAtualizacao.dados = {
      ...atual.dados,
      cidsAprovados,
      condicaoAprovada,
    };
  }
  if (novoStatus === "aprovada" && !atual.qr_token) {
    dadosAtualizacao.qr_token = crypto.randomUUID();
  }

  const { data: atualizada, error: updateError } = await supabase
    .from("solicitacoes")
    .update(dadosAtualizacao)
    .eq("id", id)
    .eq("status", atual.status)
    .select("id, status")
    .maybeSingle();

  if (updateError) {
    console.error(
      "Falha ao atualizar status da solicitação:",
      updateError.code,
    );
    return jsonResponse({ error: "Não foi possível atualizar o status." }, 500);
  }
  if (!atualizada) {
    return jsonResponse({
      error:
        "O status foi alterado por outra pessoa. Atualize a lista e tente novamente.",
    }, 409);
  }

  return jsonResponse({ id: atualizada.id, status: atualizada.status });
});
