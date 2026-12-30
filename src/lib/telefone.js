export function normalizarTelefoneBrasil(valor) {
  const digitos = String(valor || "").replace(/\D/g, "")
  const completo = digitos.length === 11 ? `55${digitos}` : digitos
  return /^55[1-9]\d9\d{8}$/.test(completo) ? `+${completo}` : ""
}

export function formatarTelefoneBrasil(valor) {
  const telefone = normalizarTelefoneBrasil(valor)
  if (!telefone) return valor
  const digitos = telefone.slice(3)
  return `+55 (${digitos.slice(0, 2)}) ${digitos.slice(2, 7)} - ${digitos.slice(7)}`
}

// Dígitos comparáveis de um telefone brasileiro, sem o DDI 55, para
// conferir se dois números são o mesmo (ex.: emergência x WhatsApp).
export function digitosTelefoneComparavel(valor) {
  const digitos = String(valor || "").replace(/\D/g, "")
  return digitos.length === 13 && digitos.startsWith("55")
    ? digitos.slice(2)
    : digitos
}

export function telefonesIguais(a, b) {
  const da = digitosTelefoneComparavel(a)
  const db = digitosTelefoneComparavel(b)
  return da.length >= 10 && da === db
}
