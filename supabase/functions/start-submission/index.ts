import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders, jsonResponse } from "../_shared/http.ts";
import { formatarCpf } from "../_shared/cpf.ts";

const LAUDO_BUCKET = "solicitacao-laudos";
const FOTO_BUCKET = "solicitacao-fotos";
const MAX_LAUDO_BYTES = 20 * 1024 * 1024;
const MAX_FOTO_BYTES = 5 * 1024 * 1024;
const POLOS_RETIRADA = new Set(["polo-1", "polo-2", "polo-3"]);
const TIPOS_LAUDO = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const TIPOS_FOTO = new Set(["image/jpeg", "image/png", "image/webp"]);

function texto(valor: unknown, limite = 300) {
  return typeof valor === "string" ? valor.trim().slice(0, limite) : "";
}

function telefoneBrasileiro(valor: string) {
  const digitos = valor.replace(/\D/g, "");
  const completo = digitos.length === 11 ? `55${digitos}` : digitos;
  return /^55[1-9]\d9\d{8}$/.test(completo) ? `+${completo}` : "";
}

function validarArquivo(arquivo: unknown, tipos: Set<string>, limite: number) {
  if (!arquivo || typeof arquivo !== "object") return false;
  const metadata = arquivo as Record<string, unknown>;
  return (
    typeof metadata.type === "string" &&
    tipos.has(metadata.type) &&
    typeof metadata.size === "number" &&
    Number.isInteger(metadata.size) &&
    metadata.size > 0 &&
    metadata.size <= limite
  );
}

function extensaoPorTipo(tipo: string) {
  return {
    "application/pdf": "pdf",
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  }[tipo];
}

function normalizarAjusteFoto(valor: unknown) {
  if (valor === undefined || valor === null) {
    return { x: 50, y: 50, zoom: 1 };
  }
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) return null;

  const ajuste = valor as Record<string, unknown>;
  if (
    typeof ajuste.x !== "number" ||
    !Number.isFinite(ajuste.x) ||
    ajuste.x < 0 ||
    ajuste.x > 100 ||
    typeof ajuste.y !== "number" ||
    !Number.isFinite(ajuste.y) ||
    ajuste.y < 0 ||
    ajuste.y > 100 ||
    typeof ajuste.zoom !== "number" ||
    !Number.isFinite(ajuste.zoom) ||
    ajuste.zoom < 1 ||
    ajuste.zoom > 3
  ) return null;

  return { x: ajuste.x, y: ajuste.y, zoom: ajuste.zoom };
}

