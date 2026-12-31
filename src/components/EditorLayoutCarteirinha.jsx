import { useMemo, useRef, useState } from "react"
import { Box, Button, Flex, Image, Stack, Text } from "@chakra-ui/react"
import { useArtesCarteirinha } from "../lib/arteCarteirinha"
import {
  EDITOR_LAYOUT_HABILITADO,
  camposDaFace,
  layoutPadrao,
  restaurarLayoutPadrao,
  salvarLayout,
  useLayoutsCarteirinha,
} from "../lib/layoutCarteirinha"
import cipteaFrente from "../assets/Ciptea frente.png"
import cipteaVerso from "../assets/Ciptea verso.png"
import girassolFrente from "../assets/Girassol frente.png"
import girassolVerso from "../assets/Girassol verso.png"

// Editor visual de posições (Fase 1 multi-prefeitura, 31/12/2026):
// arrastar e redimensionar os campos dinâmicos sobre a arte, por tipo e
// face, com prévia de dados fictícios. Salva no Supabase e vale na
// prévia, no acompanhamento, na equipe, na impressão e no PDF.
// A permissão de uso é chave separada (EDITOR_LAYOUT_HABILITADO): na
// versão multi-prefeitura ela vira opção por prefeitura, porque o
// Matheus deixou em aberto se a equipe de cada prefeitura mexe sozinha
// ou se ele monta o layout no fechamento.

const ARTES_PADRAO = {
  "ciptea-frente": cipteaFrente,
  "ciptea-verso": cipteaVerso,
  "girassol-frente": girassolFrente,
  "girassol-verso": girassolVerso,
}

const VALORES_FICTICIOS = {
  foto: "Foto 3x4",
  usuario: "MARIA CLARA DE OLIVEIRA SANTOS",
  cid: "F84.0",
  condicao: "Transtorno do espectro autista",
  sangue: "O+",
  cpf: "123.456.789-00",
  nascimento: "Queimados - RJ • 01/01/2015",
  validade: "Validade: 01/01/2030",
  responsavel: "Ana Paula de Oliveira Santos",
  endereco: "Rua das Flores Compridas, 1234, Casa 2, Bairro Centro, Queimados - RJ, 26300-000",
  qr: "QR do laudo",
  telefone: "(21) 99999-0000",
}

const FACES = [
  { chave: "ciptea-frente", rotulo: "CIPTEA frente" },
  { chave: "ciptea-verso", rotulo: "CIPTEA verso" },
  { chave: "girassol-frente", rotulo: "Girassol frente" },
  { chave: "girassol-verso", rotulo: "Girassol verso" },
]

function limitar(valor, minimo, maximo) {
  return Math.min(maximo, Math.max(minimo, valor))
}

