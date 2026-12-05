import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { Button, Card, Flex, Field, Input, Stack, Text } from "@chakra-ui/react"
import { IMaskInput } from "react-imask"
import { PasswordInput } from "@/components/ui/password-input"
import { getSupabaseClient } from "../lib/supabase"
import { normalizarTelefoneBrasil } from "../lib/telefone"

function Login() {
  const navigate = useNavigate()
  const [tipoAcesso, setTipoAcesso] = useState("solicitante")
  const [visible, setVisible] = useState(false)
  const [telefone, setTelefone] = useState("")
  const [email, setEmail] = useState("")
  const [senha, setSenha] = useState("")
  const [erro, setErro] = useState("")
  const [entrando, setEntrando] = useState(false)

  const entrar = async (event) => {
    event.preventDefault()
    setErro("")
    const phone = normalizarTelefoneBrasil(telefone)
    const emailNormalizado = email.trim().toLowerCase()
    const credenciais = tipoAcesso === "equipe"
      ? { email: emailNormalizado, password: senha }
      : { phone, password: senha }
    if (tipoAcesso === "equipe" ? !emailNormalizado : !phone) {
      setErro(tipoAcesso === "equipe"
        ? "Informe o e-mail cadastrado."
        : "Informe o WhatsApp cadastrado completo com DDD.")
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

      const equipeSelecionada = tipoAcesso === "equipe"
      if ((perfil.papel === "equipe") !== equipeSelecionada) {
        const { error: erroSaida } = await supabase.auth.signOut()
        if (erroSaida) throw erroSaida
        throw new Error(equipeSelecionada
          ? "Esta conta não tem acesso da equipe. Entre como solicitante."
          : "Esta conta é da equipe. Selecione a opção de acesso da equipe.")
      }

      navigate(perfil.papel === "equipe" ? "/equipe/convites" : "/portal", {
        replace: true,
      })
    } catch (error) {
      setErro(
        error instanceof Error && error.message
          ? error.message
          : "Não foi possível entrar. Confira os dados e a senha.",
      )
    } finally {
      setEntrando(false)
    }
  }

  const selecionarTipoAcesso = (tipo) => {
    setTipoAcesso(tipo)
    setErro("")
    setSenha("")
    setVisible(false)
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
            Selecione o tipo de acesso. Solicitantes usam o WhatsApp informado no pedido; a equipe usa o e-mail cadastrado.
          </Card.Description>
        </Card.Header>
        <form onSubmit={entrar} autoComplete="off">
          <Card.Body>
            <Stack gap="4" w="full">
              <Field.Root>
                <Field.Label>Entrar como</Field.Label>
                <Flex gap="2" role="group" aria-label="Tipo de acesso">
                  <Button
                    type="button"
                    variant={tipoAcesso === "solicitante" ? "solid" : "outline"}
                    colorPalette={tipoAcesso === "solicitante" ? "blue" : "gray"}
                    aria-pressed={tipoAcesso === "solicitante"}
                    onClick={() => selecionarTipoAcesso("solicitante")}
                  >
                    Solicitante
                  </Button>
                  <Button
                    type="button"
                    variant={tipoAcesso === "equipe" ? "solid" : "outline"}
                    colorPalette={tipoAcesso === "equipe" ? "blue" : "gray"}
                    aria-pressed={tipoAcesso === "equipe"}
                    onClick={() => selecionarTipoAcesso("equipe")}
                  >
                    Equipe
                  </Button>
                </Flex>
              </Field.Root>
              <Field.Root>
                <Field.Label>
                  {tipoAcesso === "equipe" ? "E-mail cadastrado" : "WhatsApp cadastrado"}
                </Field.Label>
                {tipoAcesso === "equipe"
                  ? (
                    <Input
                      type="email"
                      autoComplete="off"
                      placeholder="email@exemplo.com"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      required
                    />
                  )
                  : (
                    <IMaskInput
                      className="mascarados"
                      mask="+55 (00) 00000 - 0000"
                      type="tel"
                      autoComplete="off"
                      placeholder="+55 (00) 00000 - 0000"
                      value={telefone}
                      onAccept={(valor) => setTelefone(valor)}
                      required
                    />
                  )}
              </Field.Root>
              <Field.Root>
                <Field.Label>Senha</Field.Label>
                <PasswordInput
                  autoComplete="off"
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
            {tipoAcesso === "solicitante" && (
              <Button asChild variant="outline">
                <Link to="/ativar">Ativar convite</Link>
              </Button>
            )}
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
