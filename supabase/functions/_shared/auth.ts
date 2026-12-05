import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { jsonResponse } from "./http.ts";

export function createServiceClient() {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) {
    throw new Error("Configuração segura do Supabase ausente.");
  }

  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function buscarUsuariosVinculadosAoCpf(
  supabase: SupabaseClient,
  cpfFormatado: string,
) {
  return await supabase
    .from("solicitacoes")
    .select("solicitante_user_id")
    .eq("dados->>cpf", cpfFormatado)
    .not("solicitante_user_id", "is", null)
    .limit(1001);
}

export async function requireStaff(
  request: Request,
  supabase: SupabaseClient,
) {
  const token = request.headers.get("authorization")
    ?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) {
    return {
      user: null,
      response: jsonResponse({ error: "Autenticação necessária." }, 401),
    };
  }

  const { data: userData, error: userError } = await supabase.auth.getUser(
    token,
  );
  if (userError || !userData.user) {
    return {
      user: null,
      response: jsonResponse({ error: "Sessão inválida ou expirada." }, 401),
    };
  }

  const { data: profile, error: profileError } = await supabase
    .from("perfis")
    .select("papel")
    .eq("user_id", userData.user.id)
    .maybeSingle();

  if (profileError) {
    console.error("Falha ao verificar perfil da equipe:", profileError.code);
    return {
      user: null,
      response: jsonResponse(
        { error: "Não foi possível validar o acesso." },
        500,
      ),
    };
  }
  if (profile?.papel !== "equipe") {
    return {
      user: null,
      response: jsonResponse({ error: "Acesso restrito à equipe." }, 403),
    };
  }

  return { user: userData.user, response: null };
}
