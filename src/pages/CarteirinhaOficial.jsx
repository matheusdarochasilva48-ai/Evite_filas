import { useEffect, useRef, useState } from "react"
import { useNavigate, useParams, useSearchParams } from "react-router-dom"
import { Box, Button, Flex, Spinner, Stack, Text } from "@chakra-ui/react"
import cipteaFrente from "../assets/Ciptea frente.png"
import cipteaVerso from "../assets/Ciptea verso.png"
import girassolFrente from "../assets/Girassol frente.png"
import girassolVerso from "../assets/Girassol verso.png"
import CarteirinhaPreview from "../components/CarteirinhaPreview"
import { getSupabaseClient } from "../lib/supabase"

const imagensPorTipo = {
  ciptea: { frente: cipteaFrente, verso: cipteaVerso },
  girassol: { frente: girassolFrente, verso: girassolVerso },
}

async function mensagemDoErro(error) {
  const response = error?.context
  if (response && typeof response.clone === "function") {
    try {
      const body = await response.clone().json()
      if (typeof body.error === "string") return body.error
    } catch {
      // A função pode retornar uma resposta que não seja JSON.
    }
  }
  return error instanceof Error && error.message
    ? error.message
    : "Não foi possível carregar a carteirinha."
}

function CarteirinhaOficial() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const segundaViaId = searchParams.get("segundaVia") || ""
  const navigate = useNavigate()
  const [cartao, setCartao] = useState(null)
  const [ehEquipe, setEhEquipe] = useState(false)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState("")
  const [gerandoPdf, setGerandoPdf] = useState(false)
  const [erroPdf, setErroPdf] = useState("")
  const cartaoRef = useRef(null)

  // Baixa o PDF de verdade pelo navegador (frente e verso, 54 × 85,4 mm
  // cada página, mesmo tamanho da impressão), sem abrir a janela de
  // impressão. As bibliotecas são carregadas só ao clicar.
  const salvarPdf = async () => {
    if (!cartao || gerandoPdf) return
    setGerandoPdf(true)
    setErroPdf("")
    try {
      const faces = cartaoRef.current?.querySelectorAll(".carteirinha-oficial-page")
      if (!faces || faces.length !== 2) {
        throw new Error("faces-nao-encontradas")
      }
      const [{ toPng }, { jsPDF }] = await Promise.all([
        import("html-to-image"),
        import("jspdf"),
      ])
      const imagens = []
      for (const face of faces) {
        imagens.push(await toPng(face, { pixelRatio: 4, cacheBust: true }))
      }
      const pdf = new jsPDF({
        unit: "mm",
        format: [54, 85.4],
        orientation: "portrait",
      })
      imagens.forEach((imagem, indice) => {
        if (indice > 0) pdf.addPage([54, 85.4], "portrait")
        pdf.addImage(imagem, "PNG", 0, 0, 54, 85.4)
      })
      pdf.save(
        `carteirinha-${cartao.solicitacao.tipoCarteirinha}-${cartao.solicitacao.protocolo}.pdf`,
      )
    } catch {
      setErroPdf(
        "Não foi possível gerar o PDF agora. Tente de novo; se continuar, use o botão Imprimir e escolha “Salvar como PDF” na janela de impressão.",
      )
    } finally {
      setGerandoPdf(false)
    }
  }

  useEffect(() => {
    let ativo = true
    const carregar = async () => {
      try {
        const supabase = getSupabaseClient()
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
        if (sessionError) throw sessionError
        if (!sessionData.session) {
          navigate("/login", { replace: true })
          return
        }

        const { data: perfil } = await supabase
          .from("perfis")
          .select("papel")
          .eq("user_id", sessionData.session.user.id)
          .maybeSingle()
        if (ativo) setEhEquipe(perfil?.papel === "equipe")

        const { data, error: cardError } = await supabase.functions.invoke(
          "get-applicant-card",
          { body: { id, segundaViaId: segundaViaId || undefined } },
        )
        if (cardError) {
          throw new Error(await mensagemDoErro(cardError))
        }
        if (
          !data?.solicitacao ||
          typeof data.fotoUrl !== "string" ||
          typeof data.qrUrl !== "string"
        ) {
          throw new Error("O serviço não retornou os dados da carteirinha.")
        }
        if (ativo) setCartao(data)
      } catch (error) {
        if (ativo) setErro(
          error instanceof Error ? error.message : "Não foi possível carregar a carteirinha.",
        )
      } finally {
        if (ativo) setCarregando(false)
      }
    }
    carregar()
    return () => {
      ativo = false
    }
  }, [id, navigate, segundaViaId])

  const imagens = cartao
    ? imagensPorTipo[cartao.solicitacao.tipoCarteirinha]
    : null

  return (
    <Flex minH="100vh" bg="gray.50" justifyContent="center" p={{ base: 4, md: 8 }}>
      <Stack w="full" maxW="3xl" gap="5">
        <Flex justifyContent="space-between" alignItems="center" gap="3" wrap="wrap">
          <Stack gap="1">
            <Text textStyle="2xl" fontWeight="bold">
              {cartao?.segundaVia ? "Carteirinha finalizada (2ª via)" : "Carteirinha finalizada (1ª via)"}
            </Text>
            {cartao && (
              <Text color="gray.600">
                Protocolo: {cartao.solicitacao.protocolo}
                {cartao.segundaVia?.criadoEm && (
                  <> · 2ª via solicitada em {new Intl.DateTimeFormat("pt-BR").format(new Date(cartao.segundaVia.criadoEm))}</>
                )}
              </Text>
            )}
          </Stack>
          <Flex gap="2" wrap="wrap">
            <Button variant="outline" onClick={() => navigate(-1)}>Voltar</Button>
            {cartao && ehEquipe && (
              <>
                <Button colorPalette="blue" onClick={() => window.print()}>
                  Imprimir
                </Button>
                <Button
                  variant="outline"
                  colorPalette="blue"
                  onClick={salvarPdf}
                  loading={gerandoPdf}
                  loadingText="Gerando PDF..."
                >
                  Salvar como PDF
                </Button>
              </>
            )}
          </Flex>
        </Flex>

        {carregando && (
          <Flex alignItems="center" gap="3">
            <Spinner size="sm" />
            <Text>Carregando carteirinha...</Text>
          </Flex>
        )}
        {erro && <Text color="red.600" role="alert">{erro}</Text>}
        {cartao && imagens && (
          <>
            {ehEquipe ? (
              <Text color="gray.600" fontSize="sm">
                Para imprimir no tamanho certo, use escala 100% (sem “ajustar à
                página”), margens “Nenhuma” e ative “Gráficos de fundo”. Frente e
                verso saem em páginas verticais de 54 × 85,4 mm. O botão
                “Salvar como PDF” baixa o arquivo direto pelo navegador, já
                nomeado com o tipo e o protocolo.
              </Text>
            ) : (
              <Text color="gray.600" fontSize="sm">
                Esta é a visualização da sua carteirinha, com marca d’água. A
                carteirinha oficial, sem marca d’água, é impressa pela equipe da
                SEMDIH e a retirada acontece no polo escolhido.
              </Text>
            )}
            <Box p="3" borderWidth="1px" borderColor="orange.300" bg="orange.50" borderRadius="md">
              <Text fontSize="sm">
                <strong>Atenção:</strong> o QR code da carteirinha abre o laudo
                médico sem senha, para conferência rápida. Qualquer pessoa que
                tiver acesso ao cartão ou ao QR poderá visualizar o documento —
                não compartilhe foto da carteirinha nem o link desta página.
              </Text>
            </Box>
            {erroPdf && <Text color="red.600" role="alert">{erroPdf}</Text>}
            <Box ref={cartaoRef}>
            <CarteirinhaPreview
              tipo={cartao.solicitacao.tipoCarteirinha}
              frenteSrc={imagens.frente}
              versoSrc={imagens.verso}
              dados={cartao.solicitacao.dados}
              fotoSrc={cartao.fotoUrl}
              ajusteFoto={cartao.solicitacao.dados.ajusteFoto}
              modoOficial
              marcaDagua={!ehEquipe}
              previaSegura={!ehEquipe}
              qrValue={cartao.qrUrl}
            />
            </Box>
          </>
        )}
        {cartao && !imagens && (
          <Text color="red.600" role="alert">
            O modelo desta carteirinha não está disponível.
          </Text>
        )}
      </Stack>
    </Flex>
  )
}

export default CarteirinhaOficial
