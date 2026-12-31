import { useRef, useState } from "react"
import { Box, Button, Card, Flex, Image, Stack, Text } from "@chakra-ui/react"
import {
  FACES_ARTE,
  enviarArte,
  removerArte,
  removerTodasArtes,
  useArtesCarteirinha,
  validarArquivoArte,
} from "../lib/arteCarteirinha"
import EditorLayoutCarteirinha from "./EditorLayoutCarteirinha"

// Seção da equipe: a prefeitura anexa a arte que ela já tem (frente e
// verso de CIPTEA e Girassol). A arte anexada vale na prévia, no
// acompanhamento, na impressão e no PDF, com os campos dinâmicos por
// cima nas mesmas posições. Sem arte, vale a genérica com placeholders.
function ArteCarteirinhaEquipe({ usuarioId }) {
  const artes = useArtesCarteirinha()
  const [aberta, setAberta] = useState(false)
  const [ocupada, setOcupada] = useState("")
  const [erro, setErro] = useState("")
  const [aviso, setAviso] = useState("")
  const entradas = useRef({})

  const algumaArte = FACES_ARTE.some((face) => artes[face.chave])

  const aoEscolher = async (face, arquivo) => {
    if (!arquivo) return
    setErro("")
    setAviso("")
    const problema = validarArquivoArte(arquivo)
    if (problema) {
      setErro(problema)
      return
    }
    setOcupada(face.chave)
    try {
      await enviarArte(face.chave, arquivo, usuarioId)
      setAviso(`Arte de ${face.rotulo} anexada. Ela já vale na prévia, na impressão e no PDF.`)
    } catch (error) {
      setErro(error.message || "Não foi possível anexar a arte.")
    } finally {
      setOcupada("")
    }
  }

  const aoRemover = async (face) => {
    setErro("")
    setAviso("")
    setOcupada(face.chave)
    try {
      await removerArte(face.chave)
      setAviso(`Arte de ${face.rotulo} removida. Voltou a arte genérica nessa face.`)
    } catch (error) {
      setErro(error.message || "Não foi possível remover a arte.")
    } finally {
      setOcupada("")
    }
  }

  const aoVoltarGenerica = async () => {
    setErro("")
    setAviso("")
    setOcupada("todas")
    try {
      await removerTodasArtes()
      setAviso("Voltou a arte genérica padrão em todas as faces.")
    } catch (error) {
      setErro(error.message || "Não foi possível voltar à arte genérica.")
    } finally {
      setOcupada("")
    }
  }

  return (
    <Card.Root borderWidth="1px">
      <Card.Header>
        <Flex alignItems="center" justifyContent="space-between" gap="2" flexWrap="wrap">
          <Card.Title>Arte da carteirinha da prefeitura</Card.Title>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setAberta((valor) => !valor)}
            aria-expanded={aberta}
          >
            {aberta ? "Fechar ▴" : "Abrir ▾"}
          </Button>
        </Flex>
        <Card.Description>
          {algumaArte
            ? "Há arte da prefeitura anexada e valendo nas carteirinhas."
            : "Nenhuma arte anexada: vale a arte genérica de demonstração."}
        </Card.Description>
      </Card.Header>
      {aberta && (
        <Card.Body>
          <Stack gap="4">
            <Text>
              A prefeitura já tem uma arte própria? Escolha aqui a sua arte:
              coloque a arte que vocês têm na prefeitura, frente e verso de
              cada carteirinha. Ela passa a valer na prévia do formulário,
              no acompanhamento, aqui na equipe, na impressão e no PDF —
              nome, foto, QR e os outros dados continuam por cima, nas
              mesmas posições. Sem arte anexada, aparece a arte genérica
              indicando onde vai logo, secretaria, assinatura e lei.
            </Text>
            <Text color="gray.600" fontSize="sm">
              Envie imagem JPG, PNG, WEBP, GIF ou AVIF de até 10 MB, de
              preferência no formato vertical da carteirinha (54 × 85,4 mm).
              A arte fica guardada no sistema e vale em qualquer aparelho.
            </Text>
            {erro && <Text color="red.600" role="alert">{erro}</Text>}
            {aviso && <Text color="green.700" role="status">{aviso}</Text>}
            <Flex gap="4" flexWrap="wrap">
              {FACES_ARTE.map((face) => {
                const arte = artes[face.chave]
                return (
                  <Box key={face.chave} w="150px" maxW="45%">
                    <Text fontWeight="semibold" fontSize="sm" mb="1">{face.rotulo}</Text>
                    {arte ? (
                      <Image
                        src={arte.url}
                        alt={`Arte anexada: ${face.rotulo}`}
                        w="full"
                        aspectRatio="54 / 85.4"
                        objectFit="cover"
                        borderWidth="1px"
                        borderRadius="md"
                      />
                    ) : (
                      <Flex
                        w="full"
                        aspectRatio="54 / 85.4"
                        alignItems="center"
                        justifyContent="center"
                        textAlign="center"
                        borderWidth="1px"
                        borderStyle="dashed"
                        borderRadius="md"
                        padding="2"
                      >
                        <Text fontSize="sm" color="gray.600">
                          Arte genérica padrão
                        </Text>
                      </Flex>
                    )}
                    <input
                      ref={(elemento) => { entradas.current[face.chave] = elemento }}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                      style={{ display: "none" }}
                      aria-label={`Escolher arte de ${face.rotulo}`}
                      onChange={(event) => {
                        aoEscolher(face, event.target.files?.[0])
                        event.target.value = ""
                      }}
                    />
                    <Stack gap="1" mt="2">
                      <Button
                        size="sm"
                        colorPalette="blue"
                        loading={ocupada === face.chave}
                        disabled={Boolean(ocupada)}
                        onClick={() => entradas.current[face.chave]?.click()}
                      >
                        {arte ? "Trocar arte" : "Escolher arte"}
                      </Button>
                      {arte && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={Boolean(ocupada)}
                          onClick={() => aoRemover(face)}
                        >
                          Remover
                        </Button>
                      )}
                    </Stack>
                  </Box>
                )
              })}
            </Flex>
            <EditorLayoutCarteirinha usuarioId={usuarioId} />
            {algumaArte && (
              <Button
                variant="outline"
                alignSelf="flex-start"
                loading={ocupada === "todas"}
                disabled={Boolean(ocupada)}
                onClick={aoVoltarGenerica}
              >
                Voltar à arte genérica padrão
              </Button>
            )}
          </Stack>
        </Card.Body>
      )}
    </Card.Root>
  )
}

export default ArteCarteirinhaEquipe
