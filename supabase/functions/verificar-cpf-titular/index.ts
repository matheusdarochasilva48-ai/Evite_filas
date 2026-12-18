import { createServiceClient } from "../_shared/auth.ts";
import { formatarCpf, normalizarCpf } from "../_shared/cpf.ts";
import { corsHeaders, jsonResponse } from "../_shared/http.ts";

// Verificação no início do formulário: o CPF do titular já tem
// solicitação ou conta? Resposta mínima (sem nome nem dados do pedido),
// só o necessário para não duplicar e encaminhar para a conta/segunda
// via ou para pedir convite à equipe.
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
      return jsonResponse({ error: "CPF inválido." }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: "CPF inválido." }, 400);
  }

  const cpf = normalizarCpf(body.cpf);
  if (!cpf) return jsonResponse({ error: "CPF inválido." }, 400);

  let supabase;
  try {
    supabase = createServiceClient();
  } catch (error) {
    console.error("Configuração do Supabase inválida:", error);
    return jsonResponse({ error: "Serviço indisponível." }, 500);
  }

  const { data: solicitacoes, error } = await supabase
    .from("solicitacoes")
    .select("protocolo, tipo_carteirinha, status, solicitante_user_id, criado_em")
    .eq("dados->>cpf", formatarCpf(cpf))
    .neq("status", "enviando_anexos")
    .order("criado_em", { ascending: false })
    .limit(20);

  if (error) {
    console.error("Falha ao verificar CPF do titular:", error.code);
    return jsonResponse({ error: "Não foi possível verificar o CPF." }, 500);
  }

  const lista = solicitacoes ?? [];
  const abertas = lista.filter((s) =>
    !["recusada"].includes(s.status)
  );
  return jsonResponse({
    temSolicitacao: lista.length > 0,
    temConta: lista.some((s) => Boolean(s.solicitante_user_id)),
    tiposAbertos: [...new Set(abertas.map((s) => s.tipo_carteirinha))],
    protocolo: abertas[0]?.protocolo ?? lista[0]?.protocolo ?? null,
  });
});
