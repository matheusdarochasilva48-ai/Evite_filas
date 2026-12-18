import { corsHeaders, jsonResponse } from "../_shared/http.ts";
import { createServiceClient } from "../_shared/auth.ts";

const TOKEN_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const REPORT_STATUSES = [
  "aprovada",
  "emitida",
  "disponivel_para_retirada",
  "entregue",
];
const REPORT_MIME_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

const privacyHeaders = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
};

function privateResponse(body: BodyInit | null, status: number, contentType?: string) {
  return new Response(body, {
    status,
    headers: {
      ...corsHeaders,
      ...privacyHeaders,
      ...(contentType ? { "Content-Type": contentType } : {}),
    },
  });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: { ...corsHeaders, ...privacyHeaders } });
  }
  if (request.method !== "GET") {
    return privateResponse("Método não permitido.", 405, "text/plain; charset=utf-8");
  }

  const token = new URL(request.url).searchParams.get("token") || "";
  if (!TOKEN_PATTERN.test(token)) {
    return privateResponse("Laudo não encontrado.", 404, "text/plain; charset=utf-8");
  }

  let supabase;
  try {
    supabase = createServiceClient();
  } catch (error) {
    console.error("Configuração do Supabase inválida:", error);
    return privateResponse("Serviço indisponível.", 500, "text/plain; charset=utf-8");
  }

  const { data: solicitacao, error: requestError } = await supabase
    .from("solicitacoes")
    .select("id, status, laudo_path")
    .eq("qr_token", token)
    .maybeSingle();
  if (requestError) {
    console.error("Falha ao localizar laudo público:", requestError.code);
    return privateResponse("Não foi possível carregar o laudo.", 500, "text/plain; charset=utf-8");
  }
  if (!solicitacao || !REPORT_STATUSES.includes(solicitacao.status)) {
    return privateResponse("Laudo não encontrado.", 404, "text/plain; charset=utf-8");
  }
  if (!solicitacao.laudo_path.startsWith(`${solicitacao.id}/`)) {
    console.error("Caminho do laudo inválido para solicitação:", solicitacao.id);
    return privateResponse("Não foi possível validar o laudo.", 500, "text/plain; charset=utf-8");
  }

  const mimeType = REPORT_MIME_TYPES[
    solicitacao.laudo_path.split(".").pop()?.toLowerCase() || ""
  ];
  if (!mimeType) {
    console.error("Formato de laudo inválido para solicitação:", solicitacao.id);
    return privateResponse("Formato de laudo inválido.", 500, "text/plain; charset=utf-8");
  }

  const { data: laudo, error: downloadError } = await supabase.storage
    .from("solicitacao-laudos")
    .download(solicitacao.laudo_path);
  if (downloadError || !laudo) {
    console.error("Falha ao baixar laudo público:", downloadError?.message);
    return privateResponse("Não foi possível carregar o laudo.", 500, "text/plain; charset=utf-8");
  }

  return new Response(laudo, {
    status: 200,
    headers: {
      ...corsHeaders,
      ...privacyHeaders,
      "Content-Type": mimeType,
      "Content-Disposition": "inline",
      "Content-Length": String(laudo.size),
    },
  });
});
