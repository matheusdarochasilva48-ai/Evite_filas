import { useCallback, useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { Button, Card, Checkbox, Field, Flex, Input, NativeSelect, Stack, Text, Textarea, Timeline } from "@chakra-ui/react"
import { IMaskInput } from "react-imask"
import "../components/mascaras.css"
import { normalizarTelefoneBrasil, telefonesIguais } from "../lib/telefone"
import { normalizarCpf } from "../../supabase/functions/_shared/cpf.ts"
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
    descricoes: {
      pendente: "Sua solicitação ainda vai ser registrada.",
      andamento: "Recebemos seus dados e documentos.",
      concluida: "Recebemos seus dados e documentos.",
    },
  },
  {
    status: "em_analise",
    titulo: "Análise do laudo e dos documentos",
    descricoes: {
      pendente: "A equipe ainda vai conferir o laudo e os documentos.",
      andamento: "A equipe está conferindo as informações e o laudo médico.",
      concluida: "A equipe conferiu as informações e o laudo médico.",
    },
  },
  {
    status: "aprovada",
    titulo: "Laudo aprovado",
    descricoes: {
      pendente: "Depois da análise, o laudo ainda vai ser aprovado ou recusado.",
      andamento: "O laudo foi aprovado. A carteirinha entra para emissão pela equipe.",
      concluida: "O laudo foi aprovado.",
    },
  },
  {
    status: "emitida",
    titulo: "Emissão",
    descricoes: {
      pendente: "A carteirinha só é impressa depois que a equipe marca esta etapa como emitida.",
      andamento: "A carteirinha está impressa: a equipe já marcou esta etapa como emitida.",
      concluida: "A carteirinha está impressa: a equipe já marcou esta etapa como emitida.",
    },
  },
  {
    status: "disponivel_para_retirada",
    titulo: "Disponível para retirada",
    descricoes: {
      pendente: "Depois de emitida, a carteirinha vai ficar disponível no polo escolhido.",
      andamento: "A carteirinha pode ser retirada no polo escolhido na solicitação.",
      concluida: "A carteirinha ficou disponível para retirada no polo escolhido.",
    },
  },
  {
    status: "entregue",
    titulo: "Carteirinha entregue",
    descricoes: {
      pendente: "A entrega é registrada quando você retirar a carteirinha no polo.",
      andamento: "A carteirinha já foi retirada. Guarde bem e apresente quando for solicitado.",
      concluida: "A carteirinha já foi retirada. Guarde bem e apresente quando for solicitado.",
    },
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
  disponivel_para_retirada: "Disponível para retirada",
  entregue: "Entregue",
}

// Linha do tempo própria da segunda via. Status reais no banco:
// pendente -> em_analise -> aprovada -> emitida ->
// disponivel_para_retirada -> entregue (ou recusada).
const etapasSegundaVia = [
  {
    status: "pendente",
    titulo: "Pedido recebido",
    descricoes: {
      andamento: "Recebemos seu pedido de segunda via.",
      concluida: "Recebemos seu pedido de segunda via.",
    },
  },
  {
    status: "em_analise",
    titulo: "Análise do pedido",
    descricoes: {
      pendente: "A equipe ainda vai analisar o pedido de segunda via.",
      andamento: "A equipe está analisando o pedido de segunda via.",
      concluida: "A equipe analisou o pedido de segunda via.",
    },
  },
  {
    status: "aprovada",
    titulo: "Pedido aprovado",
    descricoes: {
      pendente: "Depois da análise, o pedido ainda vai ser aprovado ou recusado.",
      andamento: "O pedido foi aprovado. A segunda via entra para emissão pela equipe.",
      concluida: "O pedido de segunda via foi aprovado.",
    },
  },
  {
    status: "emitida",
    titulo: "Emissão da segunda via",
    descricoes: {
      pendente: "A segunda via só é impressa depois que a equipe marca esta etapa como emitida.",
      andamento: "A segunda via está impressa: a equipe já marcou esta etapa como emitida.",
      concluida: "A segunda via está impressa: a equipe já marcou esta etapa como emitida.",
    },
  },
  {
    status: "disponivel_para_retirada",
    titulo: "Disponível para retirada",
    descricoes: {
      pendente: "Depois da emissão, a segunda via fica disponível para retirada no polo escolhido.",
      andamento: "A segunda via ficou disponível para retirada no polo escolhido.",
      concluida: "A segunda via ficou disponível para retirada no polo escolhido.",
    },
  },
  {
    status: "entregue",
    titulo: "Segunda via entregue",
    descricoes: {
      pendente: "Esta etapa é marcada quando a segunda via é retirada.",
      andamento: "A segunda via já foi retirada. Guarde bem e apresente quando for solicitado.",
      concluida: "A segunda via já foi retirada. Guarde bem e apresente quando for solicitado.",
    },
  },
]

