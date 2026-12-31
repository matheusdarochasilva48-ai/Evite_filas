import { useEffect, useState } from "react"
import { getSupabaseClient } from "./supabase"

// Arte da carteirinha anexada pela prefeitura (demonstração). Fica no
// Supabase (bucket público arte-carteirinha + tabela arte_carteirinha),
// então vale em qualquer aparelho: prévia do formulário, acompanhamento,
// equipe, impressão e PDF. Sem arte anexada, usa a genérica com
// placeholders. Só a equipe escreve (RLS no banco).

export const FACES_ARTE = [
  { chave: "ciptea-frente", rotulo: "CIPTEA — frente" },
  { chave: "ciptea-verso", rotulo: "CIPTEA — verso" },
  { chave: "girassol-frente", rotulo: "Girassol — frente" },
  { chave: "girassol-verso", rotulo: "Girassol — verso" },
]

export const TIPOS_IMAGEM_ACEITOS = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
]
export const TAMANHO_MAXIMO_ARTE = 10 * 1024 * 1024

let cacheArtes = null
let promessaArtes = null
const ouvintes = new Set()

function avisarOuvintes() {
  ouvintes.forEach((ouvinte) => ouvinte(cacheArtes || {}))
}

export async function carregarArtes({ forcar = false } = {}) {
  if (cacheArtes && !forcar) return cacheArtes
  if (promessaArtes && !forcar) return promessaArtes
  promessaArtes = (async () => {
    try {
      const supabase = getSupabaseClient()
      const { data, error } = await supabase
        .from("arte_carteirinha")
        .select("chave, caminho, atualizado_em")
      if (error) throw error
      const artes = {}
      for (const linha of data || []) {
        const { data: publica } = supabase.storage
          .from("arte-carteirinha")
          .getPublicUrl(linha.caminho)
        const versao = linha.atualizado_em
          ? `?v=${encodeURIComponent(linha.atualizado_em)}`
          : ""
        artes[linha.chave] = {
          caminho: linha.caminho,
          url: `${publica.publicUrl}${versao}`,
          atualizadoEm: linha.atualizado_em,
        }
      }
      cacheArtes = artes
    } catch {
      // Sem acesso ao banco, segue com a arte genérica.
      cacheArtes = cacheArtes || {}
    } finally {
      promessaArtes = null
    }
    avisarOuvintes()
    return cacheArtes
  })()
  return promessaArtes
}

// Hook: { "ciptea-frente": { url, caminho }, ... } — vazio = genérica.
export function useArtesCarteirinha() {
  const [artes, setArtes] = useState(cacheArtes || {})
  useEffect(() => {
    ouvintes.add(setArtes)
    carregarArtes()
    return () => ouvintes.delete(setArtes)
  }, [])
  return artes
}

function extensaoDoArquivo(arquivo) {
  const porTipo = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "image/avif": "avif",
  }
  return porTipo[arquivo.type] || "png"
}

export function validarArquivoArte(arquivo) {
  if (!arquivo) return "Escolha uma imagem primeiro."
  if (!TIPOS_IMAGEM_ACEITOS.includes(arquivo.type)) {
    return "Esse arquivo não é uma imagem aceita. Envie JPG, PNG, WEBP, GIF ou AVIF."
  }
  if (arquivo.size > TAMANHO_MAXIMO_ARTE) {
    return "A imagem passou de 10 MB. Envie uma versão menor."
  }
  return ""
}

export async function enviarArte(chave, arquivo, usuarioId) {
  const problema = validarArquivoArte(arquivo)
  if (problema) throw new Error(problema)
  const supabase = getSupabaseClient()
  const caminho = `${chave}.${extensaoDoArquivo(arquivo)}`
  const { error: erroUpload } = await supabase.storage
    .from("arte-carteirinha")
    .upload(caminho, arquivo, { upsert: true, contentType: arquivo.type })
  if (erroUpload) {
    throw new Error("Não foi possível enviar a arte agora. Confira a internet e tente de novo.")
  }
  const { error: erroTabela } = await supabase
    .from("arte_carteirinha")
    .upsert(
      { chave, caminho, atualizado_em: new Date().toISOString(), atualizado_por: usuarioId || null },
      { onConflict: "chave" },
    )
  if (erroTabela) {
    throw new Error("A imagem subiu, mas não foi possível ativar a arte. Tente de novo.")
  }
  await carregarArtes({ forcar: true })
}

export async function removerArte(chave) {
  const supabase = getSupabaseClient()
  const atual = (cacheArtes || {})[chave]
  const { error } = await supabase.from("arte_carteirinha").delete().eq("chave", chave)
  if (error) throw new Error("Não foi possível remover a arte agora. Tente de novo.")
  if (atual?.caminho) {
    await supabase.storage.from("arte-carteirinha").remove([atual.caminho])
  }
  await carregarArtes({ forcar: true })
}

export async function removerTodasArtes() {
  const supabase = getSupabaseClient()
  const caminhos = Object.values(cacheArtes || {}).map((arte) => arte.caminho).filter(Boolean)
  const { error } = await supabase
    .from("arte_carteirinha")
    .delete()
    .in("chave", FACES_ARTE.map((face) => face.chave))
  if (error) throw new Error("Não foi possível voltar à arte genérica agora. Tente de novo.")
  if (caminhos.length) {
    await supabase.storage.from("arte-carteirinha").remove(caminhos)
  }
  await carregarArtes({ forcar: true })
}
