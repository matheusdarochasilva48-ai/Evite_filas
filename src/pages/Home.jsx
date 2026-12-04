import {Link} from "react-router-dom"
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { Badge, Box, Button, Card, Dialog, Flex, HStack, Image, Portal, Stack, Text } from "@chakra-ui/react"

function Home() {
  const navigate = useNavigate()
  const [dialogCipteaAberto, setDialogCipteaAberto] = useState(false)

  return (
    <>
      <Flex padding={10}>
        <Flex w="100%" minH="100vh" justifyContent="center" alignItems="flex-start" gap="5" wrap="wrap">
          <Link to="/FormGirassol" style={{ flex: "1 1 320px", maxWidth: "560px", textDecoration: "none" }}>
            <Card.Root width="full" minH="md">
              <Box h="48" overflow="hidden" borderTopLeftRadius="sm" borderTopRightRadius="sm">
                <Image
                  objectFit="cover"
                  width="100%"
                  height="100%"
                  src="src/assets/Banner girassol.png"
                  alt="Girassol"
                />
              </Box>
              <Card.Body>
                <Card.Title mb="5">Girassol</Card.Title>
                <Card.Description>
                  A Carteirinha Girassol identifica pessoas com deficiências ocultas ou invisíveis condições que não são visíveis a olho nu, mas que limitam atividades do dia a dia. Com ela, você tem direito a atendimento prioritário, filas diferenciadas e acesso a benefícios legais. Ideal para quem possui condições como ansiedade severa, fibromialgia, doenças crônicas, deficiências auditivas, visuais leves, entre outras.
                </Card.Description>
                <HStack mt="2">
                  <Badge>Deficiência Invisível</Badge>
                </HStack>
              </Card.Body>
            </Card.Root>
          </Link>

          <Link
            to="/FormCiptea"
            style={{ flex: "1 1 320px", maxWidth: "560px", textDecoration: "none" }}
            aria-haspopup="dialog"
            onClick={(event) => {
              event.preventDefault()
              setDialogCipteaAberto(true)
            }}
          >
            <Card.Root width="full" minH="md">
              <Box h="48" overflow="hidden" borderTopLeftRadius="sm" borderTopRightRadius="sm">
                <Image
                  objectFit="cover"
                  width="100%"
                  height="100%"
                  src="src/assets/banner ciptea.png"
                  alt="CIPTEA"
                />
              </Box>
              <Card.Body>
                <Card.Title mb="4">CIPTEA</Card.Title>
                <Card.Description>
                  A Carteirinha CIPTEA é destinada a pessoas com Transtorno do Espectro Autista (TEA). Garante identificação oficial, atendimento prioritário e acesso a direitos assegurados pela Lei do Autismo.
                </Card.Description>
                <HStack mt="2">
                  <Badge>TEA</Badge>
                  <Badge>CID F84</Badge>
                </HStack>
              </Card.Body>
            </Card.Root>
          </Link>
        </Flex>
      </Flex>

      <Dialog.Root
        open={dialogCipteaAberto}
        onOpenChange={(details) => setDialogCipteaAberto(details.open)}
      >
        <Portal>
          <Dialog.Backdrop />
          <Dialog.Positioner>
            <Dialog.Content>
              <Dialog.Header>
                <Dialog.Title>Antes de solicitar a CIPTEA</Dialog.Title>
              </Dialog.Header>
              <Dialog.Body>
                <Stack gap="3">
                  <Text>
                    A CIPTEA é destinada a pessoas com diagnóstico de Transtorno do Espectro Autista (TEA).
                    Para solicitar, é necessário apresentar laudo médico que informe o diagnóstico.
                  </Text>
                  <Text>
                    A documentação será analisada pela equipe responsável. Se você possui esse laudo,
                    confirme para continuar com a solicitação.
                  </Text>
                </Stack>
              </Dialog.Body>
              <Dialog.Footer>
                <Button variant="outline" onClick={() => setDialogCipteaAberto(false)}>
                  Voltar
                </Button>
                <Button
                  colorPalette="blue"
                  onClick={() => {
                    setDialogCipteaAberto(false)
                    navigate("/FormCiptea")
                  }}
                >
                  Tenho laudo de TEA — continuar
                </Button>
              </Dialog.Footer>
              <Dialog.CloseTrigger asChild>
                <Button variant="ghost" size="sm" aria-label="Fechar aviso">
                  Fechar
                </Button>
              </Dialog.CloseTrigger>
            </Dialog.Content>
          </Dialog.Positioner>
        </Portal>
      </Dialog.Root>
    </>
  )
}



export default Home