import { corsHeaders, jsonResponse } from "../_shared/http.ts";
import { createServiceClient, requireStaff } from "../_shared/auth.ts";

const transicoes: Record<string, string[]> = {
  recebida: ["em_analise", "recusada"],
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

  const { user, response } = await requireStaff(request, supabase);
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
    "entregue",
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
    entregue_em?: string;
    entregue_por?: string | null;
  } = {
    status: novoStatus,
  };
  if (novoStatus === "entregue") {
    // Fecha o ciclo: registra quando e quem da equipe entregou.
    dadosAtualizacao.entregue_em = new Date().toISOString();
    dadosAtualizacao.entregue_por = user?.id ?? null;
  }
  const precisaDadosGirassol = (atual.tipo_carteirinha === "girassol" || atual.tipo_carteirinha === "ciptea") &&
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
    // Validade opcional da Girassol, decidida pela equipe na análise:
    // data (AAAA-MM-DD) quando incluída, null quando sem validade.
    let validadeCarteirinha: string | null = null;
    if (body.validadeCarteirinha !== undefined && body.validadeCarteirinha !== null) {
      const valor = typeof body.validadeCarteirinha === "string"
        ? body.validadeCarteirinha.trim()
        : "";
      const data = new Date(`${valor}T00:00:00Z`);
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(valor) ||
        Number.isNaN(data.getTime()) ||
        data.toISOString().slice(0, 10) !== valor
      ) {
        return jsonResponse({
          error: "Informe uma data de validade válida ou desligue a opção de validade.",
        }, 400);
      }
      validadeCarteirinha = valor;
    }
    dadosAtualizacao.dados = {
      ...atual.dados,
      cidsAprovados,
      condicaoAprovada,
      validadeCarteirinha,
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
    .select("id, status, entregue_em")
    .maybeSingle();

  if (updateError) {
    console.error(
      "Falha ao atualizar status da solicitação:",
      updateError.code,
    );
    // Banco ainda sem a migration do status "entregue": erro claro,
    // sem quebrar a tela da equipe.
    if (
      novoStatus === "entregue" &&
      ["42703", "PGRST204", "23514"].includes(updateError.code || "")
    ) {
      return jsonResponse({
        error:
          "O status Entregue ainda não está ativo no servidor. Ele passa a funcionar após aplicar a atualização do banco no lançamento.",
      }, 409);
    }
    return jsonResponse({ error: "Não foi possível atualizar o status." }, 500);
  }
  if (!atualizada) {
    return jsonResponse({
      error:
        "O status foi alterado por outra pessoa. Atualize a lista e tente novamente.",
    }, 409);
  }

  return jsonResponse({
    id: atualizada.id,
    status: atualizada.status,
    entregueEm: atualizada.entregue_em ?? null,
  });
});
