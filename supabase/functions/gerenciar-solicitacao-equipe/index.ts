import { corsHeaders, jsonResponse } from "../_shared/http.ts";
import { createServiceClient, requireStaff } from "../_shared/auth.ts";
import { formatarCpf } from "../_shared/cpf.ts";

// Arquivar, desarquivar e editar dados pela equipe.
// Arquivar tira da fila sem apagar histórico/documentos. Editar corrige
// erro sério de preenchimento sem a pessoa refazer tudo. Toda ação é
// registrada (quem, quando e campos alterados) pela RPC transacional
// da migration 20261218030000_arquivar_editar_equipe.sql.

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const POLOS_RETIRADA = new Set(["polo-1", "polo-2", "polo-3"]);
const TIPOS_SANGUINEOS = new Set([
  "A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-",
]);

const CAMPOS: Array<[string, string, number]> = [
  ["nome", "Nome do titular", 160],
  ["cpf", "CPF do titular", 20],
  ["filiacaoPai", "Filiação (pai)", 160],
  ["filiacaoMae", "Filiação (mãe)", 160],
  ["nascimento", "Data de nascimento", 10],
  ["naturalidadeUf", "UF de naturalidade", 2],
  ["naturalidadeCidade", "Cidade de naturalidade", 120],
  ["tipoSanguineo", "Tipo sanguíneo", 3],
  ["responsavelTipo", "Vínculo do responsável", 30],
  ["responsavelOutro", "Vínculo do responsável (outro)", 100],
  ["responsavelNome", "Nome do responsável", 160],
  ["responsavelCpf", "CPF do responsável", 20],
  ["telefoneEmergencia", "Telefone de emergência", 30],
  ["cep", "CEP", 20],
  ["rua", "Rua", 200],
  ["numero", "Número", 20],
  ["complemento", "Complemento", 200],
  ["bairro", "Bairro", 120],
  ["cidade", "Cidade", 120],
  ["estado", "Estado", 2],
  ["poloRetirada", "Polo de retirada", 20],
];

function texto(valor: unknown, limite = 300) {
  return typeof valor === "string" ? valor.trim().slice(0, limite) : "";
}

function telefoneBrasileiro(valor: string) {
  const digitos = valor.replace(/\D/g, "");
  const completo = digitos.length === 11 ? `55${digitos}` : digitos;
  return /^55[1-9]\d9\d{8}$/.test(completo) ? `+${completo}` : "";
}

