import { useState } from "react"
import { Link } from "react-router-dom"
import { Box, Button, Dialog, HStack, Portal, Stack, Text } from "@chakra-ui/react"
import { ImHome } from "react-icons/im"
import { HiDotsCircleHorizontal } from "react-icons/hi"
import { RiCustomerService2Fill, RiServiceLine } from "react-icons/ri"
import { POLOS_RETIRADA } from "../lib/polosRetirada"

// Mesma barra do topo dos formulários (Início / Sobre / Serviços /
// Contatos), para telas como login e ativação não ficarem sem saída.
function BarraTopo() {
  const [secaoAberta, setSecaoAberta] = useState("")

  return (
    <>
      <Dialog.Root
        open={Boolean(secaoAberta)}
        onOpenChange={(details) => {
          if (!details.open) setSecaoAberta("")
        }}
      >
        <Portal>
          <Dialog.Backdrop />
          <Dialog.Positioner>
            <Dialog.Content mx="4" maxW="lg">
              <Dialog.Header>
                <Dialog.Title>
                  {secaoAberta === "sobre" && "Sobre as carteirinhas"}
                  {secaoAberta === "servicos" && "Serviços"}
                  {secaoAberta === "contatos" && "Contatos e polos de retirada"}
                </Dialog.Title>
              </Dialog.Header>
              <Dialog.Body>
                {secaoAberta === "sobre" && (
                  <Stack gap="3">
                    <Text>
                      A <strong>CIPTEA</strong> identifica pessoas com Transtorno
                      do Espectro Autista (TEA), com CID F84 ou 6A02 (e suas variações), e a{" "}
                      <strong>Carteirinha Girassol</strong> identifica pessoas
                      com deficiências ocultas ou invisíveis.
                    </Text>
                    <Text>
                      A solicitação é feita neste site: você preenche os dados,
                      confere a prévia da carteirinha, anexa o laudo médico e a
                      foto 3x4 e escolhe o polo de retirada. A equipe da SEMDIH
                      analisa os documentos antes da emissão.
                    </Text>
                    <Text>
                      Depois da aprovação, a retirada é feita no polo escolhido
                      na solicitação. Para acompanhar o andamento, entre com o
                      CPF do titular em “Acompanhar minha solicitação”.
                    </Text>
                  </Stack>
                )}
                {secaoAberta === "servicos" && (
                  <Stack gap="3">
                    <Button asChild colorPalette="blue" variant="outline">
                      <Link to="/FormCiptea">Solicitar CIPTEA</Link>
                    </Button>
                    <Button asChild colorPalette="green" variant="outline">
                      <Link to="/FormGirassol">Solicitar Carteirinha Girassol</Link>
                    </Button>
                    <Button asChild variant="outline">
                      <Link to="/login">Acompanhar minha solicitação</Link>
                    </Button>
                  </Stack>
                )}
                {secaoAberta === "contatos" && (
                  <Stack gap="3">
                    <Text fontWeight="semibold">WhatsApp da secretaria</Text>
                    <Button asChild colorPalette="green" variant="outline">
                      <a href="https://wa.me/5521966698637" target="_blank" rel="noreferrer">
                        (21) 96669-8637
                      </a>
                    </Button>
                    <Text fontWeight="semibold">Redes sociais</Text>
                    <Button asChild colorPalette="pink" variant="outline">
                      <a href="https://www.instagram.com/semdih_japeri" target="_blank" rel="noreferrer">
                        Instagram @semdih_japeri
                      </a>
                    </Button>
                    <Button asChild colorPalette="blue" variant="outline">
                      <a href="https://www.facebook.com/share/1CLLCzCHen/" target="_blank" rel="noreferrer">
                        Facebook da SEMDIH
                      </a>
                    </Button>
                    <Text fontWeight="semibold">Polos de retirada</Text>
                    {POLOS_RETIRADA.map((polo) => (
                      <Text key={polo.value} fontSize="sm">{polo.label}</Text>
                    ))}
                  </Stack>
                )}
              </Dialog.Body>
              <Dialog.Footer>
                <Button colorPalette="blue" onClick={() => setSecaoAberta("")}>
                  Fechar
                </Button>
              </Dialog.Footer>
            </Dialog.Content>
          </Dialog.Positioner>
        </Portal>
      </Dialog.Root>

      <Box bg="gray.800" px={{ base: "2", md: "4" }} py={{ base: "2", md: "4" }} mb="1">
        <HStack w="full" minW="0" wrap="nowrap" justify="space-between" gap={{ base: "1", md: "2" }}>
          <Button asChild flex="1" minW="0" size="sm" px={{ base: "1", md: "4" }} fontSize={{ base: "xs", md: "sm" }} whiteSpace="nowrap" colorPalette="blue" variant="solid">
            <Link to="/"><ImHome />Início</Link>
          </Button>
          <Button flex="1" minW="0" size="sm" px={{ base: "1", md: "4" }} fontSize={{ base: "xs", md: "sm" }} whiteSpace="nowrap" colorPalette="blue" variant="solid" onClick={() => setSecaoAberta("sobre")}><HiDotsCircleHorizontal />Sobre</Button>
          <Button flex="1" minW="0" size="sm" px={{ base: "1", md: "4" }} fontSize={{ base: "xs", md: "sm" }} whiteSpace="nowrap" colorPalette="blue" variant="solid" onClick={() => setSecaoAberta("servicos")}><RiServiceLine /> Serviços</Button>
          <Button flex="1" minW="0" size="sm" px={{ base: "1", md: "4" }} fontSize={{ base: "xs", md: "sm" }} whiteSpace="nowrap" colorPalette="blue" variant="solid" onClick={() => setSecaoAberta("contatos")}><RiCustomerService2Fill /> Contatos</Button>
        </HStack>
      </Box>
    </>
  )
}

export default BarraTopo
