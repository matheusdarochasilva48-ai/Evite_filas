import { useCallback, useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Badge, Button, Card, Flex, Stack, Text } from "@chakra-ui/react"
import { getSupabaseClient } from "../lib/supabase"

const rotulosStatus = {
  enviando_anexos: "Recebendo documentos",
  recebida: "Recebida",
  em_analise: "Em análise",
  aprovada: "Aprovada",
  recusada: "Precisa de ajuste ou foi recusada",
  emitida: "Emitida",
}

const rotulosSegundaVia = {
  pendente: "Aguardando análise",
  em_analise: "Em análise",
  aprovada: "Aprovada",
  recusada: "Recusada",
  emitida: "Emitida",
}

function dataFormatada(valor) {
  const data = new Date(valor)
  if (Number.isNaN(data.getTime())) return "Data indisponível"
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(data)
}

function PortalSolicitante() {
  const navigate = useNavigate()
  const [supabase, setSupabase] = useState(null)
  const [userId, setUserId] = useState("")
  const [solicitacoes, setSolicitacoes] = useState([])
  const [segundasVias, setSegundasVias] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [atualizando, setAtualizando] = useState("")
  const [erro, setErro] = useState("")
  const [aviso, setAviso] = useState("")

  const atualizarDados = useCallback(async (cliente) => {
    const [pedidos, vias] = await Promise.all([
      cliente
        .from("solicitacoes")
        .select("id, protocolo, tipo_carteirinha, status, criado_em")
        .order("criado_em", { ascending: false }),
      cliente
        .from("solicitacoes_segundavia")
        .select("id, solicitacao_id, status, criado_em")
        .order("criado_em", { ascending: false }),
    ])
    if (pedidos.error) throw pedidos.error
    if (vias.error) throw vias.error
    setSolicitacoes(pedidos.data || [])
    setSegundasVias(vias.data || [])
  }, [])

  useEffect(() => {
    let ativo = true
    let canal
    let cliente

    const iniciar = async () => {
      try {
        cliente = getSupabaseClient()
        const { data: sessionData, error: sessionError } = await cliente.auth.getSession()
        if (sessionError) throw sessionError
        const user = sessionData.session?.user
        if (!user) {
          navigate("/login", { replace: true })
          return
        }

        const { data: perfil, error: profileError } = await cliente
          .from("perfis")
          .select("papel")
          .eq("user_id", user.id)
          .single()
        if (profileError) throw profileError
        if (perfil.papel !== "solicitante") {
          navigate("/equipe/convites", { replace: true })
          return
        }

        await atualizarDados(cliente)
        if (!ativo) return
        setSupabase(cliente)
        setUserId(user.id)
        canal = cliente
          .channel(`portal-solicitante-${user.id}`)
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "solicitacoes",
              filter: `solicitante_user_id=eq.${user.id}`,
            },
            () => atualizarDados(cliente).catch((error) => {
              if (ativo) setErro(error.message || "Falha ao atualizar os pedidos.")
            }),
          )
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "solicitacoes_segundavia",
              filter: `solicitante_user_id=eq.${user.id}`,
            },
            () => atualizarDados(cliente).catch((error) => {
              if (ativo) setErro(error.message || "Falha ao atualizar as segundas vias.")
            }),
          )
          .subscribe((status) => {
            if (status === "CHANNEL_ERROR" && ativo) {
              setErro("Não foi possível conectar às atualizações em tempo real.")
            }
          })
      } catch (error) {
        if (ativo) {
          setErro(
            error instanceof Error && error.message
              ? error.message
              : "Não foi possível carregar o portal.",
          )
        }
      } finally {
        if (ativo) setCarregando(false)
      }
    }

    iniciar()
    return () => {
      ativo = false
      if (canal && cliente) cliente.removeChannel(canal)
    }
  }, [atualizarDados, navigate])

  const sair = async () => {
    if (supabase) {
      try {
        const { error: signOutError } = await supabase.auth.signOut()
        if (signOutError) throw signOutError
      } catch (error) {
        setErro(error.message || "Não foi possível encerrar a sessão.")
        return
      }
    }
    navigate("/login", { replace: true })
  }

  const pedirSegundaVia = async (solicitacaoId) => {
    if (!supabase || !userId) return
    setErro("")
    setAviso("")
    setAtualizando(solicitacaoId)
    try {
      const { error: insertError } = await supabase
        .from("solicitacoes_segundavia")
        .insert({
          solicitacao_id: solicitacaoId,
          solicitante_user_id: userId,
          status: "pendente",
        })
      if (insertError) throw insertError
      setAviso("Pedido de segunda via enviado para análise da equipe.")
      try {
        await atualizarDados(supabase)
      } catch (error) {
        setErro(error.message || "O pedido foi enviado, mas a tela não atualizou.")
      }
    } catch (error) {
      setErro(error.message || "Não foi possível solicitar a segunda via.")
    } finally {
      setAtualizando("")
    }
  }

  return (
    <Flex minH="100vh" bg="gray.50" justifyContent="center" p={{ base: 4, md: 8 }}>
      <Stack w="full" maxW="4xl" gap="5">
        <Flex justifyContent="space-between" alignItems="center" gap="3" wrap="wrap">
          <Stack gap="0">
            <Text textStyle="2xl" fontWeight="bold">Meus pedidos</Text>
            <Text color="gray.600">
              Acompanhe a análise e solicite uma segunda via após a emissão.
            </Text>
          </Stack>
          <Button variant="outline" onClick={sair}>Sair</Button>
        </Flex>

        {erro && <Text color="red.600" role="alert">{erro}</Text>}
        {aviso && <Text color="green.700" role="status">{aviso}</Text>}
        {carregando && <Text>Carregando seus pedidos...</Text>}

        {!carregando && solicitacoes.length === 0 && (
          <Card.Root>
            <Card.Body>
              <Text>
                Ainda não há pedidos vinculados a esta conta. Se você acabou de ativar o acesso, atualize a página ou fale com a equipe.
              </Text>
            </Card.Body>
          </Card.Root>
        )}

        {solicitacoes.map((solicitacao) => {
          const viasDoPedido = segundasVias.filter(
            (via) => via.solicitacao_id === solicitacao.id,
          )
          const viaEmAndamento = viasDoPedido.some(
            (via) => ["pendente", "em_analise", "aprovada"].includes(via.status),
          )
          const podeSolicitar = solicitacao.status === "emitida" && !viaEmAndamento

          return (
            <Card.Root key={solicitacao.id}>
              <Card.Header>
                <Flex justifyContent="space-between" alignItems="flex-start" gap="3" wrap="wrap">
                  <Stack gap="1">
                    <Card.Title>
                      {solicitacao.tipo_carteirinha === "ciptea" ? "CIPTEA" : "Girassol"}
                    </Card.Title>
                    <Text color="gray.600">Protocolo: {solicitacao.protocolo}</Text>
                  </Stack>
                  <Badge colorPalette={solicitacao.status === "recusada" ? "red" : "blue"}>
                    {rotulosStatus[solicitacao.status] || solicitacao.status}
                  </Badge>
                </Flex>
              </Card.Header>
              <Card.Body>
                <Stack gap="3">
                  <Text>Enviado em {dataFormatada(solicitacao.criado_em)}</Text>
                  {viasDoPedido.map((via) => (
                    <Text key={via.id} color="gray.700">
                      Segunda via: {rotulosSegundaVia[via.status] || via.status}
                      {" · "}{dataFormatada(via.criado_em)}
                    </Text>
                  ))}
                  {podeSolicitar && (
                    <Button
                      alignSelf="flex-start"
                      colorPalette="blue"
                      onClick={() => pedirSegundaVia(solicitacao.id)}
                      loading={atualizando === solicitacao.id}
                    >
                      Solicitar segunda via
                    </Button>
                  )}
                  {solicitacao.status === "emitida" && viaEmAndamento && (
                    <Text color="gray.600">
                      Você já tem um pedido de segunda via em andamento.
                    </Text>
                  )}
                </Stack>
              </Card.Body>
            </Card.Root>
          )
        })}
      </Stack>
    </Flex>
  )
}

export default PortalSolicitante
