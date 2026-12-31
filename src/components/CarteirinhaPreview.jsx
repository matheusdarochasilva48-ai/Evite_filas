import { Box, Button, Image, Stack, Text } from "@chakra-ui/react"
import { useRef, useState } from "react"
import { QRCodeSVG } from "qrcode.react"
import { useArtesCarteirinha } from "../lib/arteCarteirinha"
import { camposDaFace, useLayoutsCarteirinha } from "../lib/layoutCarteirinha"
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
  posicaoFoto = null,
  posicaoQr = null,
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
      <Image className="carteirinha-preview-art" src={src} alt={alt} draggable={false} crossOrigin="anonymous" />
      {mostrarFoto && (fotoSrc ? (
        <Box
          className="carteirinha-preview-photo-frame"
          style={posicaoFoto || undefined}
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
        <Box className="carteirinha-preview-photo-frame" style={posicaoFoto || undefined}>
          <Box className="carteirinha-preview-photo-placeholder">Foto 3x4</Box>
        </Box>
      ))}
      {qrValue && (
        <Box className="carteirinha-preview-qr-placeholder" style={posicaoQr || undefined} aria-label="QR code público do laudo">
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
        <Box className="carteirinha-preview-qr-placeholder" style={posicaoQr || undefined}>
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
          className="carteirinha-placeholder-generico"
          style={{
            position: "absolute",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "0.35em",
            boxSizing: "border-box",
            padding: "2% 4%",
            color: cobertura.corTexto || "#fff",
            fontFamily: '"Neulis", Arial, sans-serif',
            fontWeight: 800,
            fontSize: cobertura.fonte || "clamp(7px, 4cqw, 12px)",
            lineHeight: 1.15,
            textAlign: "center",
            zIndex: 1,
            ...cobertura.posicao,
          }}
        >
          <span
            style={{
              border: `1.5px dashed ${cobertura.corTexto || "#fff"}`,
              borderRadius: "8px",
              padding: "0.45em 0.7em",
              maxWidth: "100%",
            }}
          >
            {cobertura.texto}
            {cobertura.subtexto && (
              <span style={{ display: "block", fontWeight: 600, fontSize: "0.78em", marginTop: "0.3em" }}>
                {cobertura.subtexto}
              </span>
            )}
          </span>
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
  // Versão demonstrativa/genérica (31/12/2026): a arte original traz logo,
  // secretaria, assinatura e lei de um município específico embutidos na
  // imagem. Coberturas com placeholders genéricos ficam visíveis (prévia,
  // impressão e PDF), indicando onde cada prefeitura coloca os seus
  // dados. Se a prefeitura anexou a arte dela na área da equipe, aquela
  // face usa a arte anexada e sem coberturas. previaSegura é aceito por
  // compatibilidade e não muda nada.
  void previaSegura
  const artes = useArtesCarteirinha()
  const layouts = useLayoutsCarteirinha()
  const arteFrente = artes[`${tipo}-frente`]
  const arteVerso = artes[`${tipo}-verso`]
  const frenteExibida = arteFrente?.url || frenteSrc
  const versoExibido = arteVerso?.url || versoSrc
  const localNascimento = [dados.naturalidadeCidade, dados.naturalidadeUf]
    .filter(Boolean)
    .join(" - ") || "Naturalidade"
  const localEData = `${localNascimento} • ${formatarDataNascimento(dados.nascimento)}`
  let camposFrente = tipo === "ciptea"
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

  let camposVerso = [
    { nome: "responsavel", valor: dados.responsavelNome || "Nome completo", classe: classePorTamanho(dados.responsavelNome, 30, 42), posicao: { left: "7.3%", top: "21%", width: "85.5%" } },
    { nome: "endereco", valor: montarEndereco(dados), classe: `carteirinha-preview-address ${classePorTamanho(montarEndereco(dados), 95, 130)}`, posicao: { left: "7.3%", top: "30%", width: "85.5%", height: "12%" } },
    { nome: "cpf", valor: dados.responsavelCpf || "CPF do responsável", posicao: { left: "7.3%", top: "43.2%", width: "56%" } },
    { nome: "telefone", valor: dados.telefoneEmergencia || "Telefone para emergências", classe: "carteirinha-preview-phone", posicao: { left: "10%", top: "82.4%", width: "80%", textAlign: "center" } },
  ]

  // Layout editável (editor da equipe): posições salvas no Supabase
  // valem aqui e, como este componente é o mesmo da prévia, do
  // acompanhamento, da impressão e do PDF, vale em tudo. Sem layout
  // salvo, camposDaFace devolve as posições padrão de sempre.
  const mapaFrente = Object.fromEntries(
    camposDaFace(layouts, `${tipo}-frente`).map((item) => [item.id, item]),
  )
  const mapaVerso = Object.fromEntries(
    camposDaFace(layouts, `${tipo}-verso`).map((item) => [item.id, item]),
  )
  const aplicarLayout = (campos, mapa) => campos
    .filter((campo) => mapa[campo.nome]?.visivel !== false)
    .map((campo) => {
      const item = mapa[campo.nome]
      if (!item) return campo
      return {
        ...campo,
        posicao: {
          left: `${item.left}%`,
          top: `${item.top}%`,
          width: `${item.width}%`,
          ...(item.height != null ? { height: `${item.height}%` } : {}),
          textAlign: item.alinhamento,
          ...(item.cor ? { color: item.cor } : {}),
          ...(item.escalaFonte !== 1
            ? { fontSize: `${(item.fonte * item.escalaFonte).toFixed(2)}cqw` }
            : {}),
        },
      }
    })
  const caixaDe = (item) => (item ? {
    left: `${item.left}%`,
    top: `${item.top}%`,
    width: `${item.width}%`,
    ...(item.height != null ? { height: `${item.height}%` } : {}),
    ...(item.visivel === false ? { display: "none" } : {}),
  } : null)
  camposFrente = aplicarLayout(camposFrente, mapaFrente)
  camposVerso = aplicarLayout(camposVerso, mapaVerso)
  const posicaoFoto = caixaDe(mapaFrente.foto)
  const posicaoQr = caixaDe(mapaVerso.qr)

  const corCobertura = tipo === "ciptea" ? "#074da2" : "#148c3c"
  const corLei = tipo === "ciptea" ? "#074da2" : "#0b6e2f"
  const coberturaLei = {
    nome: "lei",
    texto: "TENHO DIREITO AO ATENDIMENTO PRIORITÁRIO",
    subtexto: "Aqui entra a lei municipal aprovada que garante este direito",
    corTexto: corLei,
    fonte: "clamp(7px, 4.4cqw, 13px)",
    posicao: { left: "0", top: "87.4%", width: "100%", height: "12.6%", background: "#ffeb00" },
  }
  const coberturasFrenteGenerica = tipo === "ciptea"
    ? [
        {
          nome: "logo-prefeitura",
          texto: "Aqui vai a logo da prefeitura",
          subtexto: "e o nome da secretaria responsável",
          posicao: { left: "0", top: "72.8%", width: "100%", height: "14.6%", background: corCobertura },
        },
        coberturaLei,
      ]
    : [
        {
          nome: "logo-prefeitura",
          texto: "Aqui vai a logo da prefeitura",
          subtexto: "e o nome da secretaria responsável",
          fonte: "clamp(6px, 3.6cqw, 11px)",
          posicao: { left: "38.5%", top: "72.2%", width: "61.5%", height: "15.2%", background: corCobertura },
        },
        coberturaLei,
      ]
  const coberturasVersoGenerica = [
    {
      nome: "logo-prefeitura",
      texto: "Aqui vai a logo da prefeitura",
      fonte: "clamp(5px, 3cqw, 9px)",
      posicao: { left: "65.5%", top: "38.2%", width: "34.5%", height: "8.8%", background: corCobertura },
    },
    {
      nome: "secretaria",
      texto: "Aqui vai o nome da secretaria responsável",
      fonte: "clamp(6px, 3.8cqw, 11px)",
      posicao: { left: "0", top: "47.6%", width: "100%", height: "9%", background: corCobertura },
    },
    {
      nome: "assinatura",
      texto: "Aqui vai a assinatura do secretário(a)",
      subtexto: "Nome e cargo do secretário(a)",
      corTexto: "#243044",
      fonte: "clamp(6px, 3.8cqw, 11px)",
      posicao: {
        left: "4.5%",
        top: "57.2%",
        width: "64%",
        height: "16.6%",
        background: "#fff",
        borderRadius: "12px",
      },
    },
    coberturaLei,
  ]

  const coberturasFrente = arteFrente ? [] : coberturasFrenteGenerica
  const coberturasVerso = arteVerso ? [] : coberturasVersoGenerica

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
            posicaoFoto={posicaoFoto}
            coberturas={coberturasFrente}
          />
          <CardFace
            className="carteirinha-oficial-page"
            src={versoExibido}
            alt="Verso da carteirinha"
            qrValue={qrValue}
            mostrarMarcaDagua={marcaDagua}
            campos={camposVerso}
            posicaoQr={posicaoQr}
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
            posicaoFoto={posicaoFoto}
            coberturas={coberturasFrente}
              ariaHidden={ladoVisivel !== "frente"}
            />
            <CardFace
              className="carteirinha-preview-flip-side carteirinha-preview-flip-back"
              src={versoExibido}
              alt="Verso da carteirinha"
              mostrarQrPendente
              campos={camposVerso}
            posicaoQr={posicaoQr}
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
