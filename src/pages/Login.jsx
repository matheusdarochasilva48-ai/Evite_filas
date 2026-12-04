import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { Button, Card, Flex, Field, Input, Stack, Text } from "@chakra-ui/react"
import { PasswordInput } from "@/components/ui/password-input"
import { getSupabaseClient } from "../lib/supabase"
import { normalizarTelefoneBrasil } from "../lib/telefone"

function Login() {
  const navigate = useNavigate()
  const [visible, setVisible] = useState(false)
  const [telefone, setTelefone] = useState("")
  const [senha, setSenha] = useState("")
  const [erro, setErro] = useState("")
  const [entrando, setEntrando] = useState(false)

  const entrar = async (event) => {
    event.preventDefault()
    setErro("")
    const identificador = telefone.trim()
    const credenciais = identificador.includes("@")
      ? { email: identificador.toLowerCase(), password: senha }
      : { phone: normalizarTelefoneBrasil(identificador), password: senha }
    if (!credenciais.email && !credenciais.phone) {
      setErro("Informe um WhatsApp completo com DDD ou o e-mail cadastrado.")
      return
    }

    setEntrando(true)
    try {
      const supabase = getSupabaseClient()
      const { data, error } = await supabase.auth.signInWithPassword(credenciais)
      if (error) throw error

      const { data: perfil, error: erroPerfil } = await supabase
        .from("perfis")
        .select("papel")
        .eq("user_id", data.user.id)
        .single()

      if (erroPerfil || !perfil) {
        await supabase.auth.signOut()
        throw new Error("Esta conta ainda não tem acesso ao portal. Fale com a equipe.")
      }

      navigate(perfil.papel === "equipe" ? "/equipe/convites" : "/portal", {
        replace: true,
      })
    } catch (error) {
      setErro(
        error instanceof Error && error.message
          ? error.message
          : "Não foi possível entrar. Confira o WhatsApp/e-mail e a senha.",
      )
    } finally {
      setEntrando(false)
    }
  }

  return (
    <Flex
      w="100vw"
      minH="100vh"
      justifyContent="center"
      alignItems="center"
      bg="gray.100"
      p="4"
    >
      <Card.Root size="lg" maxW="md" w="full">
        <Card.Header>
          <Card.Title>Acessar o portal</Card.Title>
          <Card.Description>
            Solicitantes entram com o WhatsApp informado no pedido. A equipe entra com o e-mail cadastrado. Ambos usam senha.
          </Card.Description>
        </Card.Header>
        <form onSubmit={entrar}>
          <Card.Body>
            <Stack gap="4" w="full">
              <Field.Root>
                <Field.Label>WhatsApp ou e-mail</Field.Label>
                <Input
                  type="text"
                  autoComplete="username"
                  placeholder="WhatsApp ou email@exemplo.com"
                  value={telefone}
                  onChange={(event) => setTelefone(event.target.value)}
                />
              </Field.Root>
              <Field.Root>
                <Field.Label>Senha</Field.Label>
                <PasswordInput
                  autoComplete="current-password"
                  value={senha}
                  onChange={(event) => setSenha(event.target.value)}
                  visible={visible}
                  onVisibleChange={setVisible}
                />
              </Field.Root>
              <Text color="gray.600" fontSize="sm">
                Para recuperar uma senha esquecida, procure a equipe da Secretaria.
              </Text>
              {erro && <Text color="red.600" role="alert">{erro}</Text>}
            </Stack>
          </Card.Body>
          <Card.Footer justifyContent="space-between" flexWrap="wrap">
            <Button asChild variant="outline">
              <Link to="/ativar">Ativar convite</Link>
            </Button>
            <Button type="submit" colorPalette="blue" loading={entrando}>
              Entrar
            </Button>
          </Card.Footer>
        </form>
      </Card.Root>
    </Flex>
  )
}

export default Login
