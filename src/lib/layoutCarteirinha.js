import { useEffect, useState } from "react"
import { getSupabaseClient } from "./supabase"

// Layout (posições dos campos) da carteirinha, editável pela equipe no
// editor visual. Fica no Supabase (tabela layout_carteirinha): leitura
// pública do layout ativo, escrita só equipe (RLS). Sem linha salva,
// valem as posições padrão abaixo — as mesmas da versão demonstrativa
// de 31/12/2026. Coordenadas em % da face (left/top/width/height).
//
// Decisão do Matheus em 31/12/2026: se a equipe de cada prefeitura pode
// mexer no layout fica em aberto. Por isso o editor existe, mas a
// permissão de uso é uma chave separada — na versão multi-prefeitura,
// ela vira uma opção por prefeitura (ligada/desligada), sem mudar o
// editor nem o renderizador.
export const EDITOR_LAYOUT_HABILITADO = true

function campo(id, rotulo, left, top, width, extra = {}) {
  return {
    id,
    rotulo,
    left,
    top,
    width,
    height: extra.height ?? null,
    fonte: extra.fonte ?? 4.1, // tamanho base em cqw (relativo à largura da face)
    escalaFonte: 1,
    alinhamento: extra.alinhamento ?? "left",
    cor: extra.cor ?? null, // null = cor padrão da classe do campo
    visivel: true,
    tipo: extra.tipo ?? "texto", // texto | foto | qr
  }
}

const frenteCiptea = [
  campo("foto", "Foto 3x4", 29, 16.5, 42, { height: 30, tipo: "foto" }),
  campo("usuario", "Nome do usuário", 5, 48.7, 90, { fonte: 5.5, alinhamento: "center", cor: "#ffffff" }),
  campo("cid", "CID", 7.3, 60, 20.5),
  campo("sangue", "Fator RH", 34.2, 60, 16.5),
  campo("cpf", "CPF", 55.2, 60, 37.5),
  campo("nascimento", "Naturalidade e nascimento", 7.3, 68.4, 85.5),
]

const frenteGirassol = [
  campo("foto", "Foto 3x4", 29, 16.5, 42, { height: 30, tipo: "foto" }),
  campo("usuario", "Nome do usuário", 5, 48.7, 90, { fonte: 5.5, alinhamento: "center", cor: "#ffffff" }),
  campo("cid", "CID", 7.3, 60.7, 33),
  campo("condicao", "Condição", 47.4, 60.7, 44.5),
  campo("nascimento", "Naturalidade e nascimento", 7.3, 68.4, 62.5),
  campo("sangue", "Fator RH", 75.2, 68.4, 16.5),
  campo("cpf", "CPF", 7.3, 77.2, 33.5),
  campo("validade", "Validade", 47.4, 77.2, 44.5),
]

const verso = () => [
  campo("responsavel", "Responsável", 7.3, 21, 85.5),
  campo("endereco", "Endereço", 7.3, 30, 85.5, { height: 12, fonte: 3.5 }),
  campo("cpf", "CPF do responsável", 7.3, 43.2, 56),
  campo("qr", "QR do laudo", 70.2, 58.2, 24, { height: 15.7, tipo: "qr" }),
  campo("telefone", "Telefone de emergência", 10, 82.4, 80, { fonte: 4.5, alinhamento: "center", cor: "#fff200" }),
]

export const LAYOUT_PADRAO = {
  "ciptea-frente": frenteCiptea,
  "ciptea-verso": verso(),
  "girassol-frente": frenteGirassol,
  "girassol-verso": verso(),
}

export function layoutPadrao(chave) {
  return (LAYOUT_PADRAO[chave] || []).map((item) => ({ ...item }))
}