const indiceEtapaSegundaVia = {
  pendente: 0,
  em_analise: 1,
  recusada: 1,
  aprovada: 2,
  emitida: 3,
  disponivel_para_retirada: 4,
  entregue: 5,
}

const rotulosMudancaSegundaVia = {
  numero: "Número de telefone",
  foto: "Foto",
  laudo: "Laudo",
  responsavel: "Dados do responsável",
  endereco: "Endereço",
  tipoSanguineo: "Tipo sanguíneo",
  nascimento: "Data de nascimento",
  naturalidade: "Naturalidade",
  outros: "Outro dado (descrever)",
}

const TIPOS_SANGUINEOS = ["A-", "A+", "B-", "B+", "AB-", "AB+", "O-", "O+"]
const UFS = ["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"]

// Campos estruturados que a segunda via pode corrigir, já preenchidos
// com os dados atuais para a pessoa só ajustar o que mudou.
function dadosIniciaisSegundaVia(dados = {}) {
  const campos = [
    "telefoneEmergencia", "whatsappContato", "responsavelNome",
    "responsavelCpf", "responsavelTipo", "responsavelOutro", "cep", "rua",
    "numero", "complemento", "bairro", "cidade", "estado",
    "tipoSanguineo", "nascimento", "naturalidadeCidade", "naturalidadeUf",
  ]
  const iniciais = {}
  campos.forEach((campo) => { iniciais[campo] = dados[campo] || "" })
  iniciais.semNumero = dados.semNumero === true
  return iniciais
}