async function fingerprintEndereco(endereco: string, segredo: string) {
  const chave = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(segredo),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const assinatura = await crypto.subtle.sign(
    "HMAC",
    chave,
    new TextEncoder().encode(endereco),
  );
  return Array.from(
    new Uint8Array(assinatura),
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

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 64 * 1024) {
    return jsonResponse({ error: "Solicitação muito grande." }, 413);
  }

  let corpo: Record<string, unknown>;
  try {
    const corpoRecebido: unknown = await request.json();
    if (
      !corpoRecebido || typeof corpoRecebido !== "object" ||
      Array.isArray(corpoRecebido)
    ) {
      return jsonResponse({ error: "Corpo da solicitação inválido." }, 400);
    }
    corpo = corpoRecebido as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: "Corpo da solicitação inválido." }, 400);
  }

  const dadosOriginais = corpo.dados;
  if (
    !dadosOriginais || typeof dadosOriginais !== "object" ||
    Array.isArray(dadosOriginais)
  ) {
    return jsonResponse({ error: "Dados do formulário inválidos." }, 400);
  }

  if (
    corpo.tipoCarteirinha !== "ciptea" && corpo.tipoCarteirinha !== "girassol"
  ) {
    return jsonResponse({ error: "Tipo de carteirinha inválido." }, 400);
  }
  if (corpo.declaracao !== true) {
    return jsonResponse({
      error: "A declaração de veracidade precisa ser confirmada.",
    }, 400);
  }

  const dados = dadosOriginais as Record<string, unknown>;
  const ajusteFoto = normalizarAjusteFoto(dados.ajusteFoto);
  if (!ajusteFoto) {
    return jsonResponse({ error: "O ajuste da foto é inválido." }, 400);
  }
  const nome = texto(dados.nome, 160);
  const cpf = formatarCpf(dados.cpf);
  const filiacaoPai = texto(dados.filiacaoPai, 160);
  const filiacaoMae = texto(dados.filiacaoMae, 160);
  const responsavelNome = texto(dados.responsavelNome, 160);
  const responsavelCpf = formatarCpf(dados.responsavelCpf);
  const whatsappInformado = texto(dados.whatsappContato, 30);
  const whatsappContato = whatsappInformado
    ? telefoneBrasileiro(whatsappInformado)
    : "";
  if (whatsappInformado && !whatsappContato) {
    return jsonResponse({
      error: "Informe o WhatsApp completo com DDI +55 e DDD.",
    }, 400);
  }
  if (!cpf) {
    return jsonResponse({ error: "Informe um CPF válido do titular." }, 400);
  }
  if (!responsavelCpf) {
    return jsonResponse({ error: "Informe um CPF válido do responsável." }, 400);
  }
  if (responsavelCpf === cpf) {
    return jsonResponse({
      error:
        "O CPF do responsável não pode ser o mesmo CPF do usuário. Informe o CPF de quem responde pelo usuário.",
    }, 400);
  }
  const telefoneEmergencia = texto(dados.telefoneEmergencia, 30);
  // Emergência é de outra pessoa, nunca o telefone pessoal do usuário:
  // se ele passar mal em local público, quem pegar a carteirinha
  // aciona esse número para avisar o responsável.
  const digitosComparaveis = (valor: string) => {
    const digitos = valor.replace(/\D/g, "");
    return digitos.length === 13 && digitos.startsWith("55")
      ? digitos.slice(2)
      : digitos;
  };
  if (
    telefoneEmergencia &&
    whatsappContato &&
    digitosComparaveis(telefoneEmergencia).length >= 10 &&
    digitosComparaveis(telefoneEmergencia) ===
      digitosComparaveis(whatsappContato)
  ) {
    return jsonResponse({
      error:
        "O telefone de emergência não pode ser o telefone pessoal do usuário. Informe o número de outra pessoa, que possa ser acionada se o usuário passar mal e não conseguir pedir ajuda.",
    }, 400);
  }
  const rua = texto(dados.rua, 200);
  const bairro = texto(dados.bairro, 120);
  const cidade = texto(dados.cidade, 120);
  const estado = texto(dados.estado, 2).toUpperCase();
  const tipoSanguineo = texto(dados.tipoSanguineo, 3);
  const poloRetirada = texto(dados.poloRetirada, 20);
  const semNumero = dados.semNumero === true;
  const preencherEnderecoManual = dados.preencherEnderecoManual === true;
  const cep = texto(dados.cep, 20);
  const camposObrigatorios = [
    nome,
    cpf,
    responsavelNome,
    responsavelCpf,
    telefoneEmergencia,
    rua,
    bairro,
    cidade,
    estado,
    tipoSanguineo,
    poloRetirada,
    texto(dados.nascimento, 10),
    texto(dados.responsavelTipo, 30),
  ];

  if (
    camposObrigatorios.some((campo) => !campo) ||
    !POLOS_RETIRADA.has(poloRetirada) ||
    (!filiacaoPai && !filiacaoMae) ||
    (!semNumero && !texto(dados.numero, 20)) ||
    (!preencherEnderecoManual && cep.replace(/\D/g, "").length !== 8) ||
    (texto(dados.responsavelTipo, 30) === "Outro" &&
      !texto(dados.responsavelOutro, 100))
  ) {
    return jsonResponse({
      error: "Há campos obrigatórios ausentes ou inválidos.",
    }, 400);
  }

  const arquivos = corpo.arquivos as Record<string, unknown> | undefined;
  const laudo = arquivos?.laudo as Record<string, unknown> | undefined;
  const foto = arquivos?.foto as Record<string, unknown> | undefined;
  if (!validarArquivo(laudo, TIPOS_LAUDO, MAX_LAUDO_BYTES)) {
    return jsonResponse({
      error: "O laudo precisa ser PDF ou imagem válida de até 20 MB.",
    }, 400);
  }
  if (!validarArquivo(foto, TIPOS_FOTO, MAX_FOTO_BYTES)) {
    return jsonResponse({
      error: "A foto precisa ser JPG, PNG ou WEBP de até 5 MB.",
    }, 400);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse(
      { error: "O serviço de envio não está configurado." },
      500,
    );
  }

  const enderecoCliente = request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (!enderecoCliente) {
    return jsonResponse({
      error: "Não foi possível validar a solicitação. Tente novamente.",
    }, 503);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Uma carteirinha de cada categoria por CPF: Girassol + CIPTEA pode,
  // duas da mesma categoria não (recusada/arquivada não conta).
  const { data: existentes, error: existentesErro } = await supabase
    .from("solicitacoes")
    .select("id, status, arquivada_em")
    .eq("dados->>cpf", cpf)
    .eq("tipo_carteirinha", corpo.tipoCarteirinha)
    .neq("status", "recusada")
    .neq("status", "enviando_anexos")
    .limit(5);
  if (existentesErro) {
    console.error("Não foi possível verificar duplicidade:", existentesErro.code);
    return jsonResponse(
      { error: "Não foi possível registrar a solicitação agora." },
      500,
    );
  }
  if ((existentes ?? []).some((s) => !s.arquivada_em)) {
    return jsonResponse({
      error: corpo.tipoCarteirinha === "ciptea"
        ? "Este CPF já tem uma carteirinha CIPTEA. Não é possível solicitar outra da mesma categoria; para acompanhar ou pedir segunda via, entre na conta."
        : "Este CPF já tem uma carteirinha Girassol. Não é possível solicitar outra da mesma categoria; para acompanhar ou pedir segunda via, entre na conta.",
    }, 409);
  }
  const fingerprint = await fingerprintEndereco(
    enderecoCliente,
    serviceRoleKey,
  );
  const { data: permitido, error: limiteErro } = await supabase.rpc(
    "consumir_limite_envio_publico",
    { p_fingerprint: fingerprint },
  );
  if (limiteErro) {
    console.error(
      "Não foi possível verificar o limite de envios:",
      limiteErro.code,
    );
    return jsonResponse({
      error: "Não foi possível registrar a solicitação agora.",
    }, 500);
  }
  if (!permitido) {
    return jsonResponse({
      error: "Limite temporário de solicitações atingido.",
    }, 429);
  }

  const id = crypto.randomUUID();
  const protocolo = `SM${
    crypto.randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase()
  }`;
  const laudoTipo = String(laudo?.type);
  const fotoTipo = String(foto?.type);
  const laudoExtensao = extensaoPorTipo(laudoTipo);
  const fotoExtensao = extensaoPorTipo(fotoTipo);
  if (!laudoExtensao || !fotoExtensao) {
    return jsonResponse({ error: "Formato de anexo não permitido." }, 400);
  }
  const laudoPath = `${id}/laudo.${laudoExtensao}`;
  const fotoPath = `${id}/foto.${fotoExtensao}`;
  const laudoUpload = await supabase.storage.from(LAUDO_BUCKET)
    .createSignedUploadUrl(laudoPath);
  if (laudoUpload.error || !laudoUpload.data) {
    console.error(
      "Não foi possível criar o envio do laudo:",
      laudoUpload.error?.message,
    );
    return jsonResponse({
      error: "Não foi possível preparar o envio dos anexos.",
    }, 500);
  }

  const fotoUpload = await supabase.storage.from(FOTO_BUCKET)
    .createSignedUploadUrl(fotoPath);
  if (fotoUpload.error || !fotoUpload.data) {
    console.error(
      "Não foi possível criar o envio da foto:",
      fotoUpload.error?.message,
    );
    return jsonResponse({
      error: "Não foi possível preparar o envio dos anexos.",
    }, 500);
  }

  const dadosParaSalvar = {
    nome,
    cpf,
    filiacaoPai,
    filiacaoMae,
    filiacao: [
      filiacaoPai && `Pai: ${filiacaoPai}`,
      filiacaoMae && `Mãe: ${filiacaoMae}`,
    ]
      .filter(Boolean)
      .join("; "),
    nascimento: texto(dados.nascimento, 10),
    naturalidadeUf: texto(dados.naturalidadeUf, 2).toUpperCase(),
    naturalidadeCidade: texto(dados.naturalidadeCidade, 120),
    responsavelTipo: texto(dados.responsavelTipo, 30),
    responsavelOutro: texto(dados.responsavelOutro, 100),
    responsavelNome,
    responsavelCpf,
    tipoSanguineo,
    telefoneEmergencia,
    cep,
    rua,
    numero: semNumero ? "" : texto(dados.numero, 20),
    semNumero,
    complemento: texto(dados.complemento, 200),
    bairro,
    cidade,
    estado,
    poloRetirada,
    ajusteFoto,
    preencherEnderecoManual,
    declaracaoConfirmada: true,
  };

  const { data: solicitacao, error: insertErro } = await supabase
    .from("solicitacoes")
    .insert({
      id,
      protocolo,
      tipo_carteirinha: corpo.tipoCarteirinha,
      dados: dadosParaSalvar,
      whatsapp_contato: whatsappContato || null,
      laudo_path: laudoPath,
      foto_path: fotoPath,
      status: "enviando_anexos",
    })
    .select("id, protocolo, criado_em")
    .single();

  if (insertErro || !solicitacao) {
    console.error("Não foi possível criar a solicitação:", insertErro?.code);
    return jsonResponse(
      { error: "Não foi possível registrar a solicitação." },
      500,
    );
  }

  return jsonResponse({
    id: solicitacao.id,
    protocolo: solicitacao.protocolo,
    criadoEm: solicitacao.criado_em,
    uploads: {
      laudo: { path: laudoPath, token: laudoUpload.data.token },
      foto: { path: fotoPath, token: fotoUpload.data.token },
    },
  }, 201);
});
