import { useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { Button, Card, Flex, Field, Input, Stack, Text } from "@chakra-ui/react"
import { IMaskInput } from "react-imask"
import { PasswordInput } from "@/components/ui/password-input"
import { getSupabaseClient } from "../lib/supabase"
import { formatarTelefoneBrasil, normalizarTelefoneBrasil } from "../lib/telefone"

async function mensagemDoErro(erro, fallback) {
  const resposta = erro?.context
  if (resposta && typeof resposta.clone === "function") {
    try {
      const corpo = await resposta.clone().json()
      if (typeof corpo.error === "string") return corpo.error
    } catch {
      // Usa a mensagem da resposta do cliente quando o corpo não for JSON.
    }
  }
  return erro instanceof Error && erro.message ? erro.message : fallback
}

function AtivarConta() {
  const navigate = useNavigate()
  const [dadosDoConvite] = useState(() => {
    const parametros = new URLSearchParams(window.location.hash.slice(1))
    const telefoneConvite = normalizarTelefoneBrasil(parametros.get("telefone") || "")
    return {
      protocolo: parametros.get("protocolo") || "",
      codigo: parametros.get("codigo") || "",
      telefone: telefoneConvite ? formatarTelefoneBrasil(telefoneConvite) : "",
    }
  })
  const [protocolo, setProtocolo] = useState(dadosDoConvite.protocolo)
  const [codigo, setCodigo] = useState(dadosDoConvite.codigo)
  const [telefone, setTelefone] = useState(dadosDoConvite.telefone)
  const [senha, setSenha] = useState("")
  const [confirmacaoSenha, setConfirmacaoSenha] = useState("")
  const [senhaVisivel, setSenhaVisivel] = useState(false)
  const [erro, setErro] = useState("")
  const [ativando, setAtivando] = useState(false)

  useEffect(() => {
    if (window.location.hash) {
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.search}`,
      )
    }
  }, [])

  const ativar = async (event) => {
    event.preventDefault()
    setErro("")
    const phone = normalizarTelefoneBrasil(telefone)
    if (!phone) {
      setErro("Informe o WhatsApp cadastrado completo com DDD.")
      return
    }
    if (!/^\d{16}$/.test(codigo)) {
      setErro("O código de ativação deve ter 16 números.")
      return
    }
    if (!senha || senha.length > 128) {
      setErro("Informe uma senha com até 128 caracteres.")
      return
    }
    if (senha !== confirmacaoSenha) {
      setErro("As senhas não coincidem.")
      return
    }

    setAtivando(true)
    try {
      const supabase = getSupabaseClient()
      const ativacao = {
        protocolo: protocolo.trim(),
        codigo,
        telefone: phone,
        senha,
      }

      const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
      if (sessionError) throw sessionError
      let user = sessionData.session?.user || null

      let resultado = await supabase.functions.invoke("activate-applicant", {
        body: ativacao,
      })

      if (resultado.error) {
        throw new Error(
          await mensagemDoErro(resultado.error, "Não foi possível ativar o convite."),
        )
      }

      if (resultado.data?.requiresLogin) {
        if (typeof resultado.data.loginEmail !== "string") {
          throw new Error("Não foi possível localizar a conta vinculada a este CPF.")
        }
        const { data: loginData, error: loginError } = await supabase.auth
          .signInWithPassword({ email: resultado.data.loginEmail, password: senha })
        if (loginError) {
          throw new Error(
            "Já existe uma conta para este CPF. Use a senha cadastrada anteriormente ou procure a equipe se não lembrar dela.",
          )
        }
        user = loginData.user
        resultado = await supabase.functions.invoke("activate-applicant", {
          body: ativacao,
        })
      }

      if (resultado.error) {
        throw new Error(
          await mensagemDoErro(resultado.error, "Não foi possível ativar o convite."),
        )
      }

      if (!user) {
        if (typeof resultado.data?.loginEmail !== "string") {
          throw new Error("A ativação foi concluída, mas não foi possível iniciar a sessão.")
        }
        const { data: loginData, error: loginError } = await supabase.auth
          .signInWithPassword({
            email: resultado.data.loginEmail,
            password: senha,
          })
        if (loginError) {
          throw new Error(
            "Convite ativado, mas não foi possível entrar automaticamente. Volte ao login e use o CPF do titular e a senha escolhida.",
          )
        }
        user = loginData.user
      }

      navigate("/portal", { replace: true })
    } catch (error) {
      setErro(
        error instanceof Error && error.message
          ? error.message
          : "Não foi possível ativar o convite. Confira os dados e tente novamente.",
      )
    } finally {
      setAtivando(false)
    }
  }

  return (
    <Flex
      w="full"
      minW="0"
      minH="100vh"
      justifyContent="center"
      alignItems="center"
      bg="gray.100"
      p="4"
    >
      <Card.Root size="lg" maxW="md" w="full">
        <Card.Header>
          <Card.Title>Ativar acesso ao portal</Card.Title>
          <Card.Description>
            Use o protocolo e o código recebidos da equipe para validar o convite. O WhatsApp cadastrado serve somente para essa validação; o acesso ao portal é feito pelo CPF do titular.
          </Card.Description>
        </Card.Header>
        <form onSubmit={ativar}>
          <Card.Body>
            <Stack gap="4">
              <Field.Root>
                <Field.Label>Protocolo</Field.Label>
                <Input
                  autoComplete="off"
                  value={protocolo}
                  onChange={(event) => setProtocolo(event.target.value)}
                  required
                />
              </Field.Root>
              <Field.Root>
                <Field.Label>Código de ativação</Field.Label>
                <Input
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={16}
                  value={codigo}
                  onChange={(event) => setCodigo(event.target.value.replace(/\D/g, ""))}
                  required
                />
              </Field.Root>
              <Field.Root>
                <Field.Label>WhatsApp do convite (para validação)</Field.Label>
                <IMaskInput
                  className="mascarados"
                  mask="+55 (00) 00000 - 0000"
                  type="tel"
                  autoComplete="tel"
                  placeholder="+55 (00) 00000 - 0000"
                  value={telefone}
                  onAccept={(valor) => setTelefone(valor)}
                  required
                />
              </Field.Root>
              <Field.Root>
                <Field.Label>Senha do portal</Field.Label>
                <PasswordInput
                  autoComplete="new-password"
                  maxLength={128}
                  value={senha}
                  onChange={(event) => setSenha(event.target.value)}
                  visible={senhaVisivel}
                  onVisibleChange={setSenhaVisivel}
                  required
                />
              </Field.Root>
              <Field.Root>
                <Field.Label>Confirme a senha</Field.Label>
                <PasswordInput
                  autoComplete="new-password"
                  maxLength={128}
                  value={confirmacaoSenha}
                  onChange={(event) => setConfirmacaoSenha(event.target.value)}
                  required
                />
              </Field.Root>
              <Text color="gray.600" fontSize="sm">
                Use sua senha atual se já tiver conta; caso contrário, você escolhe a senha. Para maior segurança, recomendamos uma senha longa (12 caracteres ou mais), exclusiva e que não use em outros serviços. A equipe não terá acesso a ela.
              </Text>
              {erro && <Text color="red.600" role="alert">{erro}</Text>}
            </Stack>
          </Card.Body>
          <Card.Footer justifyContent="space-between" flexWrap="wrap">
            <Button asChild variant="outline">
              <Link to="/login">Voltar ao login</Link>
            </Button>
            <Button type="submit" colorPalette="blue" loading={ativando}>
              Ativar conta
            </Button>
          </Card.Footer>
        </form>
      </Card.Root>
    </Flex>
  )
}

export default AtivarConta
