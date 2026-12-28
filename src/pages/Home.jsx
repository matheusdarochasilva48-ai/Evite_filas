import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { Badge, Box, Button, Card, Dialog, Flex, HStack, Image, Portal, Stack, Text } from "@chakra-ui/react"
import bannerGirassol from "../assets/Banner girassol.png"
import bannerCiptea from "../assets/banner ciptea.png"

function Home() {
  const navigate = useNavigate()
  const [dialogCipteaAberto, setDialogCipteaAberto] = useState(false)

  return (
    <>
      <Flex padding={{ base: "4", md: "10" }} direction="column" gap="4">
        <Flex justifyContent="flex-end">
          <Button
            w={{ base: "full", sm: "auto" }}
            maxW="full"
            variant="solid"
            colorPalette="blue"
            size="lg"
            fontWeight="bold"
            boxShadow="sm"
            whiteSpace="normal"
            textAlign="center"
            onClick={() => navigate("/login")}
          >
            Quero acompanhar minha solicitação
          </Button>
        </Flex>
        <Flex
          w="100%"
          minH="100vh"
          justifyContent="center"
          alignItems="flex-start"
          gap="5"
          wrap="wrap"
          direction={{ base: "column", md: "row" }}
        >
          <Box flex="1 1 320px" w="full" minW="0" maxW="560px">
            <Card.Root width="full" minH="md">
              <Box
                h={{ base: "auto", md: "48" }}
                bg="gray.50"
                overflow="hidden"
                borderTopLeftRadius="sm"
                borderTopRightRadius="sm"
              >
                <Image
                  objectFit={{ base: "contain", md: "cover" }}
                  width="100%"
                  height={{ base: "auto", md: "100%" }}
                  src={bannerGirassol}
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
              <Card.Footer>
                <Button w="full" size="lg" colorPalette="green" fontWeight="bold" onClick={() => navigate("/FormGirassol")}>
                  Solicitar Carteirinha Girassol
                </Button>
              </Card.Footer>
            </Card.Root>
          </Box>

          <Box flex="1 1 320px" w="full" minW="0" maxW="560px">
            <Card.Root width="full" minH="md">
              <Box
                h={{ base: "auto", md: "48" }}
                bg="gray.50"
                overflow="hidden"
                borderTopLeftRadius="sm"
                borderTopRightRadius="sm"
              >
                <Image
                  objectFit={{ base: "contain", md: "cover" }}
                  width="100%"
                  height={{ base: "auto", md: "100%" }}
                  src={bannerCiptea}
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
                  <Badge>CID F84 e variações</Badge>
                  <Badge>CID 6A02 e variações</Badge>
                </HStack>
                <Box mt="3" p="3" bg="blue.50" borderRadius="md">
                  <Text fontSize="sm" fontWeight="semibold" color="blue.800">
                    A CIPTEA inclui somente o TEA: CID F84 e suas variações
                    (como F84.0, F84.1 e F84.5) ou CID 6A02 e suas variações,
                    da CID-11. Não é possível incluir outros CIDs nesta carteirinha. Para solicitar uma carteirinha
                    com mais de um CID, escolha a Carteirinha Girassol.
                  </Text>
                </Box>
              </Card.Body>
              <Card.Footer>
                <Button w="full" size="lg" colorPalette="blue" fontWeight="bold" aria-haspopup="dialog" onClick={() => setDialogCipteaAberto(true)}>
                  Solicitar CIPTEA
                </Button>
              </Card.Footer>
            </Card.Root>
          </Box>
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
                  <Text fontWeight="semibold">
                    A carteirinha CIPTEA contém somente o TEA: CID F84 e suas
                    variações (como F84.0, F84.1 e F84.5) ou CID 6A02 e suas
                    variações, da CID-11. Se precisar
                    de uma carteirinha com mais de um CID, solicite a Carteirinha
                    Girassol.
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