function dataCurta(valor) {
  const data = new Date(valor)
  if (Number.isNaN(data.getTime())) return "data indisponível"
  return new Intl.DateTimeFormat("pt-BR").format(data)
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
  const [visao, setVisao] = useState("acompanhar")
  const [segundaViaAberta, setSegundaViaAberta] = useState("")
  const [mudancas, setMudancas] = useState({})
  const [novosDados, setNovosDados] = useState({})
  const [poloSegundaVia, setPoloSegundaVia] = useState("")
  const [viasAbertas, setViasAbertas] = useState({})
  const [primeirasViasAbertas, setPrimeirasViasAbertas] = useState({})

  const atualizarDados = useCallback(async (cliente) => {
    const [pedidos, vias] = await Promise.all([
      cliente
        .from("solicitacoes")
        .select("id, protocolo, tipo_carteirinha, status, criado_em, dados, whatsapp_contato")
        .order("criado_em", { ascending: false }),
      cliente
        .from("solicitacoes_segundavia")
        .select("id, solicitacao_id, status, criado_em, alteracoes, disponivel_em, entregue_em, polo_retirada")
        .order("criado_em", { ascending: false }),
    ])
    if (pedidos.error) throw pedidos.error
    let viasData = vias.data
    if (vias.error) {
      // Banco ainda sem a coluna alteracoes: segue sem o detalhe do que
      // precisa mudar, sem quebrar a linha do tempo da segunda via.
      const viasSemAlteracoes = await cliente
        .from("solicitacoes_segundavia")
        .select("id, solicitacao_id, status, criado_em, alteracoes, disponivel_em, entregue_em")
        .order("criado_em", { ascending: false })
      if (viasSemAlteracoes.error) throw viasSemAlteracoes.error
      viasData = viasSemAlteracoes.data
    }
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
    setSegundasVias(viasData || [])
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

  const pedirSegundaVia = async (solicitacao) => {
    const solicitacaoId = solicitacao.id
    if (!supabase || !userId) return
    setErro("")
    setAviso("")
    if (!POLOS_RETIRADA.some((polo) => polo.value === poloSegundaVia)) {
      setErro("Selecione o polo onde deseja retirar a segunda via.")
      return
    }
    const dadosAtuais = solicitacao.dados || {}
    if (mudancas.numero) {
      const emergencia = String(novosDados.telefoneEmergencia || "").trim()
      const whatsapp = String(novosDados.whatsappContato || "").trim()
      if (!emergencia && !whatsapp) {
        setErro("Informe o novo telefone de emergência ou o novo WhatsApp de contato.")
        return
      }
      if (emergencia && emergencia.replace(/\D/g, "").length < 10) {
        setErro("Informe o telefone de emergência completo, com DDD.")
        return
      }
      if (whatsapp && !normalizarTelefoneBrasil(whatsapp)) {
        setErro("Informe o WhatsApp de contato completo, com DDD e o 9 na frente.")
        return
      }
    }
    // Emergência é de outra pessoa, nunca o telefone pessoal do
    // usuário — vale comparando o que mudou com o que já está salvo.
    const emergenciaFinal = mudancas.numero && novosDados.telefoneEmergencia
      ? novosDados.telefoneEmergencia
      : dadosAtuais.telefoneEmergencia
    const whatsappFinal = mudancas.numero && novosDados.whatsappContato
      ? novosDados.whatsappContato
      : (solicitacao.whatsapp_contato || dadosAtuais.whatsappContato)
    if (telefonesIguais(emergenciaFinal, whatsappFinal)) {
      setErro("O telefone de emergência não pode ser o telefone pessoal do usuário. Informe o número de outra pessoa, que possa ser acionada se o usuário passar mal e não conseguir pedir ajuda.")
      return
    }
    if (mudancas.responsavel) {
      if (!String(novosDados.responsavelNome || "").trim()) {
        setErro("Informe o nome do responsável.")
        return
      }
      if (!normalizarCpf(novosDados.responsavelCpf || "")) {
        setErro("Informe um CPF válido do responsável.")
        return
      }
      if (normalizarCpf(novosDados.responsavelCpf) === normalizarCpf(dadosAtuais.cpf || "")) {
        setErro("O CPF do responsável não pode ser o mesmo CPF do usuário.")
        return
      }
    }
    if (mudancas.endereco) {
      if (String(novosDados.cep || "").replace(/\D/g, "").length !== 8) {
        setErro("Informe o novo CEP completo, com 8 dígitos.")
        return
      }
      const faltando = [
        ["rua", "a rua"], ["bairro", "o bairro"],
        ["cidade", "a cidade"], ["estado", "o estado (UF)"],
      ].find(([campo]) => !String(novosDados[campo] || "").trim())
      if (faltando) {
        setErro(`Informe ${faltando[1]} do novo endereço.`)
        return
      }
      if (!novosDados.semNumero && !String(novosDados.numero || "").trim()) {
        setErro("Informe o número da casa ou marque \u201cEndereço sem número\u201d.")
        return
      }
    }
    if (mudancas.tipoSanguineo && !TIPOS_SANGUINEOS.includes(novosDados.tipoSanguineo)) {
      setErro("Selecione o novo tipo sanguíneo.")
      return
    }
    if (mudancas.nascimento) {
      const nascimento = new Date(`${novosDados.nascimento || ""}T00:00:00`)
      if (!novosDados.nascimento || Number.isNaN(nascimento.getTime()) || nascimento > new Date()) {
        setErro("Informe a nova data de nascimento válida, sem ser uma data futura.")
        return
      }
    }
    if (mudancas.naturalidade &&
        (!String(novosDados.naturalidadeCidade || "").trim() || !UFS.includes(novosDados.naturalidadeUf))) {
      setErro("Informe a cidade e a UF de naturalidade.")
      return
    }
    if (mudancas.outros && !String(novosDados.outrosDados || "").trim()) {
      setErro("Descreva o outro dado que precisa mudar, ou desmarque essa opção.")
      return
    }
    setAtualizando(solicitacaoId)
    try {
      // Só os campos do que foi marcado vão no pedido, para a equipe
      // ver exatamente o que muda (os demais vêm preenchidos na tela
      // só como referência).
      const camposPorMudanca = {
        numero: ["telefoneEmergencia", "whatsappContato"],
        foto: ["novaFoto"],
        laudo: ["novoLaudo"],
        responsavel: ["responsavelNome", "responsavelCpf"],
        endereco: ["cep", "rua", "numero", "semNumero", "complemento", "bairro", "cidade", "estado"],
        tipoSanguineo: ["tipoSanguineo"],
        nascimento: ["nascimento"],
        naturalidade: ["naturalidadeCidade", "naturalidadeUf"],
        outros: ["outrosDados"],
      }
      const novosDadosFiltrados = {}
      Object.keys(mudancas).filter((chave) => mudancas[chave]).forEach((chave) => {
        ;(camposPorMudanca[chave] || []).forEach((campo) => {
          if (novosDados[campo] !== undefined && novosDados[campo] !== "") {
            novosDadosFiltrados[campo] = novosDados[campo]
          }
        })
      })
      const alteracoes = {
        oQueMudar: Object.keys(mudancas).filter((chave) => mudancas[chave]),
        novosDados: novosDadosFiltrados,
        poloRetirada: poloSegundaVia,
      }
      let { error: insertError } = await supabase
        .from("solicitacoes_segundavia")
        .insert({
          solicitacao_id: solicitacaoId,
          solicitante_user_id: userId,
          status: "pendente",
          alteracoes,
          polo_retirada: poloSegundaVia,
        })
      if (insertError && /polo_retirada/.test(insertError.message || "")) {
        // Banco ainda sem a coluna do polo: o polo vai dentro de
        // alteracoes e a equipe continua vendo a escolha.
        ;({ error: insertError } = await supabase
          .from("solicitacoes_segundavia")
          .insert({
            solicitacao_id: solicitacaoId,
            solicitante_user_id: userId,
            status: "pendente",
            alteracoes,
          }))
      }
      if (insertError && /alteracoes/.test(insertError.message || "")) {
        // Banco ainda sem a coluna nova: registra o pedido sem as alterações
        // (a migration entra no lançamento) em vez de bloquear o cidadão.
        ;({ error: insertError } = await supabase
          .from("solicitacoes_segundavia")
          .insert({
            solicitacao_id: solicitacaoId,
            solicitante_user_id: userId,
            status: "pendente",
          }))
      }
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

        <Flex gap="3" wrap="wrap">
          <Button flex="1" minW="200px" size="lg" h="auto" py="4" whiteSpace="normal"
            colorPalette="blue" variant={visao === "acompanhar" ? "solid" : "outline"}
            onClick={() => setVisao("acompanhar")}>
            Acompanhar carteirinha atual
          </Button>
          <Button flex="1" minW="200px" size="lg" h="auto" py="4" whiteSpace="normal"
            colorPalette="green" variant={visao === "segunda-via" ? "solid" : "outline"}
            onClick={() => setVisao("segunda-via")}>
            Solicitar segunda via
          </Button>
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

        {visao === "segunda-via" && (
          <Card.Root>
            <Card.Body>
              <Stack gap="3">
                <Text fontWeight="bold">Solicitar segunda via</Text>
                <Text color="gray.600" fontSize="sm">
                  A segunda via pode ser pedida depois que a carteirinha é emitida.
                  A equipe analisa o pedido e avisa quando estiver pronta.
                </Text>
                {solicitacoes
                  .filter((sol) => ["emitida", "disponivel_para_retirada", "entregue"].includes(sol.status))
                  .map((sol) => {
                    const viaEmAndamento = segundasVias.some(
                      (via) => via.solicitacao_id === sol.id &&
                        ["pendente", "em_analise", "aprovada", "emitida", "disponivel_para_retirada"].includes(via.status),
                    )
                    const dados = sol.dados || {}
                    const aberta = segundaViaAberta === sol.id
                    const alternar = (chave) => (detalhes) =>
                      setMudancas((atual) => ({ ...atual, [chave]: Boolean(detalhes.checked) }))
                    const campoBloqueado = (rotulo, valor) => (
                      <Field.Root key={rotulo}>
                        <Field.Label>{rotulo}</Field.Label>
                        <Input value={valor || ""} disabled readOnly />
                      </Field.Root>
                    )
                    return (
                      <Stack key={sol.id} gap="3" borderWidth="1px" borderColor="gray.200" borderRadius="md" p="3">
                        <Flex justifyContent="space-between" alignItems="center" gap="3" wrap="wrap">
                          <Text>
                            {sol.tipo_carteirinha === "ciptea" ? "🧩 CIPTEA" : "🌻 Girassol"} · Protocolo: {sol.protocolo}
                          </Text>
                          {viaEmAndamento ? (
                            <Text color="gray.600" fontSize="sm">Segunda via já em andamento.</Text>
                          ) : (
                            <Button colorPalette="green" variant={aberta ? "outline" : "solid"}
                              onClick={() => { setSegundaViaAberta(aberta ? "" : sol.id); setMudancas({}); setNovosDados(dadosIniciaisSegundaVia({ ...dados, whatsappContato: sol.whatsapp_contato || dados.whatsappContato })); setPoloSegundaVia(dados.poloRetirada || "") }}>
                              {aberta ? "Fechar" : "Solicitar segunda via"}
                            </Button>
                          )}
                        </Flex>
                        {aberta && !viaEmAndamento && (
                          <Stack gap="3">
                            <Text fontWeight="bold">O que precisa mudar?</Text>
                            {Object.entries(rotulosMudancaSegundaVia).map(([chave, rotulo]) => (
                              <Checkbox.Root key={chave} checked={Boolean(mudancas[chave])} onCheckedChange={alternar(chave)}>
                                <Checkbox.HiddenInput />
                                <Checkbox.Control />
                                <Checkbox.Label fontWeight="semibold">{rotulo}</Checkbox.Label>
                              </Checkbox.Root>
                            ))}
                            <Text color="gray.600" fontSize="sm">
                              Só os campos do que você marcou ficam liberados, já preenchidos com os dados atuais. Corrija só o que mudou; o restante continua como está, bloqueado.
                            </Text>
                            <Field.Root w="full" minW="0">
                              <Field.Label>Polo de preferência para retirada da carteirinha</Field.Label>
                              <NativeSelect.Root>
                                <NativeSelect.Field
                                  name="poloRetiradaSegundaVia"
                                  value={poloSegundaVia}
                                  onChange={(event) => setPoloSegundaVia(event.target.value)}
                                  required
                                >
                                  <option value="">Selecione um polo</option>
                                  {POLOS_RETIRADA.map((polo) => (
                                    <option key={polo.value} value={polo.value}>
                                      {polo.label}
                                    </option>
                                  ))}
                                </NativeSelect.Field>
                                <NativeSelect.Indicator />
                              </NativeSelect.Root>
                              {poloSegundaVia && (
                                <Text color="gray.600" fontSize="xs" overflowWrap="anywhere">
                                  Retirada em: {POLOS_RETIRADA.find(
                                    (polo) => polo.value === poloSegundaVia,
                                  )?.label}
                                </Text>
                              )}
                            </Field.Root>
                            {campoBloqueado("Nome (não muda)", (dados.nome || "").toLocaleUpperCase("pt-BR"))}
                            {campoBloqueado("CPF (não muda)", dados.cpf)}
                            {mudancas.numero && (
                              <>
                                <Field.Root>
                                  <Field.Label>Novo telefone de emergência (de outra pessoa)</Field.Label>
                                  <IMaskInput
                                    className="mascarados"
                                    mask="(00) 90000 - 0000"
                                    placeholder="(00) 00000 - 0000"
                                    inputMode="tel"
                                    value={novosDados.telefoneEmergencia || ""}
                                    onAccept={(valor) => setNovosDados((a) => ({ ...a, telefoneEmergencia: valor }))}
                                  />
                                  <Text color="gray.600" fontSize="xs">
                                    De outra pessoa, nunca o telefone pessoal do usuário: se ele passar mal em local público, quem pegar a carteirinha liga para esse número e avisa o responsável.
                                  </Text>
                                </Field.Root>
                                <Field.Root>
                                  <Field.Label>Novo WhatsApp de contato</Field.Label>
                                  <IMaskInput
                                    className="mascarados"
                                    mask="+55 (00) 00000 - 0000"
                                    placeholder="+55 (00) 00000 - 0000"
                                    inputMode="tel"
                                    value={novosDados.whatsappContato || ""}
                                    onAccept={(valor) => setNovosDados((a) => ({ ...a, whatsappContato: valor }))}
                                  />
                                </Field.Root>
                              </>
                            )}
                            {mudancas.foto && (
                              <Field.Root>
                                <Field.Label>Nova foto 3x4</Field.Label>
                                <Input type="file" accept="image/*"
                                  onChange={(e) => setNovosDados((a) => ({ ...a, novaFoto: e.target.files?.[0]?.name || "" }))} />
                              </Field.Root>
                            )}
                            {mudancas.laudo && (
                              <Field.Root>
                                <Field.Label>Novo laudo</Field.Label>
                                <Input type="file" accept="image/*,application/pdf"
                                  onChange={(e) => setNovosDados((a) => ({ ...a, novoLaudo: e.target.files?.[0]?.name || "" }))} />
                              </Field.Root>
                            )}
                            {mudancas.responsavel && (
                              <>
                                <Field.Root>
                                  <Field.Label>Nome do responsável</Field.Label>
                                  <Input value={novosDados.responsavelNome || ""}
                                    onChange={(e) => setNovosDados((a) => ({ ...a, responsavelNome: e.target.value }))} />
                                </Field.Root>
                                <Field.Root>
                                  <Field.Label>CPF do responsável</Field.Label>
                                  <IMaskInput
                                    className="mascarados"
                                    mask="000.000.000-00"
                                    placeholder="000.000.000-00"
                                    inputMode="numeric"
                                    value={novosDados.responsavelCpf || ""}
                                    onAccept={(valor) => setNovosDados((a) => ({ ...a, responsavelCpf: valor }))}
                                  />
                                </Field.Root>
                              </>
                            )}
                            {mudancas.endereco && (
                              <>
                                <Field.Root>
                                  <Field.Label>CEP</Field.Label>
                                  <IMaskInput
                                    className="mascarados"
                                    mask="00000-000"
                                    placeholder="00000-000"
                                    inputMode="numeric"
                                    value={novosDados.cep || ""}
                                    onAccept={(valor) => setNovosDados((a) => ({ ...a, cep: valor }))}
                                  />
                                </Field.Root>
                                <Flex gap="3" wrap="wrap">
                                  <Field.Root flex="1" minW="180px">
                                    <Field.Label>Rua</Field.Label>
                                    <Input value={novosDados.rua || ""}
                                      onChange={(e) => setNovosDados((a) => ({ ...a, rua: e.target.value }))} />
                                  </Field.Root>
                                  <Field.Root w="110px">
                                    <Field.Label>Número</Field.Label>
                                    <Input value={novosDados.semNumero ? "S/N" : (novosDados.numero || "")}
                                      disabled={Boolean(novosDados.semNumero)}
                                      onChange={(e) => setNovosDados((a) => ({ ...a, numero: e.target.value }))} />
                                  </Field.Root>
                                </Flex>
                                <Checkbox.Root checked={Boolean(novosDados.semNumero)}
                                  onCheckedChange={(detalhes) => setNovosDados((a) => ({ ...a, semNumero: Boolean(detalhes.checked) }))}>
                                  <Checkbox.HiddenInput />
                                  <Checkbox.Control />
                                  <Checkbox.Label>Endereço sem número</Checkbox.Label>
                                </Checkbox.Root>
                                <Field.Root>
                                  <Field.Label>Complemento</Field.Label>
                                  <Input value={novosDados.complemento || ""}
                                    onChange={(e) => setNovosDados((a) => ({ ...a, complemento: e.target.value }))} />
                                </Field.Root>
                                <Flex gap="3" wrap="wrap">
                                  <Field.Root flex="1" minW="150px">
                                    <Field.Label>Bairro</Field.Label>
                                    <Input value={novosDados.bairro || ""}
                                      onChange={(e) => setNovosDados((a) => ({ ...a, bairro: e.target.value }))} />
                                  </Field.Root>
                                  <Field.Root flex="1" minW="150px">
                                    <Field.Label>Cidade</Field.Label>
                                    <Input value={novosDados.cidade || ""}
                                      onChange={(e) => setNovosDados((a) => ({ ...a, cidade: e.target.value }))} />
                                  </Field.Root>
                                  <Field.Root w="110px">
                                    <Field.Label>Estado (UF)</Field.Label>
                                    <NativeSelect.Root>
                                      <NativeSelect.Field value={novosDados.estado || ""}
                                        onChange={(e) => setNovosDados((a) => ({ ...a, estado: e.target.value }))}>
                                        <option value="">UF</option>
                                        {UFS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
                                      </NativeSelect.Field>
                                      <NativeSelect.Indicator />
                                    </NativeSelect.Root>
                                  </Field.Root>
                                </Flex>
                              </>
                            )}
                            {mudancas.tipoSanguineo && (
                              <Field.Root>
                                <Field.Label>Tipo sanguíneo</Field.Label>
                                <NativeSelect.Root>
                                  <NativeSelect.Field value={novosDados.tipoSanguineo || ""}
                                    onChange={(e) => setNovosDados((a) => ({ ...a, tipoSanguineo: e.target.value }))}>
                                    <option value="">Selecione</option>
                                    {TIPOS_SANGUINEOS.map((tipo) => <option key={tipo} value={tipo}>{tipo}</option>)}
                                  </NativeSelect.Field>
                                  <NativeSelect.Indicator />
                                </NativeSelect.Root>
                              </Field.Root>
                            )}
                            {mudancas.nascimento && (
                              <Field.Root>
                                <Field.Label>Data de nascimento</Field.Label>
                                <Input type="date" value={novosDados.nascimento || ""}
                                  onChange={(e) => setNovosDados((a) => ({ ...a, nascimento: e.target.value }))} />
                              </Field.Root>
                            )}
                            {mudancas.naturalidade && (
                              <Flex gap="3" wrap="wrap">
                                <Field.Root flex="1" minW="180px">
                                  <Field.Label>Cidade de naturalidade</Field.Label>
                                  <Input value={novosDados.naturalidadeCidade || ""}
                                    onChange={(e) => setNovosDados((a) => ({ ...a, naturalidadeCidade: e.target.value }))} />
                                </Field.Root>
                                <Field.Root w="110px">
                                  <Field.Label>UF</Field.Label>
                                  <NativeSelect.Root>
                                    <NativeSelect.Field value={novosDados.naturalidadeUf || ""}
                                      onChange={(e) => setNovosDados((a) => ({ ...a, naturalidadeUf: e.target.value }))}>
                                      <option value="">UF</option>
                                      {UFS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
                                    </NativeSelect.Field>
                                    <NativeSelect.Indicator />
                                  </NativeSelect.Root>
                                </Field.Root>
                              </Flex>
                            )}
                            {mudancas.outros && (
                              <Field.Root>
                                <Field.Label>Descreva o outro dado que precisa mudar</Field.Label>
                                <Textarea placeholder="Use só para o que não está nas opções acima."
                                  value={novosDados.outrosDados || ""}
                                  onChange={(e) => setNovosDados((a) => ({ ...a, outrosDados: e.target.value }))} />
                              </Field.Root>
                            )}
                            <Button colorPalette="green" loading={atualizando === sol.id}
                              disabled={!Object.values(mudancas).some(Boolean) && poloSegundaVia === (dados.poloRetirada || "")}
                              onClick={() => pedirSegundaVia(sol)}>
                              Enviar pedido de segunda via
                            </Button>
                          </Stack>
                        )}
                      </Stack>
                    )
                  })}
                {solicitacoes.every((sol) => !["emitida", "disponivel_para_retirada", "entregue"].includes(sol.status)) && (
                  <Text color="gray.600">Nenhuma carteirinha emitida ainda para pedir segunda via.</Text>
                )}
              </Stack>
            </Card.Body>
          </Card.Root>
        )}

        {visao === "acompanhar" && solicitacoes.map((solicitacao) => {
          const viasDoPedido = segundasVias.filter(
            (via) => via.solicitacao_id === solicitacao.id,
          )
          const viaEmAndamento = viasDoPedido.some(
            (via) => ["pendente", "em_analise", "aprovada", "emitida", "disponivel_para_retirada"].includes(via.status),
          )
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
          // Todas as vias começam recolhidas ao abrir o
          // acompanhamento; a pessoa expande a que quiser ver.
          const primeiraViaAberta = primeirasViasAbertas[solicitacao.id] ?? false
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
                  <Stack
                    gap="3"
                    borderWidth="1px"
                    borderColor="gray.200"
                    borderRadius="md"
                    p="3"
                  >
                    <Button
                      variant="ghost"
                      justifyContent="space-between"
                      w="full"
                      h="auto"
                      py="2"
                      px="1"
                      whiteSpace="normal"
                      textAlign="left"
                      aria-expanded={primeiraViaAberta}
                      onClick={() => setPrimeirasViasAbertas((atuais) => ({ ...atuais, [solicitacao.id]: !primeiraViaAberta }))}
                    >
                      <Text fontWeight="bold">
                        1ª via — {rotulosStatus[solicitacao.status] || solicitacao.status}
                      </Text>
                      <Text aria-hidden="true" fontSize="lg">{primeiraViaAberta ? "▴" : "▾"}</Text>
                    </Button>
                    {primeiraViaAberta && (
                  <>
                  <Text color="gray.600" fontSize="sm">
                    Enviado em {dataFormatada(solicitacao.criado_em)}
                    {" · "}Etapa atual: {rotulosStatus[solicitacao.status] || solicitacao.status}
                  </Text>
                  {cartaoDisponivel && (
                    <Button asChild alignSelf="flex-start" colorPalette="blue">
                      <Link to={`/carteirinha/${solicitacao.id}`}>
                        Ver minha carteirinha (1ª via)
                      </Link>
                    </Button>
                  )}
                  <Timeline.Root size="md">
                    {etapasProcesso.map((etapa, indice) => {
                      const atual = indice === etapaAtual
                      // Etapa atingida/marcada já é concluída (verde).
                      // Só ficam "em andamento": recebendo anexos, análise
                      // em curso e recusada (pendência a resolver).
                      const concluida = indice < etapaAtual ||
                        (atual && !["enviando_anexos", "em_analise", "recusada"].includes(solicitacao.status))
                      const recusadaAtual = solicitacao.status === "recusada" && atual
                      const estadoEtapa = concluida ? "concluida" : atual ? "andamento" : "pendente"
                      const descricao = recusadaAtual
                        ? "A equipe identificou uma pendência. Consulte as orientações recebidas ou entre em contato com a equipe."
                        : etapa.descricoes[estadoEtapa]
                      const rotuloEstado = concluida
                        ? "concluída"
                        : atual
                          ? "em andamento"
                          : "pendente"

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
                              {etapa.titulo} — {rotuloEstado}
                              {atual && !concluida ? " (etapa atual)" : ""}
                            </Timeline.Title>
                            <Timeline.Description>
                              {descricao}
                              {etapa.status === "entregue" && concluida && solicitacao.entregue_em && (
                                <Text as="span" display="block" mt="1" fontWeight="semibold">
                                  Entregue em {dataFormatada(solicitacao.entregue_em)}.
                                </Text>
                              )}
                              {etapa.status === "disponivel_para_retirada" && concluida && (
                                <Text as="span" display="block" mt="1" fontWeight="semibold">
                                  Polo de retirada: {polo?.label || "Não informado; entre em contato com a equipe."}
                                </Text>
                              )}
                            </Timeline.Description>
                          </Timeline.Content>
                        </Timeline.Item>
                      )
                    })}
                  </Timeline.Root>
                  </>
                    )}
                  </Stack>
                  {viasDoPedido.map((via) => {
                    // Recolhida ao abrir, igual à primeira via; a
                    // pessoa expande a que quiser ver.
                    const viaAberta = viasAbertas[via.id] ?? false
                    const etapaViaAtual = indiceEtapaSegundaVia[via.status] ?? 0
                    const mudancasVia = (via.alteracoes?.oQueMudar || [])
                      .map((chave) => rotulosMudancaSegundaVia[chave] || chave)
                    const poloVia = POLOS_RETIRADA.find(
                      (opcao) => opcao.value === (via.polo_retirada || via.alteracoes?.poloRetirada || solicitacao.dados?.poloRetirada),
                    )
                    return (
                      <Stack
                        key={via.id}
                        gap="3"
                        borderWidth="1px"
                        borderColor="gray.200"
                        borderRadius="md"
                        p="3"
                      >
                        <Button
                          variant="ghost"
                          justifyContent="space-between"
                          w="full"
                          h="auto"
                          py="2"
                          px="1"
                          whiteSpace="normal"
                          textAlign="left"
                          aria-expanded={viaAberta}
                          onClick={() => setViasAbertas((atuais) => ({ ...atuais, [via.id]: !viaAberta }))}
                        >
                          <Text fontWeight="bold">
                            2ª via de {dataCurta(via.criado_em)} — {rotulosSegundaVia[via.status] || via.status}
                          </Text>
                          <Text aria-hidden="true" fontSize="lg">{viaAberta ? "▴" : "▾"}</Text>
                        </Button>
                        {viaAberta && (
                        <>
                        <Stack gap="1">
                          <Text color="gray.600" fontSize="sm">
                            Pedido enviado em {dataFormatada(via.criado_em)}
                            {" · "}Etapa atual: {rotulosSegundaVia[via.status] || via.status}
                          </Text>
                          {mudancasVia.length > 0 && (
                            <Text color="gray.600" fontSize="sm">
                              <Text as="span" fontWeight="semibold">O que precisa mudar:</Text> {mudancasVia.join(", ")}
                            </Text>
                          )}
                        </Stack>
                        {["aprovada", "emitida", "disponivel_para_retirada", "entregue"].includes(via.status) && cartaoDisponivel && (
                          <Button asChild alignSelf="flex-start" colorPalette="blue">
                            <Link to={`/carteirinha/${solicitacao.id}?segundaVia=${via.id}`}>
                              Ver minha carteirinha (2ª via de {dataCurta(via.criado_em)})
                            </Link>
                          </Button>
                        )}
                        <Timeline.Root size="md">
                          {etapasSegundaVia.map((etapa, indice) => {
                            const atual = indice === etapaViaAtual
                            // Etapa atingida/marcada já é concluída (verde).
                            // Só a análise em curso fica azul em andamento
                            // e a recusada fica vermelha.
                            const concluida = indice < etapaViaAtual ||
                              (atual && !["em_analise", "recusada"].includes(via.status))
                            const recusadaAtual = via.status === "recusada" && atual
                            const estadoEtapa = concluida ? "concluida" : atual ? "andamento" : "pendente"
                            const descricao = recusadaAtual
                              ? "O pedido de segunda via foi recusado. Consulte as orientações recebidas ou entre em contato com a equipe."
                              : etapa.descricoes[estadoEtapa] || etapa.descricoes.concluida
                            const rotuloEstado = recusadaAtual
                              ? "recusada"
                              : concluida
                                ? "concluída"
                                : atual
                                  ? "em andamento"
                                  : "pendente"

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
                                    {etapa.titulo} — {rotuloEstado}
                                    {atual && !concluida && !recusadaAtual ? " (etapa atual)" : ""}
                                  </Timeline.Title>
                                  <Timeline.Description>
                                    {descricao}
                                    {etapa.status === "disponivel_para_retirada" && concluida && (
                                      <Text as="span" display="block" mt="1" fontWeight="semibold">
                                        Polo de retirada: {poloVia?.label || "Não informado; entre em contato com a equipe."}
                                        {via.disponivel_em && (
                                          <> Disponível para retirada em {dataFormatada(via.disponivel_em)}.</>
                                        )}
                                      </Text>
                                    )}
                                    {etapa.status === "entregue" && concluida && via.entregue_em && (
                                      <Text as="span" display="block" mt="1" fontWeight="semibold">
                                        Entregue em {dataFormatada(via.entregue_em)}.
                                      </Text>
                                    )}
                                  </Timeline.Description>
                                </Timeline.Content>
                              </Timeline.Item>
                            )
                          })}
                        </Timeline.Root>
                        </>
                        )}
                      </Stack>
                    )
                  })}
                  {["aprovada", "emitida", "disponivel_para_retirada", "entregue"].includes(solicitacao.status) &&
                    !cartaoDisponivel && (
                      <Text color="gray.600">
                        A equipe está concluindo os CID(s) e a condição que serão impressos na carteirinha.
                      </Text>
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