function dataValida(valor: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const data = new Date(`${valor}T00:00:00Z`);
  return !Number.isNaN(data.getTime()) &&
    data.toISOString().slice(0, 10) === valor &&
    data.getTime() <= Date.now();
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
      return jsonResponse({ error: "Dados inválidos." }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: "Dados inválidos." }, 400);
  }

  const id = typeof body.solicitacaoId === "string" ? body.solicitacaoId : "";
  const acao = typeof body.acao === "string" ? body.acao : "";
  if (
    !UUID_PATTERN.test(id) ||
    !["arquivar", "desarquivar", "editar"].includes(acao)
  ) {
    return jsonResponse({ error: "Solicitação ou ação inválida." }, 400);
  }

  const { data: atual, error: leituraError } = await supabase
    .from("solicitacoes")
    .select("id, dados, whatsapp_contato, arquivada_em")
    .eq("id", id)
    .maybeSingle();
  if (leituraError) {
    // Banco ainda sem a migration de arquivamento: erro claro, sem
    // alterar nada, igual ao padrão do status Entregue.
    if (["42703", "PGRST204"].includes(leituraError.code || "")) {
      return jsonResponse({
        error:
          "Arquivar e editar pela equipe ainda não estão ativos no servidor. Eles passam a funcionar após aplicar a atualização do banco e publicar as funções no lançamento. Nada foi alterado nesta solicitação.",
      }, 409);
    }
    console.error("Falha ao consultar solicitação:", leituraError.code);
    return jsonResponse({ error: "Não foi possível concluir a ação." }, 500);
  }
  if (!atual) {
    return jsonResponse({ error: "Solicitação não encontrada." }, 404);
  }

  let dadosNovos: Record<string, unknown> | null = null;
  let whatsappNovo: string | null = atual.whatsapp_contato ?? null;
  let camposAlterados: string[] = [];

  if (acao === "editar") {
    const recebidos = body.dados;
    if (
      !recebidos || typeof recebidos !== "object" ||
      Array.isArray(recebidos)
    ) {
      return jsonResponse({ error: "Dados de edição inválidos." }, 400);
    }
    const entrada = recebidos as Record<string, unknown>;
    const atuais = (atual.dados && typeof atual.dados === "object" &&
        !Array.isArray(atual.dados))
      ? atual.dados as Record<string, unknown>
      : {};

    const editados: Record<string, unknown> = {};
    for (const [campo, , limite] of CAMPOS) {
      editados[campo] = texto(entrada[campo], limite);
    }
    editados.cpf = formatarCpf(editados.cpf);
    editados.responsavelCpf = formatarCpf(editados.responsavelCpf);
    editados.naturalidadeUf = String(editados.naturalidadeUf).toUpperCase();
    editados.estado = String(editados.estado).toUpperCase();
    editados.semNumero = entrada.semNumero === true;
    if (editados.semNumero) editados.numero = "";
    editados.filiacao = [
      editados.filiacaoPai && `Pai: ${editados.filiacaoPai}`,
      editados.filiacaoMae && `Mãe: ${editados.filiacaoMae}`,
    ].filter(Boolean).join("; ");

    const whatsappInformado = texto(entrada.whatsappContato, 30);
    whatsappNovo = whatsappInformado
      ? telefoneBrasileiro(whatsappInformado)
      : "";
    if (!whatsappNovo) {
      return jsonResponse({
        error:
          "Informe o WhatsApp do usuário ou responsável completo, com DDD. A equipe precisa dele para entrar em contato.",
      }, 400);
    }
    const digitosComparaveis = (valor: string) => {
      const digitos = valor.replace(/\D/g, "");
      return digitos.length === 13 && digitos.startsWith("55")
        ? digitos.slice(2)
        : digitos;
    };
    if (
      editados.telefoneEmergencia &&
      digitosComparaveis(String(editados.telefoneEmergencia)).length >= 10 &&
      digitosComparaveis(String(editados.telefoneEmergencia)) ===
        digitosComparaveis(whatsappNovo)
    ) {
      return jsonResponse({
        error:
          "O telefone de emergência não pode ser o telefone pessoal do usuário. Informe o número de outra pessoa, que possa ser acionada se o usuário passar mal e não conseguir pedir ajuda.",
      }, 400);
    }

    const obrigatorios = [
      "nome",
      "cpf",
      "nascimento",
      "tipoSanguineo",
      "responsavelTipo",
      "responsavelNome",
      "responsavelCpf",
      "telefoneEmergencia",
      "rua",
      "bairro",
      "cidade",
      "estado",
      "poloRetirada",
    ];
    if (
      obrigatorios.some((campo) => !editados[campo]) ||
      !dataValida(String(editados.nascimento)) ||
      !TIPOS_SANGUINEOS.has(String(editados.tipoSanguineo)) ||
      !POLOS_RETIRADA.has(String(editados.poloRetirada)) ||
      !["Pai", "Mãe", "Outro"].includes(String(editados.responsavelTipo)) ||
      (editados.responsavelTipo === "Outro" && !editados.responsavelOutro) ||
      (!editados.filiacaoPai && !editados.filiacaoMae) ||
      (!editados.semNumero && !editados.numero)
    ) {
      return jsonResponse({
        error:
          "Há campos obrigatórios ausentes ou inválidos. Confira nome, CPFs, nascimento, filiação, responsável, endereço e polo.",
      }, 400);
    }
    // Observação: bloquear CPF do responsável igual ao do titular é
    // regra só do lançamento da versão final (Matheus usa o mesmo CPF
    // nos testes); não ativar aqui antes disso.

    for (const [campo, rotulo] of CAMPOS) {
      if (String(atuais[campo] ?? "") !== String(editados[campo] ?? "")) {
        camposAlterados.push(rotulo);
      }
    }
    if (Boolean(atuais.semNumero) !== Boolean(editados.semNumero)) {
      camposAlterados.push("Sem número");
    }
    if ((atual.whatsapp_contato ?? "") !== whatsappNovo) {
      camposAlterados.push("WhatsApp do usuário ou responsável");
    }
    if (!camposAlterados.length) {
      return jsonResponse({
        error: "Nenhum campo foi alterado. Corrija o dado errado e salve de novo.",
      }, 400);
    }
    // Preserva o que a edição não toca (CID/condição aprovados,
    // validade, ajuste da foto, declaração).
    dadosNovos = { ...atuais, ...editados };
  }

  const acaoBanco = acao === "arquivar"
    ? "arquivamento"
    : acao === "desarquivar"
    ? "desarquivamento"
    : "edicao";
  const { data: resultado, error: rpcError } = await supabase.rpc(
    "gerenciar_solicitacao_equipe",
    {
      p_solicitacao_id: id,
      p_acao: acaoBanco,
      p_responsavel_user_id: user?.id ?? null,
      p_responsavel_email: user?.email ?? null,
      p_dados: dadosNovos,
      p_whatsapp_contato: whatsappNovo,
      p_campos_alterados: camposAlterados,
    },
  );
  if (rpcError) {
    const mensagem = rpcError.message || "";
    if (mensagem.includes("JA_ARQUIVADA")) {
      return jsonResponse({ error: "Esta solicitação já está arquivada." }, 409);
    }
    if (mensagem.includes("NAO_ARQUIVADA")) {
      return jsonResponse({ error: "Esta solicitação não está arquivada." }, 409);
    }
    if (mensagem.includes("SOLICITACAO_NAO_ENCONTRADA")) {
      return jsonResponse({ error: "Solicitação não encontrada." }, 404);
    }
    if (["42883", "PGRST202"].includes(rpcError.code || "")) {
      return jsonResponse({
        error:
          "Arquivar e editar pela equipe ainda não estão ativos no servidor. Eles passam a funcionar após aplicar a atualização do banco e publicar as funções no lançamento. Nada foi alterado nesta solicitação.",
      }, 409);
    }
    console.error("Falha ao gerenciar solicitação:", rpcError.code);
    return jsonResponse({ error: "Não foi possível concluir a ação." }, 500);
  }

  return jsonResponse({
    id,
    acao,
    arquivadaEm: resultado?.arquivadaEm ?? null,
    camposAlterados,
  });
});
