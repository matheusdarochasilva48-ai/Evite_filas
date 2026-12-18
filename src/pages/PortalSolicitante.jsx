import { useCallback, useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { Button, Card, Flex, Stack, Text, Timeline } from "@chakra-ui/react"
import { LuCheck, LuCircle, LuClock } from "react-icons/lu"
import { getSupabaseClient } from "../lib/supabase"
import { POLOS_RETIRADA } from "../lib/polosRetirada"

const rotulosStatus = {
  enviando_anexos: "Recebendo documentos",
  recebida: "Solicitação recebida",
  em_analise: "Em análise",
  aprovada: "Laudo aprovado",
  recusada: "Recusada ou precisa de ajustes",
  emitida: "Carteirinha emitida",
  disponivel_para_retirada: "Disponível para retirada",
  entregue: "Carteirinha entregue",
}

const etapasProcesso = [
  {
    status: "recebida",
    titulo: "Solicitação recebida",
    descricao: "Recebemos seus dados e documentos.",
  },
  {
    status: "em_analise",
    titulo: "Análise do laudo e dos documentos",
    descricao: "A equipe está conferindo as informações e o laudo médico.",
  },
  {
    status: "aprovada",
    titulo: "Laudo aprovado",
    descricao: "Depois da aprovação do laudo e dos dados, a carteirinha entra para emissão pela equipe.",
  },
  {
    status: "emitida",
    titulo: "Carteirinha emitida",
    descricao: "A equipe já imprimiu a carteirinha.",
  },
  {
    status: "disponivel_para_retirada",
    titulo: "Disponível para retirada",
    descricao: "A carteirinha pode ser retirada no polo escolhido na solicitação.",
  },
  {
    status: "entregue",
    titulo: "Carteirinha entregue",
    descricao: "A carteirinha já foi retirada. Guarde bem e apresente quando for solicitado.",
  },
]

const indiceEtapaPorStatus = {
  enviando_anexos: 0,
  recebida: 0,
  em_analise: 1,
  aprovada: 2,
  recusada: 1,
  emitida: 3,
  disponivel_para_retirada: 4,
  entregue: 5,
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
        .select("id, protocolo, tipo_carteirinha, status, criado_em, dados")
        .order("criado_em", { ascending: false }),
      cliente
        .from("solicitacoes_segundavia")
        .select("id, solicitacao_id, status, criado_em")
        .order("criado_em", { ascending: false }),
    ])
    if (pedidos.error) throw pedidos.error
    if (vias.error) throw vias.error
    // Data de entrega: coluna nova; se o banco ainda não foi atualizado,
    // o portal segue sem a data em vez de quebrar.
    let datasEntrega = new Map()
    const entregas = await cliente
      .from("solicitacoes")
      .select("id, entregue_em")
      .eq("status", "entregue")
    if (!entregas.error) {
      datasEntrega = new Map(
        (entregas.data || []).map((linha) => [linha.id, linha.entregue_em]),
      )
    }
    setSolicitacoes(
      (pedidos.data || []).map((pedido) => ({
        ...pedido,
        entregue_em: datasEntrega.get(pedido.id) || null,
      })),
    )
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
          const podeSolicitar = ["emitida", "disponivel_para_retirada", "entregue"].includes(
            solicitacao.status,
          ) && !viaEmAndamento
          const cartaoDisponivel = ["aprovada", "emitida", "disponivel_para_retirada", "entregue"].includes(
            solicitacao.status,
          ) && (
            solicitacao.tipo_carteirinha !== "girassol" ||
            (
              solicitacao.dados?.cidsAprovados &&
              solicitacao.dados?.condicaoAprovada
            )
          )
          const etapaAtual = indiceEtapaPorStatus[solicitacao.status] ?? 0
          const polo = POLOS_RETIRADA.find(
            (opcao) => opcao.value === solicitacao.dados?.poloRetirada,
          )

          return (
            <Card.Root key={solicitacao.id}>
              <Card.Header>
                <Stack gap="1">
                  <Card.Title>
                    {solicitacao.tipo_carteirinha === "ciptea" ? "CIPTEA" : "Girassol"}
                  </Card.Title>
                  <Text color="gray.600">Protocolo: {solicitacao.protocolo}</Text>
                </Stack>
              </Card.Header>
              <Card.Body>
                <Stack gap="3">
                  <Text>Enviado em {dataFormatada(solicitacao.criado_em)}</Text>
                  <Flex
                    alignItems="center"
                    gap="2"
                    p="3"
                    borderRadius="md"
                    bg={solicitacao.status === "recusada" ? "red.50" : "blue.50"}
                    color={solicitacao.status === "recusada" ? "red.800" : "blue.900"}
                  >
                    {solicitacao.status === "recusada"
                      ? <LuClock aria-hidden="true" />
                      : <LuCheck aria-hidden="true" />}
                    <Text fontWeight="bold">
                      Etapa atual: {rotulosStatus[solicitacao.status] || solicitacao.status}
                    </Text>
                  </Flex>
                  <Timeline.Root size="md">
                    {etapasProcesso.map((etapa, indice) => {
                      const atual = indice === etapaAtual
                      const concluida = indice < etapaAtual ||
                        (solicitacao.status === "entregue" && atual)
                      const recusadaAtual = solicitacao.status === "recusada" && atual
                      const descricao = recusadaAtual
                        ? "A equipe identificou uma pendência. Consulte as orientações recebidas ou entre em contato com a equipe."
                        : etapa.descricao

                      return (
                        <Timeline.Item key={etapa.status}>
                          <Timeline.Connector>
                            <Timeline.Separator />
                            <Timeline.Indicator
                              colorPalette={recusadaAtual ? "red" : concluida ? "green" : atual ? "blue" : "gray"}
                            >
                              {concluida
                                ? <LuCheck />
                                : atual
                                  ? <LuClock />
                                  : <LuCircle />}
                            </Timeline.Indicator>
                          </Timeline.Connector>
                          <Timeline.Content>
                            <Timeline.Title fontWeight={atual ? "bold" : "medium"}>
                              {etapa.titulo}
                              {concluida && atual
                                ? " — concluída"
                                : atual
                                  ? " — etapa atual"
                                  : concluida
                                    ? " — concluída"
                                    : " — próxima"}
                            </Timeline.Title>
                            <Timeline.Description>
                              {descricao}
                              {etapa.status === "entregue" && atual && solicitacao.entregue_em && (
                                <Text as="span" display="block" mt="1" fontWeight="semibold">
                                  Entregue em {dataFormatada(solicitacao.entregue_em)}.
                                </Text>
                              )}
                              {etapa.status === "disponivel_para_retirada" && atual && (
                                <Text as="span" display="block" mt="1" fontWeight="semibold">
                                  Polo: {polo?.label || "Não informado; entre em contato com a equipe."}
                                </Text>
                              )}
                            </Timeline.Description>
                          </Timeline.Content>
                        </Timeline.Item>
                      )
                    })}
                  </Timeline.Root>
                  {viasDoPedido.map((via) => (
                    <Text key={via.id} color="gray.700">
                      Segunda via: {rotulosSegundaVia[via.status] || via.status}
                      {" · "}{dataFormatada(via.criado_em)}
                    </Text>
                  ))}
                  {cartaoDisponivel && (
                    <Button asChild alignSelf="flex-start" colorPalette="blue">
                      <Link to={`/carteirinha/${solicitacao.id}`}>
                        Ver minha carteirinha
                      </Link>
                    </Button>
                  )}
                  {["aprovada", "emitida", "disponivel_para_retirada", "entregue"].includes(solicitacao.status) &&
                    !cartaoDisponivel && (
                      <Text color="gray.600">
                        A equipe está concluindo os CID(s) e a condição que serão impressos na carteirinha.
                      </Text>
                    )}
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
                  {["emitida", "disponivel_para_retirada", "entregue"].includes(solicitacao.status) && viaEmAndamento && (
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
