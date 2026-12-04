import { getSupabaseClient } from "./supabase"

const LAUDO_BUCKET = "solicitacao-laudos"
const FOTO_BUCKET = "solicitacao-fotos"

function mensagemDoErro(erro, fallback) {
  return erro instanceof Error && erro.message ? erro.message : fallback
}

export async function enviarSolicitacao({ tipoCarteirinha, dados, laudo, foto }) {
  if (import.meta.env.VITE_SUPABASE_SUBMISSIONS_ENABLED !== "true") {
    throw new Error(
      "O envio ainda está desativado. A migração do banco e as funções do Supabase precisam ser publicadas primeiro.",
    )
  }

  const supabase = getSupabaseClient()
  const { data: inicial, error: erroInicial } = await supabase.functions.invoke(
    "start-submission",
    {
      body: {
        tipoCarteirinha,
        dados,
        declaracao: true,
        arquivos: {
          laudo: { type: laudo.type, size: laudo.size },
          foto: { type: foto.type, size: foto.size },
        },
      },
    },
  )

  if (erroInicial) {
    throw new Error(mensagemDoErro(erroInicial, "Não foi possível iniciar o envio."))
  }
  if (
    !inicial ||
    typeof inicial.id !== "string" ||
    !inicial.uploads?.laudo?.path ||
    !inicial.uploads?.laudo?.token ||
    !inicial.uploads?.foto?.path ||
    !inicial.uploads?.foto?.token
  ) {
    throw new Error("O serviço retornou dados incompletos para o envio.")
  }

  try {
    const { error: erroLaudo } = await supabase.storage
      .from(LAUDO_BUCKET)
      .uploadToSignedUrl(inicial.uploads.laudo.path, inicial.uploads.laudo.token, laudo, {
        contentType: laudo.type,
      })
    if (erroLaudo) {
      throw new Error(`Não foi possível enviar o laudo: ${mensagemDoErro(erroLaudo, "tente novamente.")}`)
    }

    const { error: erroFoto } = await supabase.storage
      .from(FOTO_BUCKET)
      .uploadToSignedUrl(inicial.uploads.foto.path, inicial.uploads.foto.token, foto, {
        contentType: foto.type,
      })
    if (erroFoto) {
      throw new Error(`Não foi possível enviar a foto: ${mensagemDoErro(erroFoto, "tente novamente.")}`)
    }

    const { data: finalizada, error: erroFinal } = await supabase.functions.invoke(
      "finalize-submission",
      { body: { id: inicial.id } },
    )
    if (erroFinal) {
      const { data: tentativaFinal, error: erroTentativa } = await supabase.functions.invoke(
        "finalize-submission",
        { body: { id: inicial.id } },
      )
      if (!erroTentativa && tentativaFinal?.protocolo && tentativaFinal?.criadoEm) {
        return tentativaFinal
      }
      throw new Error(mensagemDoErro(erroFinal, "Não foi possível concluir o envio."))
    }
    if (!finalizada?.protocolo || !finalizada?.criadoEm) {
      throw new Error("O serviço não confirmou o protocolo da solicitação.")
    }

    return finalizada
  } catch (erroEnvio) {
    const { error: erroCancelamento } = await supabase.functions.invoke(
      "cancel-submission",
      { body: { id: inicial.id } },
    )
    if (erroCancelamento) {
      throw new Error(
        `${mensagemDoErro(erroEnvio, "O envio falhou.")} Não foi possível limpar os anexos temporários; contate a equipe de suporte.`,
        { cause: erroEnvio },
      )
    }
    throw erroEnvio
  }
}
