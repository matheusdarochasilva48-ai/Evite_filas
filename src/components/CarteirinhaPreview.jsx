import { Box, Button, Image, Stack, Text } from "@chakra-ui/react"
import { useRef } from "react"
import "./carteirinha-preview.css"

function limitar(valor, minimo, maximo) {
  return Math.min(maximo, Math.max(minimo, valor))
}

function distanciaEntrePontos(primeiro, segundo) {
  return Math.hypot(primeiro.x - segundo.x, primeiro.y - segundo.y)
}

function formatarDataNascimento(valor) {
  if (!valor) return "Data de nascimento"
  const data = new Date(`${valor}T00:00:00`)
  return new Intl.DateTimeFormat("pt-BR").format(data)
}

function montarEndereco(dados) {
  return [
    dados.rua && `${dados.rua}${dados.semNumero ? ", S/N" : dados.numero ? `, ${dados.numero}` : ""}`,
    dados.complemento,
    dados.bairro,
    [dados.cidade, dados.estado].filter(Boolean).join(" - "),
    dados.cep,
  ].filter(Boolean).join(", ") || "Endereço completo"
}

function CardFace({
  src,
  alt,
  fotoSrc,
  ajusteFoto,
  onAjusteFotoChange,
  mostrarFoto = false,
  mostrarQrPendente = false,
  campos,
}) {
  const ponteirosAtivos = useRef(new Map())
  const arrastoAnterior = useRef(null)
  const gestoZoom = useRef(null)

  const iniciarAjusteFoto = (event) => {
    if (!fotoSrc) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    ponteirosAtivos.current.set(event.pointerId, { x: event.clientX, y: event.clientY })

    if (ponteirosAtivos.current.size === 1) {
      arrastoAnterior.current = { x: event.clientX, y: event.clientY }
    } else if (ponteirosAtivos.current.size === 2) {
      const [primeiro, segundo] = Array.from(ponteirosAtivos.current.values())
      gestoZoom.current = {
        distancia: distanciaEntrePontos(primeiro, segundo),
        zoom: ajusteFoto.zoom,
      }
      arrastoAnterior.current = null
    }
  }

  const moverAjusteFoto = (event) => {
    const ponteiros = ponteirosAtivos.current
    if (!ponteiros.has(event.pointerId)) return

    ponteiros.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (ponteiros.size >= 2 && gestoZoom.current) {
      const [primeiro, segundo] = Array.from(ponteiros.values())
      const distancia = distanciaEntrePontos(primeiro, segundo)
      const zoom = limitar(
        gestoZoom.current.zoom * distancia / Math.max(gestoZoom.current.distancia, 1),
        1,
        3,
      )
      onAjusteFotoChange({ zoom })
      return
    }

    if (ponteiros.size !== 1 || !arrastoAnterior.current) return
    const anterior = arrastoAnterior.current
    const retangulo = event.currentTarget.getBoundingClientRect()
    const deltaX = event.clientX - anterior.x
    const deltaY = event.clientY - anterior.y
    arrastoAnterior.current = { x: event.clientX, y: event.clientY }
    onAjusteFotoChange({
      x: limitar(ajusteFoto.x - deltaX / retangulo.width * 100, 0, 100),
      y: limitar(ajusteFoto.y - deltaY / retangulo.height * 100, 0, 100),
    })
  }

  const encerrarAjusteFoto = (event) => {
    const ponteiros = ponteirosAtivos.current
    ponteiros.delete(event.pointerId)
    gestoZoom.current = null
    if (ponteiros.size === 1) {
      arrastoAnterior.current = Array.from(ponteiros.values())[0]
    } else {
      arrastoAnterior.current = null
    }
  }

  return (
    <Box
      className="carteirinha-preview-face"
      onContextMenu={(event) => event.preventDefault()}
      aria-label={`Pré-visualização: ${alt}`}
    >
      <Image className="carteirinha-preview-art" src={src} alt={alt} draggable={false} />
      {mostrarFoto && (fotoSrc ? (
        <Box
          className="carteirinha-preview-photo-frame"
          onPointerDown={iniciarAjusteFoto}
          onPointerMove={moverAjusteFoto}
          onPointerUp={encerrarAjusteFoto}
          onPointerCancel={encerrarAjusteFoto}
          role="group"
          aria-label="Arraste a foto para reposicioná-la ou use dois dedos para ajustar o zoom"
        >
          <Image
            className="carteirinha-preview-photo"
            src={fotoSrc}
            alt="Foto 3x4 selecionada"
            draggable={false}
            style={{
              objectPosition: `${ajusteFoto.x}% ${ajusteFoto.y}%`,
              transform: `scale(${ajusteFoto.zoom})`,
              transformOrigin: `${ajusteFoto.x}% ${ajusteFoto.y}%`,
            }}
          />
        </Box>
      ) : (
        <Box className="carteirinha-preview-photo-frame">
          <Box className="carteirinha-preview-photo-placeholder">Foto 3x4</Box>
        </Box>
      ))}
      {mostrarQrPendente && (
        <Box className="carteirinha-preview-qr-placeholder">
          <Text>QR do laudo</Text>
          <Text fontSize="0.8em">após análise</Text>
        </Box>
      )}
      {campos.map((campo) => (
        <Box
          key={campo.nome}
          className={`carteirinha-preview-field ${campo.classe || ""}`}
          style={campo.posicao}
        >
          {campo.valor}
        </Box>
      ))}
      <Box className="carteirinha-preview-watermark carteirinha-preview-watermark-top">
        PRÉVIA — NÃO OFICIAL
      </Box>
      <Box className="carteirinha-preview-watermark">PRÉVIA — NÃO OFICIAL</Box>
    </Box>
  )
}

