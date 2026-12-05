import { corsHeaders, jsonResponse } from "../_shared/http.ts";
import {
  buscarUsuariosVinculadosAoCpf,
  createServiceClient,
} from "../_shared/auth.ts";
import {
  emailInternoPorCpf,
  formatarCpf,
  normalizarCpf,
} from "../_shared/cpf.ts";

function normalizarTelefone(valor: string) {
  const digitos = valor.replace(/\D/g, "");
  const completo = digitos.length === 11 ? `55${digitos}` : digitos;
  return /^55[1-9]\d9\d{8}$/.test(completo) ? `+${completo}` : "";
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

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return jsonResponse({ error: "Dados de ativação inválidos." }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: "Dados de ativação inválidos." }, 400);
  }

  const protocolo = typeof body.protocolo === "string"
    ? body.protocolo.trim()
    : "";
  const codigo = typeof body.codigo === "string" ? body.codigo.trim() : "";
  const telefone = typeof body.telefone === "string"
    ? normalizarTelefone(body.telefone)
    : "";
  const senha = typeof body.senha === "string" ? body.senha : "";

  if (!protocolo || protocolo.length > 64 || !/^\d{16}$/.test(codigo)) {
    return jsonResponse({ error: "Protocolo ou código inválido." }, 400);
  }
  if (!telefone) {
    return jsonResponse({ error: "Informe o celular completo com DDD." }, 400);
  }
  if (senha.length === 0 || senha.length > 128) {
    return jsonResponse({
      error: "Informe uma senha com até 128 caracteres.",
    }, 400);
  }

  const codigoHash = await hashCodigo(codigo);
  const { data: solicitacaoId, error: validarError } = await supabase.rpc(
    "validar_convite_solicitante",
    {
      p_protocolo: protocolo,
      p_codigo_hash: codigoHash,
      p_telefone: telefone,
    },
  );

  if (validarError) {
    console.error("Falha ao validar código de ativação:", validarError.code);
    return jsonResponse({ error: "Não foi possível validar o convite." }, 500);
  }
  if (!solicitacaoId) {
    return jsonResponse({
      error:
        "Convite inválido, expirado ou bloqueado. Solicite um novo à equipe.",
    }, 400);
  }

  const { data: solicitacao, error: solicitacaoError } = await supabase
    .from("solicitacoes")
    .select("dados")
    .eq("id", solicitacaoId)
    .maybeSingle();
  if (solicitacaoError || !solicitacao) {
    console.error(
      "Falha ao localizar solicitação para ativação:",
      solicitacaoError?.code,
    );
    return jsonResponse({ error: "Não foi possível concluir a ativação." }, 500);
  }
  const dadosSolicitacao = solicitacao.dados as Record<string, unknown>;
  const cpf = normalizarCpf(dadosSolicitacao.cpf);
  if (!cpf) {
    return jsonResponse({
      error: "O CPF do titular precisa ser corrigido pela equipe antes da ativação.",
    }, 409);
  }

  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!serviceRoleKey) {
    console.error("Configuração segura do Supabase ausente.");
    return jsonResponse({ error: "Serviço indisponível." }, 500);
  }
  const loginEmail = await emailInternoPorCpf(cpf, serviceRoleKey);
  const { data: solicitacoesVinculadas, error: buscaUsuarioError } =
    await buscarUsuariosVinculadosAoCpf(supabase, formatarCpf(cpf));
  if (buscaUsuarioError) {
    console.error(
      "Falha ao localizar conta vinculada ao CPF:",
      buscaUsuarioError.code,
    );
    return jsonResponse({ error: "Não foi possível validar a conta." }, 500);
  }
  const userIds = [
    ...new Set(
      (solicitacoesVinculadas ?? [])
        .map((item) => item.solicitante_user_id)
        .filter((userId): userId is string => typeof userId === "string"),
    ),
  ];
  if (userIds.length > 1 || (solicitacoesVinculadas?.length ?? 0) > 1000) {
    return jsonResponse({
      error:
        "Há uma inconsistência no cadastro do titular. A equipe precisa revisar antes da ativação.",
    }, 409);
  }
  const usuarioVinculadoId = userIds[0] ?? null;

  const authHeader = request.headers.get("authorization")
    ?.match(/^Bearer\s+(.+)$/i)?.[1];
  let userId: string;
  let usuarioCriado = false;

  if (authHeader) {
    const { data: userData, error: userError } = await supabase.auth.getUser(
      authHeader,
    );
    if (userError || !userData.user) {
      return jsonResponse({ error: "Sessão inválida ou expirada." }, 401);
    }
    const { data: perfil, error: perfilError } = await supabase
      .from("perfis")
      .select("papel")
      .eq("user_id", userData.user.id)
      .maybeSingle();
    if (perfilError) {
      console.error("Falha ao verificar perfil na ativação:", perfilError.code);
      return jsonResponse({ error: "Não foi possível validar a conta." }, 500);
    }
    if (
      perfil?.papel === "equipe" ||
      (usuarioVinculadoId && userData.user.id !== usuarioVinculadoId) ||
      (!usuarioVinculadoId && userData.user.email !== loginEmail)
    ) {
      return jsonResponse({
        error:
          "Esta sessão não corresponde ao CPF do titular. Saia da conta atual e tente novamente.",
      }, 403);
    }
    userId = userData.user.id;
    if (userData.user.email !== loginEmail) {
      const { error: updateError } = await supabase.auth.admin.updateUserById(
        userId,
        { email: loginEmail, email_confirm: true },
      );
      if (updateError) {
        console.error("Falha ao preparar login por CPF:", updateError.code);
        return jsonResponse({
          error: "Não foi possível preparar o acesso por CPF.",
        }, 500);
      }
    }
  } else if (usuarioVinculadoId) {
    const { data: perfil, error: perfilError } = await supabase
      .from("perfis")
      .select("papel")
      .eq("user_id", usuarioVinculadoId)
      .maybeSingle();
    if (perfilError) {
      console.error("Falha ao verificar perfil vinculado:", perfilError.code);
      return jsonResponse({ error: "Não foi possível validar a conta." }, 500);
    }
    if (perfil?.papel === "equipe") {
      return jsonResponse({
        error: "A equipe precisa revisar o cadastro antes da ativação.",
      }, 409);
    }

    const { error: updateError } = await supabase.auth.admin.updateUserById(
      usuarioVinculadoId,
      { email: loginEmail, email_confirm: true },
    );
    if (updateError) {
      console.error("Falha ao preparar login por CPF:", updateError.code);
      return jsonResponse({
        error: "Não foi possível preparar o acesso por CPF.",
      }, 500);
    }
    return jsonResponse({ requiresLogin: true, loginEmail });
  } else {
    const { data: userData, error: createError } = await supabase.auth.admin
      .createUser({
        email: loginEmail,
        password: senha,
        email_confirm: true,
      });

    if (createError || !userData.user) {
      if (
        createError?.code === "email_exists" ||
        createError?.code === "user_already_exists"
      ) {
        return jsonResponse({ requiresLogin: true, loginEmail });
      }
      console.error("Falha ao criar conta do solicitante:", createError?.code);
      return jsonResponse({ error: "Não foi possível criar a conta." }, 400);
    }

    userId = userData.user.id;
    usuarioCriado = true;
  }

  const { data: ativada, error: ativacaoError } = await supabase.rpc(
    "finalizar_ativacao_solicitante",
    {
      p_protocolo: protocolo,
      p_codigo_hash: codigoHash,
      p_telefone: telefone,
      p_user_id: userId,
    },
  );

  if (ativacaoError || ativada !== true) {
    if (usuarioCriado) {
      const { error: deleteError } = await supabase.auth.admin.deleteUser(
        userId,
      );
      if (deleteError) {
        console.error(
          "Falha ao remover conta não vinculada:",
          deleteError.code,
        );
        return jsonResponse({
          error:
            "Ativação incompleta. Contate a equipe para concluir o acesso.",
        }, 500);
      }
    }
    if (ativacaoError) {
      console.error("Falha ao vincular conta ao pedido:", ativacaoError.code);
      return jsonResponse(
        { error: "Não foi possível concluir a ativação." },
        500,
      );
    }
    return jsonResponse({
      error: "O convite não pode mais ser usado. Solicite um novo à equipe.",
    }, 409);
  }

  return jsonResponse({ success: true, loginEmail });
});
