import { useNavigate} from "react-router-dom"
import { Button, Card, Field, Input, Stack, Text} from "@chakra-ui/react"
import { PasswordInput } from "@/components/ui/password-input"
import { useState } from "react"



function Login() {
  const navigate = useNavigate()
  const [visible, setVisible] = useState(false)

  return (



    <Card.Root maxW="sm">
    <Card.Header>

      <Button onClick={() => navigate("/Estudos")}
      variant="solid">Estudos
      </Button>

      <Card.Title>Login</Card.Title>
      <Card.Description>
        Olá, informe seus dados abaixo e faça seu login.
      </Card.Description>
    </Card.Header>
    <Card.Body>
      <Stack gap="4" w="full">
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

  )
}

export default Login