function EditorLayoutCarteirinha({ usuarioId }) {
  const artes = useArtesCarteirinha()
  const layouts = useLayoutsCarteirinha()
  const [chave, setChave] = useState("ciptea-frente")
  // null = ainda não editou nesta face: vale o layout salvo (quando
  // carregar) ou o padrão.
  const [camposEditados, setCamposEditados] = useState(null)
  const campos = camposEditados ?? camposDaFace(layouts, chave)
  const [selecionado, setSelecionado] = useState("")
  const [historico, setHistorico] = useState([])
  const [alterado, setAlterado] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState("")
  const [aviso, setAviso] = useState("")
  const telaRef = useRef(null)
  const arrastoRef = useRef(null)

  const temLayoutSalvo = Boolean(layouts[chave])
  const arteAtual = artes[chave]?.url || ARTES_PADRAO[chave]
  const campoAtual = useMemo(
    () => campos.find((item) => item.id === selecionado) || null,
    [campos, selecionado],
  )

  const trocarFace = (novaChave) => {
    setChave(novaChave)
    setCamposEditados(null)
    setSelecionado("")
    setHistorico([])
    setAlterado(false)
    setErro("")
    setAviso("")
  }

  if (!EDITOR_LAYOUT_HABILITADO) return null

  const registrarHistorico = (anteriores) => {
    setHistorico((lista) => [...lista.slice(-30), anteriores.map((item) => ({ ...item }))])
  }

  const atualizarCampo = (id, mudanca, guardarHistorico = false) => {
    if (guardarHistorico) registrarHistorico(campos)
    setCamposEditados(campos.map((item) => (item.id === id ? { ...item, ...mudanca } : item)))
    setAlterado(true)
    setAviso("")
  }

  const iniciarArrasto = (event, item, modo) => {
    event.preventDefault()
    event.stopPropagation()
    setSelecionado(item.id)
    registrarHistorico(campos)
    arrastoRef.current = {
      id: item.id,
      modo,
      inicioX: event.clientX,
      inicioY: event.clientY,
      original: { ...item },
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const moverArrasto = (event) => {
    const arrasto = arrastoRef.current
    const tela = telaRef.current
    if (!arrasto || !tela) return
    const retangulo = tela.getBoundingClientRect()
    const deltaX = ((event.clientX - arrasto.inicioX) / retangulo.width) * 100
    const deltaY = ((event.clientY - arrasto.inicioY) / retangulo.height) * 100
    const original = arrasto.original
    if (arrasto.modo === "mover") {
      atualizarCampo(arrasto.id, {
        left: limitar(original.left + deltaX, 0, 100 - Math.min(original.width, 100)),
        top: limitar(original.top + deltaY, 0, 97),
      })
    } else {
      const largura = limitar(original.width + deltaX, 6, 100 - original.left)
      const mudanca = { width: largura }
      if (original.height != null) {
        mudanca.height = limitar(original.height + deltaY, 4, 100 - original.top)
      }
      atualizarCampo(arrasto.id, mudanca)
    }
  }

  const encerrarArrasto = () => {
    arrastoRef.current = null
  }

  const desfazer = () => {
    setHistorico((lista) => {
      if (!lista.length) return lista
      setCamposEditados(lista[lista.length - 1])
      return lista.slice(0, -1)
    })
    setAlterado(true)
  }

  const aoSalvar = async () => {
    setErro("")
    setAviso("")
    setOcupado(true)
    try {
      await salvarLayout(chave, campos, usuarioId)
      setAlterado(false)
      setAviso("Layout salvo. Já vale na prévia, no acompanhamento, na impressão e no PDF.")
    } catch (error) {
      setErro(error.message || "Não foi possível salvar o layout.")
    } finally {
      setOcupado(false)
    }
  }

  const aoRestaurarPadrao = async () => {
    setErro("")
    setAviso("")
    registrarHistorico(campos)
    setCamposEditados(layoutPadrao(chave))
    setOcupado(true)
    try {
      await restaurarLayoutPadrao(chave)
      setAlterado(false)
      setAviso("Voltou às posições padrão nessa face.")
    } catch (error) {
      setErro(error.message || "Não foi possível restaurar o padrão.")
      setAlterado(true)
    } finally {
      setOcupado(false)
    }
  }

  const qrPequeno = campos.some((item) => item.id === "qr" && item.visivel && item.width < 18)

  return (
    <Stack gap="3" borderTopWidth="1px" paddingTop="4">
      <Text fontWeight="semibold">Posição dos campos na carteirinha</Text>
      <Text color="gray.600" fontSize="sm">
        Arraste cada campo para onde ele deve ficar sobre a arte e puxe o
        cantinho para mudar o tamanho. Os dados mostrados são fictícios,
        só para conferir o espaço. Depois de salvar, vale na prévia do
        formulário, no acompanhamento, aqui na equipe, na impressão e no
        PDF. {temLayoutSalvo
          ? "Esta face tem layout salvo."
          : "Esta face está nas posições padrão."}
      </Text>
      <Flex gap="2" flexWrap="wrap" role="group" aria-label="Escolher face para editar">
        {FACES.map((face) => (
          <Button
            key={face.chave}
            size="sm"
            variant={chave === face.chave ? "solid" : "outline"}
            colorPalette="blue"
            onClick={() => trocarFace(face.chave)}
            aria-pressed={chave === face.chave}
          >
            {face.rotulo}
          </Button>
        ))}
      </Flex>
      {erro && <Text color="red.600" role="alert">{erro}</Text>}
      {aviso && <Text color="green.700" role="status">{aviso}</Text>}
      {alterado && !aviso && (
        <Text color="orange.700" fontSize="sm">Há alterações não salvas nesta face.</Text>
      )}
      {qrPequeno && (
        <Text color="orange.700" fontSize="sm">
          Atenção: o QR ficou pequeno e pode não ser lido pela câmera. Aumente um pouco.
        </Text>
      )}

      <Flex gap="1" flexWrap="wrap" role="group" aria-label="Selecionar campo">
        {campos.map((item) => (
          <Button
            key={item.id}
            size="xs"
            variant={selecionado === item.id ? "solid" : "outline"}
            colorPalette="blue"
            aria-pressed={selecionado === item.id}
            onClick={() => setSelecionado(item.id)}
          >
            {item.rotulo}{item.visivel ? "" : " (oculto)"}
          </Button>
        ))}
      </Flex>

      <Box
        ref={telaRef}
        position="relative"
        width="270px"
        maxWidth="100%"
        aspectRatio="54 / 85.4"
        marginInline="auto"
        borderWidth="1px"
        borderRadius="md"
        overflow="hidden"
        style={{ containerType: "inline-size", touchAction: "none", userSelect: "none" }}
        aria-label="Editor de posições da carteirinha"
      >
        <Image
          src={arteAtual}
          alt=""
          draggable={false}
          position="absolute"
          inset="0"
          width="100%"
          height="100%"
          objectFit="cover"
          pointerEvents="none"
        />
        {campos.map((item) => {
          const ativo = selecionado === item.id
          return (
            <Box
              key={item.id}
              role="button"
              tabIndex={0}
              aria-label={`Campo ${item.rotulo}. Arraste para mover.`}
              onPointerDown={(event) => iniciarArrasto(event, item, "mover")}
              onPointerMove={moverArrasto}
              onPointerUp={encerrarArrasto}
              onPointerCancel={encerrarArrasto}
              onFocus={() => setSelecionado(item.id)}
              position="absolute"
              style={{
                left: `${item.left}%`,
                top: `${item.top}%`,
                width: `${item.width}%`,
                height: item.height != null ? `${item.height}%` : undefined,
                minHeight: item.height == null ? "1.4em" : undefined,
                display: item.visivel ? "flex" : "none",
                alignItems: item.tipo === "texto" ? "flex-start" : "center",
                justifyContent:
                  item.alinhamento === "center"
                    ? "center"
                    : item.alinhamento === "right"
                      ? "flex-end"
                      : "flex-start",
                textAlign: item.alinhamento,
                color: item.cor || "#243044",
                fontFamily: '"Neulis", Arial, sans-serif',
                fontWeight: 700,
                fontSize: `${(item.fonte * item.escalaFonte).toFixed(2)}cqw`,
                lineHeight: 1.1,
                overflow: "hidden",
                overflowWrap: "anywhere",
                background: ativo ? "rgba(49, 130, 206, 0.18)" : "rgba(255,255,255,0.35)",
                outline: ativo ? "2px solid #3182ce" : "1px dashed rgba(36,48,68,0.55)",
                outlineOffset: "-1px",
                cursor: "grab",
                touchAction: "none",
                zIndex: ativo ? 3 : 2,
                padding: "1px 2px",
                boxSizing: "border-box",
              }}
            >
              <span style={{ pointerEvents: "none" }}>
                {VALORES_FICTICIOS[item.id] || item.rotulo}
              </span>
              <Box
                aria-hidden="true"
                onPointerDown={(event) => iniciarArrasto(event, item, "redimensionar")}
                onPointerMove={moverArrasto}
                onPointerUp={encerrarArrasto}
                onPointerCancel={encerrarArrasto}
                position="absolute"
                right="0"
                bottom="0"
                width="18px"
                height="18px"
                style={{
                  background: "#3182ce",
                  borderTopLeftRadius: "8px",
                  cursor: "nwse-resize",
                  touchAction: "none",
                }}
              />
            </Box>
          )
        })}
      </Box>

      {campoAtual ? (
        <Stack gap="2" borderWidth="1px" borderRadius="md" padding="3">
          <Text fontWeight="semibold" fontSize="sm">Campo selecionado: {campoAtual.rotulo}</Text>
          {campoAtual.tipo === "texto" && (
            <Flex gap="3" flexWrap="wrap" alignItems="center">
              <label style={{ fontSize: "0.875rem" }}>
                Tamanho da letra: {Math.round(campoAtual.escalaFonte * 100)}%
                <input
                  type="range"
                  min="0.6"
                  max="1.8"
                  step="0.05"
                  value={campoAtual.escalaFonte}
                  aria-label="Tamanho da letra do campo selecionado"
                  onChange={(event) =>
                    atualizarCampo(campoAtual.id, { escalaFonte: Number(event.target.value) }, true)}
                  style={{ display: "block", width: "160px" }}
                />
              </label>
              <Flex gap="1" role="group" aria-label="Alinhamento do texto">
                {[
                  ["left", "Esquerda"],
                  ["center", "Centro"],
                  ["right", "Direita"],
                ].map(([valor, rotulo]) => (
                  <Button
                    key={valor}
                    size="xs"
                    variant={campoAtual.alinhamento === valor ? "solid" : "outline"}
                    colorPalette="blue"
                    aria-pressed={campoAtual.alinhamento === valor}
                    onClick={() => atualizarCampo(campoAtual.id, { alinhamento: valor }, true)}
                  >
                    {rotulo}
                  </Button>
                ))}
              </Flex>
              <label style={{ fontSize: "0.875rem" }}>
                Cor da letra{" "}
                <input
                  type="color"
                  value={campoAtual.cor || "#243044"}
                  aria-label="Cor da letra do campo selecionado"
                  onChange={(event) =>
                    atualizarCampo(campoAtual.id, { cor: event.target.value }, true)}
                />
              </label>
            </Flex>
          )}
          <label style={{ fontSize: "0.875rem" }}>
            <input
              type="checkbox"
              checked={campoAtual.visivel}
              onChange={(event) =>
                atualizarCampo(campoAtual.id, { visivel: event.target.checked }, true)}
            />{" "}
            Mostrar este campo na carteirinha
          </label>
        </Stack>
      ) : (
        <Text color="gray.600" fontSize="sm">
          Toque em um campo da carteirinha para ajustar letra, cor e alinhamento.
        </Text>
      )}

      <Flex gap="2" flexWrap="wrap">
        <Button colorPalette="blue" loading={ocupado} disabled={!alterado} onClick={aoSalvar}>
          Salvar layout
        </Button>
        <Button variant="outline" disabled={!historico.length || ocupado} onClick={desfazer}>
          Desfazer
        </Button>
        <Button variant="outline" loading={ocupado} onClick={aoRestaurarPadrao}>
          Restaurar padrão
        </Button>
      </Flex>
    </Stack>
  )
}

export default EditorLayoutCarteirinha
