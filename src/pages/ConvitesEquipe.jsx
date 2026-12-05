import { useEffect, useState } from "react"
import { Box, Button, Card, Dialog, Field, Flex, IconButton, Image, Input, Portal, Stack, Text } from "@chakra-ui/react"
import { Link } from "react-router-dom"
import { LuCopy } from "react-icons/lu"
import { getSupabaseClient } from "../lib/supabase"
import { formatarTelefoneBrasil } from "../lib/telefone"
import { POLOS_RETIRADA } from "../lib/polosRetirada"

const rotulosStatus = {
  pendente: "Pendente",
  recebida: "Recebida",
  em_analise: "Em análise",
  aprovada: "Aprovada",
  recusada: "Recusada",
  emitida: "Emitida",
  disponivel_para_retirada: "Disponível para retirada",
}

const filtrosStatus = [
  { value: "todas", label: "Todas" },
  { value: "recebida", label: "Recebidas" },
  { value: "em_analise", label: "Em análise" },
  { value: "aprovada", label: "Aprovadas" },
  { value: "recusada", label: "Recusadas" },
  { value: "emitida", label: "Emitidas" },
  { value: "disponivel_para_retirada", label: "Disponíveis para retirada" },
]

async function erroDaFuncao(erro, fallback) {
  const resposta = erro?.context
  if (resposta && typeof resposta.clone === "function") {
    try {
      const corpo = await resposta.clone().json()
      if (typeof corpo.error === "string") return corpo.error
    } catch {
      // Usa a mensagem padrão se a resposta não tiver JSON.
    }
  }
  return erro instanceof Error && erro.message ? erro.message : fallback
}

