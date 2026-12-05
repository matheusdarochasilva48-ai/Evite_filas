export function normalizarCpf(valor: unknown) {
  if (typeof valor !== "string" && typeof valor !== "number") return "";
  const digitos = String(valor).replace(/\D/g, "");
  if (!validarCpf(digitos)) return "";
  return digitos;
}

export function validarCpf(valor: unknown) {
  if (typeof valor !== "string" && typeof valor !== "number") return false;
  const digitos = String(valor).replace(/\D/g, "");
  if (!/^\d{11}$/.test(digitos) || /^(\d)\1{10}$/.test(digitos)) {
    return false;
  }

  for (let indice = 9; indice <= 10; indice++) {
    let soma = 0;
    for (let posicao = 0; posicao < indice; posicao++) {
      soma += Number(digitos[posicao]) * (indice + 1 - posicao);
    }
    const verificador = (soma * 10) % 11 % 10;
    if (verificador !== Number(digitos[indice])) return false;
  }

  return true;
}

export function formatarCpf(valor: unknown) {
  const digitos = normalizarCpf(valor);
  if (!digitos) return "";
  return `${digitos.slice(0, 3)}.${digitos.slice(3, 6)}.${
    digitos.slice(6, 9)
  }-${digitos.slice(9)}`;
}

export async function emailInternoPorCpf(cpf: string, segredo: string) {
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
    new TextEncoder().encode(`login-solicitante:${cpf}`),
  );
  const hash = Array.from(
    new Uint8Array(assinatura),
    (byte) => byte.toString(16).padStart(2, "0"),
  ).join("");
  return `cpf-${hash}@login.evite-filas.invalid`;
}
