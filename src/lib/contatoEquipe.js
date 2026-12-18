// Número oficial de WhatsApp da equipe da SEMDIH para pedir convite de
// acesso, só dígitos com DDI+DDD.
export const NUMERO_WHATSAPP_EQUIPE = "5521966698637"

export function mensagemPedirConvite({ nome, cpf, protocolo }) {
  const linhas = [
    "Olá! Preciso de um convite para acessar minha solicitação de carteirinha no Evite Filas.",
    nome ? `Nome do titular: ${nome}` : null,
    cpf ? `CPF do titular: ${cpf}` : null,
    protocolo ? `Protocolo: ${protocolo}` : null,
  ].filter(Boolean)
  return linhas.join("\n")
}

export async function pedirConviteWhatsApp(dados) {
  const mensagem = mensagemPedirConvite(dados)
  if (NUMERO_WHATSAPP_EQUIPE) {
    window.open(
      `https://wa.me/${NUMERO_WHATSAPP_EQUIPE}?text=${encodeURIComponent(mensagem)}`,
      "_blank",
      "noopener",
    )
    return "aberto"
  }
  try {
    await navigator.clipboard.writeText(mensagem)
    return "copiado"
  } catch {
    return mensagem
  }
}
