const CHAVE_DADOS_RESPONSAVEL = "evite-filas-dados-responsavel"
const CHAVE_REPETIR_RESPONSAVEL = "evite-filas-repetir-responsavel"
export const VALIDADE_DADOS_RESPONSAVEL_DIAS = 7
const VALIDADE_MS = VALIDADE_DADOS_RESPONSAVEL_DIAS * 24 * 60 * 60 * 1000

// Somente responsável, contato e endereço. Nenhum dado do titular
// (nome, CPF, nascimento, filiação, foto ou laudo) entra nesta lista.
export const CAMPOS_RESPONSAVEL_E_ENDERECO = [
  "responsavelTipo",
  "responsavelOutro",
  "responsavelNome",
  "responsavelCpf",
  "whatsappContato",
  "telefoneEmergencia",
  "cep",
  "rua",
  "numero",
  "semNumero",
  "complemento",
  "bairro",
  "cidade",
  "estado",
]

export function salvarDadosResponsavel(formData, opcoes = {}) {
  try {
    const dados = Object.fromEntries(
      CAMPOS_RESPONSAVEL_E_ENDERECO.map((campo) => [campo, formData?.[campo] ?? (campo === "semNumero" ? false : "")]),
    )
    localStorage.setItem(
      CHAVE_DADOS_RESPONSAVEL,
      JSON.stringify({
        dados,
        preencherEnderecoManual: opcoes.preencherEnderecoManual === true,
        enderecoEncontrado: opcoes.enderecoEncontrado === true,
        salvoEm: Date.now(),
      }),
    )
    return true
  } catch {
    return false
  }
}

export function lerDadosResponsavel() {
  try {
    const bruto = localStorage.getItem(CHAVE_DADOS_RESPONSAVEL)
    if (!bruto) return null
    const salvo = JSON.parse(bruto)
    if (
      !salvo ||
      typeof salvo !== "object" ||
      !salvo.dados ||
      typeof salvo.dados !== "object" ||
      Date.now() - Number(salvo.salvoEm || 0) > VALIDADE_MS
    ) {
      localStorage.removeItem(CHAVE_DADOS_RESPONSAVEL)
      return null
    }
    const dados = {}
    CAMPOS_RESPONSAVEL_E_ENDERECO.forEach((campo) => {
      dados[campo] = campo === "semNumero"
        ? salvo.dados[campo] === true
        : String(salvo.dados[campo] || "")
    })
    if (!dados.responsavelNome.trim() && !dados.responsavelCpf.trim()) {
      localStorage.removeItem(CHAVE_DADOS_RESPONSAVEL)
      return null
    }
    return {
      dados,
      preencherEnderecoManual: salvo.preencherEnderecoManual === true,
      enderecoEncontrado: salvo.enderecoEncontrado === true,
      salvoEm: Number(salvo.salvoEm),
    }
  } catch {
    return null
  }
}

export function apagarDadosResponsavel() {
  try {
    localStorage.removeItem(CHAVE_DADOS_RESPONSAVEL)
    sessionStorage.removeItem(CHAVE_REPETIR_RESPONSAVEL)
  } catch {
    // Se o navegador bloquear o armazenamento local, nada a apagar.
  }
}

export function marcarRepetirDadosResponsavel() {
  try {
    sessionStorage.setItem(CHAVE_REPETIR_RESPONSAVEL, "1")
  } catch {
    // Sem armazenamento de sessão, o formulário ainda oferece os dados salvos.
  }
}

export function consumirRepetirDadosResponsavel() {
  try {
    const repetir = sessionStorage.getItem(CHAVE_REPETIR_RESPONSAVEL) === "1"
    sessionStorage.removeItem(CHAVE_REPETIR_RESPONSAVEL)
    return repetir
  } catch {
    return false
  }
}