function ConvitesEquipe() {
  const [supabase, setSupabase] = useState(null)
  const [solicitacoes, setSolicitacoes] = useState([])
  const [segundasVias, setSegundasVias] = useState([])
  const [convite, setConvite] = useState(null)
  const [anexosAbertos, setAnexosAbertos] = useState(null)
  const [solicitacaoAprovacao, setSolicitacaoAprovacao] = useState(null)
  const [cidsAprovados, setCidsAprovados] = useState("")
  const [condicaoAprovada, setCondicaoAprovada] = useState("")
  const [carregando, setCarregando] = useState(true)
  const [criando, setCriando] = useState("")
  const [carregandoAnexos, setCarregandoAnexos] = useState("")
  const [atualizando, setAtualizando] = useState("")
  const [excluindo, setExcluindo] = useState("")
  const [filtroStatus, setFiltroStatus] = useState("todas")
  const [erro, setErro] = useState("")
  const [aviso, setAviso] = useState("")

  const carregarSolicitacoes = async (cliente) => {
    const { data, error } = await cliente.functions.invoke("list-applicant-requests")
    if (error) throw new Error(await erroDaFuncao(error, "Não foi possível carregar os pedidos."))
    setSolicitacoes(data.solicitacoes || [])
    setSegundasVias(data.segundasVias || [])
  }

  useEffect(() => {
    let ativo = true
    let cliente
    let canal

    const iniciar = async () => {
      try {
        cliente = getSupabaseClient()
        const { data: sessionData, error: sessionError } = await cliente.auth.getSession()
        if (sessionError) throw sessionError
        if (!sessionData.session) {
          window.location.replace("/login")
          return
        }

        const { data: perfil, error: profileError } = await cliente
          .from("perfis")
          .select("papel")
          .eq("user_id", sessionData.session.user.id)
          .single()
        if (profileError) throw profileError
        if (perfil.papel !== "equipe") {
          window.location.replace("/portal")
          return
        }

        await carregarSolicitacoes(cliente)
        if (ativo) {
          setSupabase(cliente)
          canal = cliente
            .channel(`equipe-solicitacoes-${sessionData.session.user.id}`)
            .on(
              "postgres_changes",
              {
                event: "*",
                schema: "public",
                table: "solicitacoes",
              },
              () => {
                carregarSolicitacoes(cliente).catch((error) => {
                  if (ativo) {
                    setErro(error.message || "Falha ao atualizar as solicitações.")
                  }
                })
              },
            )
            .subscribe((status) => {
              if (status === "CHANNEL_ERROR" && ativo) {
                setErro("Não foi possível conectar às atualizações em tempo real.")
              }
            })
        }
      } catch (error) {
        if (ativo) {
          setErro(
            error instanceof Error && error.message
              ? error.message
              : "Não foi possível abrir a área da equipe.",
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
  }, [])

  const sair = async () => {
    if (!supabase) return
    try {
      const { error: signOutError } = await supabase.auth.signOut()
      if (signOutError) throw signOutError
      window.location.replace("/login")
    } catch (error) {
      setErro(error.message || "Não foi possível encerrar a sessão.")
    }
  }

  const gerarConvite = async (solicitacao) => {
    if (!supabase) return
    setErro("")
    setAviso("")
    setConvite(null)
    setCriando(solicitacao.id)

    try {
      const { data, error: invokeError } = await supabase.functions.invoke(
        "create-applicant-invite",
        { body: { solicitacaoId: solicitacao.id } },
      )
      if (invokeError) {
        throw new Error(await erroDaFuncao(invokeError, "Não foi possível gerar o convite."))
      }

      const parametros = new URLSearchParams({
        protocolo: data.protocolo,
        codigo: data.codigo,
        telefone: data.whatsappContato,
      })
      const link = `${window.location.origin}/ativar#${parametros.toString()}`
      const mensagem = [
        `*Protocolo:* ${data.protocolo}`,
        `*Código:* ${data.codigo}`,
        "",
        "Crie sua senha de acesso e acompanhe o andamento da sua carteirinha clicando no link a seguir:",
        link,
      ].join("\n")
      setConvite({
        ...data,
        link,
        mensagem,
      })
    } catch (error) {
      setErro(error.message || "Não foi possível gerar o convite.")
    } finally {
      setCriando("")
    }
  }

  const copiarTexto = async (texto, rotulo) => {
    setErro("")
    setAviso("")
    try {
      await navigator.clipboard.writeText(texto)
      setAviso(`${rotulo} copiado.`)
    } catch {
      setErro(`Não foi possível copiar ${rotulo.toLowerCase()} automaticamente. Selecione o texto e copie manualmente.`)
    }
  }

  const copiarMensagem = () => copiarTexto(convite.mensagem, "Mensagem")

  const abrirAnexos = async (solicitacao) => {
    if (!supabase) return false
    setErro("")
    setAnexosAbertos(null)
    setCarregandoAnexos(solicitacao.id)

    try {
      const { data, error: invokeError } = await supabase.functions.invoke(
        "get-applicant-attachments",
        { body: { solicitacaoId: solicitacao.id } },
      )
      if (invokeError) {
        throw new Error(await erroDaFuncao(invokeError, "Não foi possível abrir os anexos."))
      }
      if (
        typeof data?.laudo?.url !== "string" ||
        typeof data?.laudo?.contentType !== "string" ||
        typeof data?.foto?.url !== "string" ||
        typeof data?.foto?.contentType !== "string"
      ) {
        throw new Error("O serviço retornou links incompletos para os anexos.")
      }

      setAnexosAbertos({
        ...data,
        nome: solicitacao.nome,
      })
      return true
    } catch (error) {
      setErro(error.message || "Não foi possível abrir os anexos.")
      return false
    } finally {
      setCarregandoAnexos("")
    }
  }

  const iniciarAnalise = async (solicitacao) => {
    const anexosCarregados = await abrirAnexos(solicitacao)
    if (anexosCarregados) {
      await alterarStatus("solicitacao", solicitacao.id, "em_analise")
    }
  }

  const alterarStatus = async (tipo, id, status, dadosCarteirinha = {}) => {
    if (!supabase) return
    setErro("")
    setAviso("")
    setAtualizando(id)
    try {
      const nomeFuncao = tipo === "segunda-via"
        ? "update-second-copy-status"
        : "update-applicant-request-status"
      const { error: updateError } = await supabase.functions.invoke(nomeFuncao, {
        body: { id, status, ...dadosCarteirinha },
      })
      if (updateError) {
        throw new Error(await erroDaFuncao(updateError, "Não foi possível atualizar o status."))
      }
      setAviso("Status atualizado.")
      try {
        await carregarSolicitacoes(supabase)
      } catch (error) {
        setErro(error.message || "Status atualizado, mas a lista não foi recarregada.")
      }
      return true
    } catch (error) {
      setErro(error.message || "Não foi possível atualizar o status.")
      return false
    } finally {
      setAtualizando("")
    }
  }

  const abrirAprovacao = (solicitacao) => {
    setCidsAprovados(solicitacao.cidsAprovados || "")
    setCondicaoAprovada(solicitacao.condicaoAprovada || "")
    setSolicitacaoAprovacao(solicitacao)
  }

  const aprovarSolicitacao = (solicitacao) => {
    if (solicitacao.tipoCarteirinha === "girassol") {
      abrirAprovacao(solicitacao)
      return
    }
    alterarStatus("solicitacao", solicitacao.id, "aprovada")
  }

  const salvarDadosCarteirinha = async () => {
    if (!solicitacaoAprovacao) return
    const status = solicitacaoAprovacao.status === "em_analise"
      ? "aprovada"
      : solicitacaoAprovacao.status
    const sucesso = await alterarStatus(
      "solicitacao",
      solicitacaoAprovacao.id,
      status,
      { cidsAprovados, condicaoAprovada },
    )
    if (sucesso) setSolicitacaoAprovacao(null)
  }

  const excluirSolicitacao = async (solicitacao) => {
    if (
      !supabase ||
      excluindo ||
      atualizando === solicitacao.id ||
      carregandoAnexos === solicitacao.id ||
      criando === solicitacao.id
    ) return

    const confirmado = window.confirm(
      `Excluir permanentemente a solicitação ${solicitacao.protocolo}? O laudo, a foto, os convites e as segundas vias relacionados também serão excluídos. A conta de acesso do solicitante não será apagada. Esta ação não pode ser desfeita.`,
    )
    if (!confirmado) return

    setErro("")
    setAviso("")
    setExcluindo(solicitacao.id)
    try {
      const { data, error: invokeError } = await supabase.functions.invoke(
        "delete-applicant-request",
        { body: { solicitacaoId: solicitacao.id } },
      )
      if (invokeError) {
        throw new Error(await erroDaFuncao(invokeError, "Não foi possível excluir a solicitação."))
      }
      if (data?.excluida !== true) {
        throw new Error("O serviço não confirmou a exclusão da solicitação.")
      }

      setSolicitacoes((atuais) => atuais.filter((item) => item.id !== solicitacao.id))
      setAviso(`Solicitação ${solicitacao.protocolo} e anexos excluídos.`)
    } catch (error) {
      setErro(error.message || "Não foi possível excluir a solicitação.")
    } finally {
      setExcluindo("")
    }
  }

  const acoesPedido = {
    recebida: [{ status: "recusada", label: "Recusar" }],
    em_analise: [{ status: "aprovada", label: "Aprovar" }, { status: "recusada", label: "Recusar" }],
    aprovada: [{ status: "emitida", label: "Marcar emitida" }],
    emitida: [{ status: "disponivel_para_retirada", label: "Marcar disponível para retirada" }],
  }
  const acoesSegundaVia = {
    pendente: [{ status: "em_analise", label: "Iniciar análise" }, { status: "aprovada", label: "Aprovar" }, { status: "recusada", label: "Recusar" }],
    em_analise: [{ status: "aprovada", label: "Aprovar" }, { status: "recusada", label: "Recusar" }],
    aprovada: [{ status: "emitida", label: "Marcar emitida" }],
  }
  const solicitacoesVisiveis = filtroStatus === "todas"
    ? solicitacoes
    : solicitacoes.filter((solicitacao) => solicitacao.status === filtroStatus)

  return (
    <Flex minH="100vh" bg="gray.50" justifyContent="center" p={{ base: 4, md: 8 }}>
      <Stack w="full" maxW="4xl" gap="5">
        <Flex justifyContent="space-between" alignItems="center" gap="3" wrap="wrap">
          <Stack gap="0">
            <Text textStyle="2xl" fontWeight="bold">Convites do portal</Text>
            <Text color="gray.600">
              Novas solicitações aparecem automaticamente enquanto esta tela estiver aberta. O envio dos convites continua manual.
            </Text>
          </Stack>
          <Button variant="outline" onClick={sair}>Sair</Button>
        </Flex>

        {erro && <Text color="red.600" role="alert">{erro}</Text>}
        {aviso && <Text color="green.700" role="status">{aviso}</Text>}
        {carregando && <Text>Carregando pedidos...</Text>}

        {convite && (
          <Card.Root borderColor="blue.300" borderWidth="1px">
            <Card.Header>
              <Card.Title>Convite gerado</Card.Title>
              <Card.Description>
                Confira o destinatário antes de enviar. O código é exibido somente agora.
                A solicitação continua na lista abaixo; o convite serve apenas para
                ativar o acesso ao portal.
              </Card.Description>
            </Card.Header>
            <Card.Body>
              <Stack gap="3">
                <Text><strong>Solicitante:</strong> {convite.nome || "Nome não informado"}</Text>
                <Flex alignItems="center" justifyContent="space-between" gap="2">
                  <Text><strong>Protocolo:</strong> {convite.protocolo}</Text>
                  <IconButton
                    size="sm"
                    variant="ghost"
                    aria-label="Copiar protocolo"
                    onClick={() => copiarTexto(convite.protocolo, "Protocolo")}
                  >
                    <LuCopy />
                  </IconButton>
                </Flex>
                <Flex alignItems="center" justifyContent="space-between" gap="2">
                  <Text><strong>WhatsApp:</strong> {formatarTelefoneBrasil(convite.whatsappContato)}</Text>
                  <IconButton
                    size="sm"
                    variant="ghost"
                    aria-label="Copiar WhatsApp"
                    onClick={() => copiarTexto(formatarTelefoneBrasil(convite.whatsappContato), "WhatsApp")}
                  >
                    <LuCopy />
                  </IconButton>
                </Flex>
                <Text color="gray.600" fontSize="sm">
                  Envie o convite manualmente para esse número pelo WhatsApp.
                </Text>
                <Flex alignItems="center" justifyContent="space-between" gap="2">
                  <Text><strong>Código:</strong> {convite.codigo}</Text>
                  <IconButton
                    size="sm"
                    variant="ghost"
                    aria-label="Copiar código de ativação"
                    onClick={() => copiarTexto(convite.codigo, "Código")}
                  >
                    <LuCopy />
                  </IconButton>
                </Flex>
                <Flex alignItems="center" justifyContent="space-between" gap="2">
                  <Text flex="1" overflowWrap="anywhere"><strong>Link:</strong> {convite.link}</Text>
                  <IconButton
                    size="sm"
                    variant="ghost"
                    aria-label="Copiar link"
                    onClick={() => copiarTexto(convite.link, "Link")}
                  >
                    <LuCopy />
                  </IconButton>
                </Flex>
                <Text color="gray.600" fontSize="sm">
                  Expira em {new Intl.DateTimeFormat("pt-BR", {
                    dateStyle: "long",
                    timeStyle: "short",
                  }).format(new Date(convite.expiraEm))}
                </Text>
              </Stack>
            </Card.Body>
            <Card.Footer>
              <Button colorPalette="blue" onClick={copiarMensagem}>
                Copiar mensagem para envio manual
              </Button>
            </Card.Footer>
          </Card.Root>
        )}

        {!carregando && solicitacoes.length === 0 && !convite && (
          <Card.Root>
            <Card.Body>
              <Text>Não há solicitações.</Text>
            </Card.Body>
          </Card.Root>
        )}

        {solicitacoes.length > 0 && (
          <Flex gap="2" wrap="wrap" aria-label="Filtrar solicitações por status">
            {filtrosStatus.map((filtro) => {
              const quantidade = filtro.value === "todas"
                ? solicitacoes.length
                : solicitacoes.filter((solicitacao) => solicitacao.status === filtro.value).length
              return (
                <Button
                  key={filtro.value}
                  size="sm"
                  variant={filtroStatus === filtro.value ? "solid" : "outline"}
                  colorPalette={filtroStatus === filtro.value ? "blue" : "gray"}
                  aria-pressed={filtroStatus === filtro.value}
                  onClick={() => setFiltroStatus(filtro.value)}
                >
                  {filtro.label} ({quantidade})
                </Button>
              )
            })}
          </Flex>
        )}

        {solicitacoes.length > 0 && solicitacoesVisiveis.length === 0 && (
          <Text color="gray.600">Não há solicitações nesta categoria.</Text>
        )}

        {solicitacoesVisiveis.map((solicitacao) => (
          <Card.Root key={solicitacao.id}>
            <Card.Body>
              <Flex justifyContent="space-between" alignItems="center" gap="4" wrap="wrap">
                <Stack gap="1">
                  <Text fontWeight="bold">{solicitacao.nome || "Solicitante"}</Text>
                  <Text>Protocolo: {solicitacao.protocolo}</Text>
                  <Text color="gray.600">
                    WhatsApp: {solicitacao.whatsappContato
                      ? formatarTelefoneBrasil(solicitacao.whatsappContato)
                      : "Não informado; convite presencial"}
                  </Text>
                  <Text color="gray.600">
                    Polo escolhido: {POLOS_RETIRADA.find(
                      (polo) => polo.value === solicitacao.poloRetirada,
                    )?.label || "Não informado"}
                  </Text>
                  <Text color="gray.600">
                    Status: {rotulosStatus[solicitacao.status] || solicitacao.status}
                  </Text>
                </Stack>
                <Stack direction={{ base: "column", sm: "row" }} wrap="wrap">
                  <Button
                    variant="outline"
                    disabled={excluindo === solicitacao.id}
                    onClick={() => solicitacao.status === "recebida"
                      ? iniciarAnalise(solicitacao)
                      : abrirAnexos(solicitacao)}
                    loading={carregandoAnexos === solicitacao.id}
                  >
                    {solicitacao.status === "recebida" ? "Analisar documentos" : "Ver documentos"}
                  </Button>
                  {!solicitacao.vinculada && solicitacao.whatsappContato && (
                    <Button
                      colorPalette="blue"
                      onClick={() => gerarConvite(solicitacao)}
                      loading={criando === solicitacao.id}
                      disabled={excluindo === solicitacao.id}
                    >
                      Gerar convite
                    </Button>
                  )}
                  {!solicitacao.vinculada && !solicitacao.whatsappContato && (
                    <Text color="gray.600" fontSize="sm">
                      Sem WhatsApp: ativação presencial
                    </Text>
                  )}
                  {["aprovada", "emitida", "disponivel_para_retirada"].includes(solicitacao.status) &&
                    (solicitacao.tipoCarteirinha !== "girassol" ||
                      (solicitacao.cidsAprovados && solicitacao.condicaoAprovada)) && (
                    <Button asChild variant="outline" colorPalette="blue">
                      <Link to={`/carteirinha/${solicitacao.id}`}>
                        Ver carteirinha / imprimir
                      </Link>
                    </Button>
                  )}
                  {solicitacao.tipoCarteirinha === "girassol" &&
                    ["aprovada", "emitida", "disponivel_para_retirada"].includes(solicitacao.status) && (
                      <Button
                        variant="outline"
                        onClick={() => abrirAprovacao(solicitacao)}
                        disabled={excluindo === solicitacao.id}
                      >
                        Editar CID(s) e condição
                      </Button>
                    )}
                  {(acoesPedido[solicitacao.status] || []).map((acao) => (
                    <Button
                      key={acao.status}
                      variant={acao.status === "recusada" ? "outline" : "surface"}
                      colorPalette={acao.status === "recusada" ? "red" : "blue"}
                      onClick={() => acao.status === "aprovada"
                        ? aprovarSolicitacao(solicitacao)
                        : alterarStatus("solicitacao", solicitacao.id, acao.status)}
                      loading={atualizando === solicitacao.id}
                      disabled={excluindo === solicitacao.id}
                    >
                      {acao.label}
                    </Button>
                  ))}
                  <Button
                    variant="outline"
                    colorPalette="red"
                    onClick={() => excluirSolicitacao(solicitacao)}
                    loading={excluindo === solicitacao.id}
                    disabled={
                      atualizando === solicitacao.id ||
                      carregandoAnexos === solicitacao.id ||
                      criando === solicitacao.id
                    }
                  >
                    Excluir solicitação
                  </Button>
                </Stack>
              </Flex>
            </Card.Body>
          </Card.Root>
        ))}

        <Dialog.Root
          open={Boolean(anexosAbertos)}
          onOpenChange={(details) => {
            if (!details.open) setAnexosAbertos(null)
          }}
        >
          <Portal>
            <Dialog.Backdrop />
            <Dialog.Positioner>
              <Dialog.Content maxW="6xl" maxH="90vh">
                <Dialog.Header>
                  <Stack gap="1">
                    <Dialog.Title>
                      Documentos da solicitação {anexosAbertos?.protocolo}
                    </Dialog.Title>
                    <Text color="gray.600" fontSize="sm">
                      {anexosAbertos?.nome}
                    </Text>
                  </Stack>
                </Dialog.Header>
                <Dialog.Body overflowY="auto">
                  {anexosAbertos && (
                    <Flex direction={{ base: "column", lg: "row" }} gap="5" align="start">
                      <Stack flex="1" minW="0" w="full">
                        <Text fontWeight="semibold">Laudo médico</Text>
                        {anexosAbertos.laudo.contentType === "application/pdf" ? (
                          <Box
                            as="iframe"
                            src={anexosAbertos.laudo.url}
                            title={`Laudo médico — ${anexosAbertos.protocolo}`}
                            w="full"
                            h={{ base: "55vh", lg: "70vh" }}
                            borderWidth="1px"
                            borderColor="gray.200"
                            borderRadius="md"
                          />
                        ) : (
                          <Image
                            src={anexosAbertos.laudo.url}
                            alt={`Laudo médico — ${anexosAbertos.protocolo}`}
                            w="full"
                            maxH={{ base: "55vh", lg: "70vh" }}
                            objectFit="contain"
                            bg="gray.50"
                            borderRadius="md"
                          />
                        )}
                      </Stack>
                      <Stack flex="1" minW="0" w="full">
                        <Text fontWeight="semibold">Foto 3x4</Text>
                        <Image
                          src={anexosAbertos.foto.url}
                          alt={`Foto 3x4 — ${anexosAbertos.protocolo}`}
                          w="full"
                          maxH={{ base: "55vh", lg: "70vh" }}
                          objectFit="contain"
                          bg="gray.50"
                          borderRadius="md"
                        />
                      </Stack>
                    </Flex>
                  )}
                </Dialog.Body>
                <Dialog.Footer>
                  <Button onClick={() => setAnexosAbertos(null)}>Fechar</Button>
                </Dialog.Footer>
              </Dialog.Content>
            </Dialog.Positioner>
          </Portal>
        </Dialog.Root>

        <Dialog.Root
          open={Boolean(solicitacaoAprovacao)}
          onOpenChange={(details) => {
            if (!details.open) setSolicitacaoAprovacao(null)
          }}
        >
          <Portal>
            <Dialog.Backdrop />
            <Dialog.Positioner>
              <Dialog.Content mx="4" maxW="lg">
                <Dialog.Header>
                  <Dialog.Title>
                    {solicitacaoAprovacao?.status === "em_analise"
                      ? "Aprovar carteirinha Girassol"
                      : "Dados aprovados da carteirinha Girassol"}
                  </Dialog.Title>
                </Dialog.Header>
                <Dialog.Body>
                  <Stack gap="4">
                    <Text color="gray.600">
                      Após conferir o laudo, informe os CID(s) e a condição que
                      devem aparecer na carteirinha.
                    </Text>
                    <Field.Root>
                      <Field.Label>CID(s) aprovado(s)</Field.Label>
                      <Input
                        value={cidsAprovados}
                        onChange={(event) => setCidsAprovados(event.target.value)}
                        maxLength={120}
                        placeholder="Ex.: F84.0, F90.0"
                        required
                      />
                    </Field.Root>
                    <Field.Root>
                      <Field.Label>Condição da carteirinha</Field.Label>
                      <Input
                        value={condicaoAprovada}
                        onChange={(event) => setCondicaoAprovada(event.target.value)}
                        maxLength={160}
                        placeholder="Condição conforme o laudo"
                        required
                      />
                    </Field.Root>
                  </Stack>
                </Dialog.Body>
                <Dialog.Footer>
                  <Button
                    variant="outline"
                    onClick={() => setSolicitacaoAprovacao(null)}
                  >
                    Cancelar
                  </Button>
                  <Button
                    colorPalette="blue"
                    onClick={salvarDadosCarteirinha}
                    loading={atualizando === solicitacaoAprovacao?.id}
                    disabled={!cidsAprovados.trim() || !condicaoAprovada.trim()}
                  >
                    {solicitacaoAprovacao?.status === "em_analise"
                      ? "Aprovar"
                      : "Salvar alterações"}
                  </Button>
                </Dialog.Footer>
              </Dialog.Content>
            </Dialog.Positioner>
          </Portal>
        </Dialog.Root>

        {segundasVias.length > 0 && (
          <Stack gap="3">
            <Text textStyle="xl" fontWeight="bold">Pedidos de segunda via</Text>
            {segundasVias.map((via) => (
              <Card.Root key={via.id}>
                <Card.Body>
                  <Flex justifyContent="space-between" alignItems="center" gap="4" wrap="wrap">
                    <Stack gap="1">
                      <Text fontWeight="bold">Protocolo: {via.protocolo}</Text>
                      <Text>Status: {rotulosStatus[via.status] || via.status}</Text>
                      <Text color="gray.600">
                        Solicitada em {new Intl.DateTimeFormat("pt-BR", {
                          dateStyle: "long",
                          timeStyle: "short",
                        }).format(new Date(via.criadoEm))}
                      </Text>
                    </Stack>
                    <Stack direction={{ base: "column", sm: "row" }} wrap="wrap">
                      {(acoesSegundaVia[via.status] || []).map((acao) => (
                        <Button
                          key={acao.status}
                          variant={acao.status === "recusada" ? "outline" : "surface"}
                          colorPalette={acao.status === "recusada" ? "red" : "blue"}
                          onClick={() => alterarStatus("segunda-via", via.id, acao.status)}
                          loading={atualizando === via.id}
                        >
                          {acao.label}
                        </Button>
                      ))}
                    </Stack>
                  </Flex>
                </Card.Body>
              </Card.Root>
            ))}
          </Stack>
        )}
      </Stack>
    </Flex>
  )
}

export default ConvitesEquipe
