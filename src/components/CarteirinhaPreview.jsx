import { Box, Button, Image, Stack, Text } from "@chakra-ui/react"
import { useRef, useState } from "react"
import { QRCodeSVG } from "qrcode.react"
import "./carteirinha-preview.css"

function limitar(valor, minimo, maximo) {
  return Math.min(maximo, Math.max(minimo, valor))
}

function distanciaEntrePontos(primeiro, segundo) {
  return Math.hypot(primeiro.x - segundo.x, primeiro.y - segundo.y)
}

function formatarValidade(valor) {
  if (!valor) return ""
  const data = new Date(`${valor}T00:00:00`)
  if (Number.isNaN(data.getTime())) return ""
  return `Validade: ${new Intl.DateTimeFormat("pt-BR").format(data)}`
}

function formatarDataNascimento(valor) {
  if (!valor) return "Data de nascimento"
  const data = new Date(`${valor}T00:00:00`)
  return new Intl.DateTimeFormat("pt-BR").format(data)
}

// Valor longo no campo branco: fonte um pouco menor para caber sem
// cortar nem sobrepor (nome/endereço compridos).
function classePorTamanho(valor, limiteLongo, limiteMuitoLongo) {
  const tamanho = String(valor || "").length
  if (tamanho > limiteMuitoLongo) return "carteirinha-preview-field-muito-longo"
  if (tamanho > limiteLongo) return "carteirinha-preview-field-longo"
  return ""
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
  qrValue = "",
  mostrarMarcaDagua = true,
  ajustavel = true,
  campos,
  coberturas = [],
  className = "",
  ariaHidden = false,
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
      className={`carteirinha-preview-face ${className}`}
      onContextMenu={(event) => event.preventDefault()}
      aria-label={alt}
      aria-hidden={ariaHidden}
    >
      <Image className="carteirinha-preview-art" src={src} alt={alt} draggable={false} />
      {mostrarFoto && (fotoSrc ? (
        <Box
          className="carteirinha-preview-photo-frame"
          onPointerDown={ajustavel ? iniciarAjusteFoto : undefined}
          onPointerMove={ajustavel ? moverAjusteFoto : undefined}
          onPointerUp={ajustavel ? encerrarAjusteFoto : undefined}
          onPointerCancel={ajustavel ? encerrarAjusteFoto : undefined}
          role="group"
          aria-label={ajustavel
            ? "Arraste a foto para reposicioná-la ou use dois dedos para ajustar o zoom"
            : "Foto da carteirinha"}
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
      {qrValue && (
        <Box className="carteirinha-preview-qr-placeholder" aria-label="QR code público do laudo">
          <QRCodeSVG
            value={qrValue}
            size={256}
            level="M"
            includeMargin={false}
            style={{ width: "100%", height: "100%" }}
          />
        </Box>
      )}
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
          style={{ ...campo.posicao, zIndex: 2 }}
        >
          {campo.valor}
        </Box>
      ))}
      {coberturas.map((cobertura) => (
        <Box
          key={cobertura.nome}
          aria-hidden="true"
          style={{
            position: "absolute",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#fff",
            fontWeight: 700,
            fontSize: "clamp(10px, 3.5cqw, 16px)",
            textAlign: "center",
            zIndex: 1,
            ...cobertura.posicao,
          }}
        >
          Oculto na prévia
        </Box>
      ))}
      {mostrarMarcaDagua && (
        <Box className="carteirinha-preview-watermark-layer" aria-hidden="true">
          {Array.from({ length: 5 }, (_, index) => (
            <Box className="carteirinha-preview-watermark" key={index}>
              PRÉVIA — NÃO OFICIAL • PRÉVIA — NÃO OFICIAL
            </Box>
          ))}
        </Box>
      )}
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
  modoOficial = false,
  marcaDagua = false,
  previaSegura = false,
  qrValue = "",
}) {
  const [ladoVisivel, setLadoVisivel] = useState("frente")
  // Prévia do solicitante: blocos opacos sobre assinatura do secretário,
  // símbolo da secretaria/prefeitura e faixa da lei (arte é imagem única).
  const usarPreviaSegura = previaSegura || !modoOficial
  const frenteExibida = frenteSrc
  const versoExibido = versoSrc
  const localNascimento = [dados.naturalidadeCidade, dados.naturalidadeUf]
    .filter(Boolean)
    .join(" - ") || "Naturalidade"
  const localEData = `${localNascimento} • ${formatarDataNascimento(dados.nascimento)}`
  const camposFrente = tipo === "ciptea"
    ? [
        { nome: "usuario", valor: (dados.nome || "Nome do usuário").toLocaleUpperCase("pt-BR"), classe: `carteirinha-preview-name ${String(dados.nome || "").length > 26 ? "carteirinha-preview-name-longo" : ""}`, posicao: { left: "5%", top: "48.7%", width: "90%", textAlign: "center" } },
        { nome: "cid", valor: dados.cidsAprovados || "F84", classe: classePorTamanho(dados.cidsAprovados, 8, 14), posicao: { left: "7.3%", top: "60%", width: "20.5%" } },
        { nome: "sangue", valor: dados.tipoSanguineo || "Fator RH", posicao: { left: "34.2%", top: "60%", width: "16.5%" } },
        { nome: "cpf", valor: dados.cpf || "CPF", posicao: { left: "55.2%", top: "60%", width: "37.5%" } },
        { nome: "nascimento", valor: localEData, classe: classePorTamanho(localEData, 34, 46), posicao: { left: "7.3%", top: "68.4%", width: "85.5%" } },
      ]
    : [
        { nome: "usuario", valor: (dados.nome || "Nome do usuário").toLocaleUpperCase("pt-BR"), classe: `carteirinha-preview-name ${String(dados.nome || "").length > 26 ? "carteirinha-preview-name-longo" : ""}`, posicao: { left: "5%", top: "48.7%", width: "90%", textAlign: "center" } },
        { nome: "cid", valor: dados.cidsAprovados || "A validar", classe: classePorTamanho(dados.cidsAprovados, 14, 22), posicao: { left: "7.3%", top: "60.7%", width: "33%" } },
        { nome: "condicao", valor: dados.condicaoAprovada || "Após análise do laudo", classe: classePorTamanho(dados.condicaoAprovada, 18, 28), posicao: { left: "47.4%", top: "60.7%", width: "44.5%" } },
        { nome: "nascimento", valor: localEData, classe: classePorTamanho(localEData, 24, 34), posicao: { left: "7.3%", top: "68.4%", width: "62.5%" } },
        { nome: "sangue", valor: dados.tipoSanguineo || "Fator RH", posicao: { left: "75.2%", top: "68.4%", width: "16.5%" } },
        { nome: "cpf", valor: dados.cpf || "CPF", posicao: { left: "7.3%", top: "77.2%", width: "33.5%" } },
        // Validade opcional: só aparece quando a equipe incluiu na análise.
        ...(formatarValidade(dados.validadeCarteirinha)
          ? [{ nome: "validade", valor: formatarValidade(dados.validadeCarteirinha), posicao: { left: "47.4%", top: "77.2%", width: "44.5%" } }]
          : []),
      ]

  const camposVerso = [
    { nome: "responsavel", valor: dados.responsavelNome || "Nome completo", classe: classePorTamanho(dados.responsavelNome, 30, 42), posicao: { left: "7.3%", top: "21%", width: "85.5%" } },
    { nome: "endereco", valor: montarEndereco(dados), classe: `carteirinha-preview-address ${classePorTamanho(montarEndereco(dados), 95, 130)}`, posicao: { left: "7.3%", top: "30%", width: "85.5%", height: "12%" } },
    { nome: "cpf", valor: dados.responsavelCpf || "CPF do responsável", posicao: { left: "7.3%", top: "43.2%", width: "56%" } },
    { nome: "telefone", valor: dados.telefoneEmergencia || "Telefone para emergências", classe: "carteirinha-preview-phone", posicao: { left: "10%", top: "82.4%", width: "80%", textAlign: "center" } },
  ]

  const corCobertura = tipo === "ciptea" ? "#074da2" : "#148c3c"
  const coberturasFrente = !usarPreviaSegura ? [] : tipo === "ciptea"
    ? [
        { nome: "logo-secretaria", posicao: { left: "0", top: "73%", width: "100%", height: "14.5%", background: corCobertura } },
        { nome: "lei", posicao: { left: "0", top: "87.5%", width: "100%", height: "12.5%", background: corCobertura } },
      ]
    : [
        { nome: "logo-secretaria", posicao: { left: "39%", top: "72.5%", width: "61%", height: "8.5%", background: corCobertura } },
        { nome: "lei", posicao: { left: "0", top: "87.5%", width: "100%", height: "12.5%", background: corCobertura } },
      ]
  const coberturasVerso = !usarPreviaSegura ? [] : [
    { nome: "logo", posicao: { left: "64%", top: "38.5%", width: "36%", height: "8.5%", background: corCobertura } },
    { nome: "secretaria", posicao: { left: "0", top: "48%", width: "100%", height: "8.5%", background: corCobertura } },
    { nome: "assinatura", posicao: { left: "0", top: "57%", width: "69%", height: "17.5%", background: corCobertura } },
    { nome: "lei", posicao: { left: "0", top: "87.5%", width: "100%", height: "12.5%", background: corCobertura } },
  ]

  if (modoOficial) {
    const ajusteFinalFoto = ajusteFoto || { x: 50, y: 50, zoom: 1 }
    return (
      <Box
        className="carteirinha-preview-section carteirinha-oficial-section"
        aria-label="Carteirinha finalizada"
      >
        <Box className="carteirinha-oficial-pages">
          <CardFace
            className="carteirinha-oficial-page"
            src={frenteExibida}
            alt="Frente da carteirinha"
            fotoSrc={fotoSrc}
            ajusteFoto={ajusteFinalFoto}
            mostrarFoto
            mostrarMarcaDagua={marcaDagua}
            ajustavel={false}
            campos={camposFrente}
            coberturas={coberturasFrente}
          />
          <CardFace
            className="carteirinha-oficial-page"
            src={versoExibido}
            alt="Verso da carteirinha"
            qrValue={qrValue}
            mostrarMarcaDagua={marcaDagua}
            campos={camposVerso}
            coberturas={coberturasVerso}
          />
        </Box>
      </Box>
    )
  }

  return (
    <Box className="carteirinha-preview-section" w="full" minW="0">
      <Text fontWeight="semibold" mb="1" textAlign="center">Pré-visualização para conferência</Text>
      <Stack gap="2" align="center" w="full" minW="0">
        <Text fontSize="sm" fontWeight="medium">
          {ladoVisivel === "frente" ? "Frente" : "Verso"}
        </Text>
        {ladoVisivel === "frente" && fotoSrc && (
          <Stack gap="2" w="full" maxW="320px" mx="auto" aria-label="Ajustes da foto">
            <Text fontSize="sm" fontWeight="medium">
              Arraste a foto com o mouse para ajustar a posição. Na tela sensível ao toque, arraste com um dedo e use dois dedos para aproximar.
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
          </Stack>
        )}
        <Box
          className="carteirinha-preview-flip-container"
          role="group"
          aria-label={`Pré-visualização da carteirinha: ${ladoVisivel}`}
        >
          <Box
            className={`carteirinha-preview-flip-inner${ladoVisivel === "verso" ? " is-flipped" : ""}`}
          >
            <CardFace
              className="carteirinha-preview-flip-side carteirinha-preview-flip-front"
              src={frenteExibida}
              alt="Frente da carteirinha"
              fotoSrc={fotoSrc}
              ajusteFoto={ajusteFoto}
              onAjusteFotoChange={onAjusteFotoChange}
              mostrarFoto
              campos={camposFrente}
            coberturas={coberturasFrente}
              ariaHidden={ladoVisivel !== "frente"}
            />
            <CardFace
              className="carteirinha-preview-flip-side carteirinha-preview-flip-back"
              src={versoExibido}
              alt="Verso da carteirinha"
              mostrarQrPendente
              campos={camposVerso}
            coberturas={coberturasVerso}
              ariaHidden={ladoVisivel !== "verso"}
            />
          </Box>
        </Box>
        <Button
          w="216px"
          maxW="100%"
          size="sm"
          variant="outline"
          onClick={() => setLadoVisivel((lado) => lado === "frente" ? "verso" : "frente")}
          aria-label={`Virar para ${ladoVisivel === "frente" ? "o verso" : "a frente"}`}
        >
          Ver {ladoVisivel === "frente" ? "verso" : "frente"}
        </Button>
      </Stack>
    </Box>
  )
}

export default CarteirinhaPreview