// Junta o layout salvo sobre o padrão: campo novo no código aparece no
// padrão, campo salvo com valores inválidos é ignorado.
export function mesclarLayout(chave, salvo) {
  const padrao = layoutPadrao(chave)
  if (!Array.isArray(salvo)) return padrao
  const porId = new Map(salvo.filter((item) => item && item.id).map((item) => [item.id, item]))
  return padrao.map((item) => {
    const gravado = porId.get(item.id)
    if (!gravado) return item
    const numero = (valor, reserva) => (Number.isFinite(Number(valor)) ? Number(valor) : reserva)
    return {
      ...item,
      left: Math.min(98, Math.max(0, numero(gravado.left, item.left))),
      top: Math.min(98, Math.max(0, numero(gravado.top, item.top))),
      width: Math.min(100, Math.max(4, numero(gravado.width, item.width))),
      height: gravado.height == null ? item.height : Math.min(100, Math.max(3, numero(gravado.height, item.height ?? 10))),
      escalaFonte: Math.min(2, Math.max(0.5, numero(gravado.escalaFonte, 1))),
      alinhamento: ["left", "center", "right"].includes(gravado.alinhamento) ? gravado.alinhamento : item.alinhamento,
      cor: typeof gravado.cor === "string" && /^#[0-9a-fA-F]{6}$/.test(gravado.cor) ? gravado.cor : item.cor,
      visivel: gravado.visivel !== false,
    }
  })
}

let cacheLayouts = null
let promessaLayouts = null
const ouvintes = new Set()

function avisarOuvintes() {
  ouvintes.forEach((ouvinte) => ouvinte(cacheLayouts || {}))
}

export async function carregarLayouts({ forcar = false } = {}) {
  if (cacheLayouts && !forcar) return cacheLayouts
  if (promessaLayouts && !forcar) return promessaLayouts
  promessaLayouts = (async () => {
    try {
      const supabase = getSupabaseClient()
      const { data, error } = await supabase
        .from("layout_carteirinha")
        .select("chave, campos, atualizado_em")
      if (error) throw error
      const layouts = {}
      for (const linha of data || []) {
        layouts[linha.chave] = {
          campos: mesclarLayout(linha.chave, linha.campos),
          atualizadoEm: linha.atualizado_em,
        }
      }
      cacheLayouts = layouts
    } catch {
      // Sem acesso ao banco, segue com as posições padrão.
      cacheLayouts = cacheLayouts || {}
    } finally {
      promessaLayouts = null
    }
    avisarOuvintes()
    return cacheLayouts
  })()
  return promessaLayouts
}

// Hook: { "ciptea-frente": { campos: [...] }, ... } — vazio = padrão.
export function useLayoutsCarteirinha() {
  const [layouts, setLayouts] = useState(cacheLayouts || {})
  useEffect(() => {
    ouvintes.add(setLayouts)
    carregarLayouts()
    return () => ouvintes.delete(setLayouts)
  }, [])
  return layouts
}

// Campos efetivos de uma face (salvo mesclado ou padrão).
export function camposDaFace(layouts, chave) {
  return layouts?.[chave]?.campos || layoutPadrao(chave)
}

export async function salvarLayout(chave, campos, usuarioId) {
  const supabase = getSupabaseClient()
  const limpos = campos.map((item) => ({
    id: item.id,
    left: Math.round(item.left * 10) / 10,
    top: Math.round(item.top * 10) / 10,
    width: Math.round(item.width * 10) / 10,
    height: item.height == null ? null : Math.round(item.height * 10) / 10,
    escalaFonte: Math.round(item.escalaFonte * 100) / 100,
    alinhamento: item.alinhamento,
    cor: item.cor,
    visivel: item.visivel !== false,
  }))
  const { error } = await supabase
    .from("layout_carteirinha")
    .upsert(
      { chave, campos: limpos, atualizado_em: new Date().toISOString(), atualizado_por: usuarioId || null },
      { onConflict: "chave" },
    )
  if (error) throw new Error("Não foi possível salvar o layout agora. Confira a internet e tente de novo.")
  await carregarLayouts({ forcar: true })
}

export async function restaurarLayoutPadrao(chave) {
  const supabase = getSupabaseClient()
  const { error } = await supabase.from("layout_carteirinha").delete().eq("chave", chave)
  if (error) throw new Error("Não foi possível restaurar o padrão agora. Tente de novo.")
  await carregarLayouts({ forcar: true })
}
