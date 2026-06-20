import {Link} from "react-router-dom"
import {Box,Stack, Avatar, Menu, Portal, Badge, Tabs, Card, HStack, Image, Flex} from "@chakra-ui/react"
import { LuFolder, LuSquareCheck, LuUser } from "react-icons/lu"
import {Fragment} from "react"




function Home() {

  return (
    <Fragment >

      
      
        <Stack bg="gray.100" flexDirection="row">
          <Tabs.Root flex="1" defaultValue="members" variant="plain">
          <Tabs.List bg="bg.muted" rounded="l2" p="1">
            <Tabs.Trigger value="members">
              <LuUser />
              Conta
            </Tabs.Trigger>
            <Tabs.Trigger value="projects">
              <LuFolder />
              Pedidos
            </Tabs.Trigger>
            <Tabs.Trigger value="tasks">
              <LuSquareCheck />
              Configurações
            </Tabs.Trigger>
            <Tabs.Indicator rounded="l2" />
          </Tabs.List>
              </Tabs.Root>
        
        
            <Menu.Root flex="1" positioning={{ placement: "right-end" }}>
              <Menu.Trigger rounded="full" focusRing="outside">
                <Avatar.Root size="sm">
                  <Avatar.Fallback name="Segun Adebayo" />
                  <Avatar.Image src="https://bit.ly/sage-adebayo" />
                </Avatar.Root>
              </Menu.Trigger>

              <Portal>
                <Menu.Positioner>
                  <Menu.Content>
                    <Menu.Item value="account">Minha conta</Menu.Item>
                    <Menu.Item value="settings">Meus pedidos</Menu.Item>
                    <Menu.Item value="logout">Sair</Menu.Item>
                  </Menu.Content>
                </Menu.Positioner>
              </Portal>
            </Menu.Root>
        
        </Stack>
        
          <Flex bg="gray.100" padding={10}>
            <Flex w="100vw" h="100vh" justifyContent="left" alignItems="left" gap="5">
            <Link to="/FormGirassol" flex={1} display="block">
              <Card.Root width="xl" height="md">
                    <Box overflow="hidden" borderTopLeftRadius="sm" borderTopRightRadius="sm">
                      <Image
                              objectFit="cover"
                              width="100%"
                              height="100%"
                              src="src/assets/Banner girassol.png"
                              alt="Girassol"
                      />
                    </Box>
                  <Card.Body >
        
                <Card.Title mb="5">Girassol</Card.Title>
                <Card.Description>
                  A Carteirinha Girassol identifica pessoas com deficiências ocultas ou invisíveis condições que não são visíveis a olho nu, mas que limitam atividades do dia a dia. Com ela, você tem direito a atendimento prioritário, filas diferenciadas e acesso a benefícios legais. Ideal para quem possui condições como ansiedade severa, fibromialgia, doenças crônicas, deficiências auditivas, visuais leves, entre outras.
                </Card.Description>
                <HStack mt="2">
                  <Badge>Deficiência Invisível</Badge>
                  <Badge></Badge>
                </HStack>
              </Card.Body>
        
            <Card.Footer>
            </Card.Footer>
                </Card.Root>
            </Link>
        
        
              <Link to="/FormCiptea" flex={1} display="block">
                <Card.Root width="xl" height="md">
                  <Box height="48" overflow="hidden" borderTopLeftRadius="sm" borderTopRightRadius="sm">
                    <Image
                          objectFit="cover"
                          width="100%"
                          height="100%"
                          src="src/assets/banner ciptea.png"
                          alt="Ciptea"
                    />
                  </Box>
                        <Card.Body>
                <Card.Title mb="4">Ciptea</Card.Title>
                <Card.Description>
                  A Carteirinha CIPTEA é destinada a pessoas com Transtorno do Espectro Autista (TEA). Garante identificação oficial, atendimento prioritário e acesso a direitos assegurados pela Lei do Autismo. Recomendada para quem possui diagnóstico formal de autismo em qualquer nível de suporte.
                </Card.Description>
                <HStack mt="2">
                  <Badge>TEA</Badge>
                  <Badge>CID F84.0</Badge>
                </HStack>
                        </Card.Body>
                        <Card.Footer>
                        </Card.Footer>
        
                </Card.Root>
              </Link>
          </Flex>
          </Flex>
      

        

      
        
    </Fragment>
  )
}



export default Home