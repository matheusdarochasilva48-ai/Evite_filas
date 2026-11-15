import {Link} from "react-router-dom"
import {Box,Stack, Badge, Card, HStack, Image, Flex} from "@chakra-ui/react"
import {Fragment} from "react"




function Home() {

  return (
    <Fragment >

      
    
        <Stack  flexDirection="row">
          
        </Stack>
        
          <Flex padding={10}>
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