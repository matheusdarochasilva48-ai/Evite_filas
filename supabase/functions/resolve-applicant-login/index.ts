import {
  buscarUsuariosVinculadosAoCpf,
  createServiceClient,
} from "../_shared/auth.ts";
import {
  emailInternoPorCpf,
  formatarCpf,
  normalizarCpf,
} from "../_shared/cpf.ts";
import { corsHeaders, jsonResponse } from "../_shared/http.ts";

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
      return jsonResponse({ error: "Dados de acesso inválidos." }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: "Dados de acesso inválidos." }, 400);
  }

  const cpf = normalizarCpf(body.cpf);
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!serviceRoleKey) {
    console.error("Configuração segura do Supabase ausente.");
    return jsonResponse({ error: "Serviço indisponível." }, 500);
  }

  const chaveCpf = cpf || `invalido-${crypto.randomUUID()}`;
  const email = await emailInternoPorCpf(chaveCpf, serviceRoleKey);
  if (!cpf) {
    return jsonResponse({ email });
  }

  let supabase;
  try {
    supabase = createServiceClient();
  } catch (error) {
    console.error("Configuração do Supabase inválida:", error);
    return jsonResponse({ error: "Serviço indisponível." }, 500);
  }

  const { data: solicitacoes, error: buscaError } =
    await buscarUsuariosVinculadosAoCpf(supabase, formatarCpf(cpf));
  if (buscaError) {
    console.error("Falha ao localizar conta do solicitante:", buscaError.code);
    return jsonResponse({ error: "Não foi possível validar o acesso." }, 500);
  }

  const userIds = [
    ...new Set(
      (solicitacoes ?? [])
        .map((solicitacao) => solicitacao.solicitante_user_id)
        .filter((userId): userId is string => typeof userId === "string"),
    ),
  ];
  if (userIds.length > 1 || (solicitacoes?.length ?? 0) > 1000) {
    const emailAmbiguo = await emailInternoPorCpf(
      `inconsistente:${cpf}`,
      serviceRoleKey,
    );
    return jsonResponse({ email: emailAmbiguo });
  }
  if (userIds.length === 0) {
    return jsonResponse({ email });
  }

  const userId = userIds[0];
  const { data: perfil, error: perfilError } = await supabase
    .from("perfis")
    .select("papel")
    .eq("user_id", userId)
    .maybeSingle();
  if (perfilError) {
    console.error("Falha ao verificar perfil do solicitante:", perfilError.code);
    return jsonResponse({ error: "Não foi possível validar o acesso." }, 500);
  }
  if (perfil?.papel !== "solicitante") {
    return jsonResponse({ email });
  }

  const { error: updateError } = await supabase.auth.admin.updateUserById(
    userId,
    { email, email_confirm: true },
  );
  if (updateError) {
    console.error("Falha ao preparar login por CPF:", updateError.code);
    return jsonResponse({ error: "Não foi possível preparar o acesso." }, 500);
  }

  return jsonResponse({ email });
});
