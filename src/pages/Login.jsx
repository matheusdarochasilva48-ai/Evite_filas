import { useNavigate} from "react-router-dom"
import { Button, Card,Flex, Field, Input, Stack,} from "@chakra-ui/react"
import { PasswordInput } from "@/components/ui/password-input"
import { useState } from "react"



function Login() {
  const navigate = useNavigate()
  const [visible, setVisible] = useState(false)

  return (



    <Flex w="100vw" h="100vh" justifyContent="center" alignItems="center" bg="gray.100">
      <Card.Root size="lg">
      <Card.Header>

        {/*<Button 
        onClick={() => navigate("/Estudos")}
        variant="solid">Estudos
        </Button>*/}

        <Card.Title>Login</Card.Title>
        <Card.Description>
          Olá, informe seus dados abaixo e faça seu login.
        </Card.Description>
      </Card.Header>
      <Card.Body>
        <Stack gap="1" w="full">
          <Field.Root>
            <Field.Label>Login</Field.Label>
            <Input />
          </Field.Root>
          <Field.Root>
            <Field.Label>Senha</Field.Label>
            <PasswordInput defaultValue=""
          visible={visible}
          onVisibleChange={setVisible}/>
          </Field.Root>
        </Stack>
      </Card.Body>
      <Card.Footer justifyContent="flex-end">
        <Button variant="outline">Cadastre - se</Button>
        <Button onClick={() => navigate("/home")}
        variant="solid">Entrar</Button>
      </Card.Footer>
        </Card.Root>
    </Flex>

  )
}

export default Login