function CarteirinhaPreview({
  tipo,
  frenteSrc,
  versoSrc,
  dados,
  fotoSrc,
  ajusteFoto,
  onAjusteFotoChange,
}) {
  const localNascimento = [dados.naturalidadeCidade, dados.naturalidadeUf]
    .filter(Boolean)
    .join(" - ") || "Naturalidade"
  const localEData = `${localNascimento} • ${formatarDataNascimento(dados.nascimento)}`
  const camposFrente = tipo === "ciptea"
    ? [
        { nome: "usuario", valor: dados.nome || "Nome do usuário", classe: "carteirinha-preview-name", posicao: { left: "10%", top: "49%", width: "80%", textAlign: "center" } },
        { nome: "cid", valor: "F84", posicao: { left: "7%", top: "59.1%", width: "21%" } },
        { nome: "sangue", valor: dados.tipoSanguineo || "Fator RH", posicao: { left: "34%", top: "59.1%", width: "17%" } },
        { nome: "cpf", valor: dados.cpf || "CPF", posicao: { left: "54.5%", top: "59.1%", width: "39%" } },
        { nome: "nascimento", valor: localEData, posicao: { left: "7%", top: "68.2%", width: "86%" } },
      ]
    : [
        { nome: "usuario", valor: dados.nome || "Nome do usuário", classe: "carteirinha-preview-name", posicao: { left: "10%", top: "49%", width: "80%", textAlign: "center" } },
        { nome: "cid", valor: "A validar", posicao: { left: "7%", top: "60.5%", width: "31%" } },
        { nome: "condicao", valor: "Após análise do laudo", posicao: { left: "47%", top: "60.5%", width: "45%" } },
        { nome: "nascimento", valor: localEData, posicao: { left: "7%", top: "68.2%", width: "63%" } },
        { nome: "sangue", valor: dados.tipoSanguineo || "Fator RH", posicao: { left: "75%", top: "68.2%", width: "17%" } },
        { nome: "cpf", valor: dados.cpf || "CPF", posicao: { left: "7%", top: "76.3%", width: "34%" } },
      ]

  const camposVerso = [
    { nome: "responsavel", valor: dados.responsavelNome || "Nome completo", posicao: { left: "8%", top: "20.8%", width: "84%" } },
    { nome: "endereco", valor: montarEndereco(dados), classe: "carteirinha-preview-address", posicao: { left: "8%", top: "29.8%", width: "84%", height: "12%" } },
    { nome: "cpf", valor: dados.responsavelCpf || "CPF do responsável", posicao: { left: "7%", top: "43%", width: "38%" } },
    { nome: "telefone", valor: dados.telefoneEmergencia || "Telefone para emergências", classe: "carteirinha-preview-phone", posicao: { left: "10%", top: "82.4%", width: "80%", textAlign: "center" } },
  ]

  return (
    <Box className="carteirinha-preview-section">
      <Text fontWeight="semibold" mb="1">Pré-visualização para conferência</Text>
      <Text fontSize="sm" color="gray.600" mb="4">
        Confira os dados nos campos da arte. A versão oficial será impressa somente pela Secretaria após a análise.
      </Text>
      <Stack direction={{ base: "column", sm: "row" }} gap="4" align="start">
        <Stack gap="2">
          <Text fontSize="sm" fontWeight="medium">Frente</Text>
          <CardFace
            src={frenteSrc}
            alt="Frente da carteirinha"
            fotoSrc={fotoSrc}
            ajusteFoto={ajusteFoto}
            onAjusteFotoChange={onAjusteFotoChange}
            mostrarFoto
            campos={camposFrente}
          />
          {fotoSrc && (
            <Stack gap="2" w="216px" maxW="100%" aria-label="Ajustes da foto">
              <Text fontSize="sm" fontWeight="medium">
                Arraste a foto para reposicioná-la; em telas sensíveis ao toque, use dois dedos para aproximar.
              </Text>
              <label className="carteirinha-photo-adjustment">
                <span>Zoom: {ajusteFoto.zoom.toFixed(1)}x</span>
                <input
                  type="range"
                  min="1"
                  max="3"
                  step="0.1"
                  value={ajusteFoto.zoom}
                  onChange={(event) => onAjusteFotoChange({ zoom: Number(event.target.value) })}
                  aria-label="Zoom da foto"
                />
              </label>
              <label className="carteirinha-photo-adjustment">
                <span>Posição horizontal</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={ajusteFoto.x}
                  onChange={(event) => onAjusteFotoChange({ x: Number(event.target.value) })}
                  aria-label="Posição horizontal da foto"
                />
              </label>
              <label className="carteirinha-photo-adjustment">
                <span>Posição vertical</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={ajusteFoto.y}
                  onChange={(event) => onAjusteFotoChange({ y: Number(event.target.value) })}
                  aria-label="Posição vertical da foto"
                />
              </label>
              <Button
                size="xs"
                variant="outline"
                onClick={() => onAjusteFotoChange({ x: 50, y: 50, zoom: 1 })}
              >
                Centralizar foto
              </Button>
            </Stack>
          )}
        </Stack>
        <Stack gap="2">
          <Text fontSize="sm" fontWeight="medium">Verso</Text>
          <CardFace
            src={versoSrc}
            alt="Verso da carteirinha"
            mostrarQrPendente
            campos={camposVerso}
          />
        </Stack>
      </Stack>
    </Box>
  )
}

export default CarteirinhaPreview
