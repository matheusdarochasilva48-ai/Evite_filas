import { useEffect, useState } from "react"
import { Box, Button, Card, Checkbox, Dialog, Field, Flex, IconButton, Image, Input, NativeSelect, Portal, Stack, Text } from "@chakra-ui/react"
import { Link } from "react-router-dom"
import { LuArchive, LuArchiveRestore, LuCopy, LuPencil, LuX } from "react-icons/lu"
import { getSupabaseClient } from "../lib/supabase"
import { formatarTelefoneBrasil } from "../lib/telefone"
import { POLOS_RETIRADA } from "../lib/polosRetirada"
import { CONDICOES_GIRASSOL } from "../lib/condicoesGirassol"
import ArteCarteirinhaEquipe from "../components/ArteCarteirinhaEquipe"

const CIDS_CIPTEA = [
  { cid: "F84", descricao: "Transtornos globais do desenvolvimento" },
  { cid: "F84.0", descricao: "Autismo infantil" },
  { cid: "F84.1", descricao: "Autismo atípico" },
  { cid: "F84.2", descricao: "Síndrome de Rett" },
  { cid: "F84.3", descricao: "Outro transtorno desintegrativo da infância" },
  { cid: "F84.4", descricao: "Transtorno com hipercinesia associada a retardo mental e movimentos estereotipados" },
  { cid: "F84.5", descricao: "Síndrome de Asperger" },
  { cid: "F84.8", descricao: "Outros transtornos globais do desenvolvimento" },
  { cid: "F84.9", descricao: "Transtorno global do desenvolvimento não especificado" },
  { cid: "6A02", descricao: "Transtorno do espectro autista (CID-11)" },
  { cid: "6A02.0", descricao: "TEA sem deficiência intelectual e com linguagem funcional leve ou ausente (CID-11)" },
  { cid: "6A02.1", descricao: "TEA com deficiência intelectual e linguagem funcional leve ou ausente (CID-11)" },
  { cid: "6A02.2", descricao: "TEA sem deficiência intelectual e com linguagem funcional prejudicada (CID-11)" },
  { cid: "6A02.3", descricao: "TEA com deficiência intelectual e linguagem funcional prejudicada (CID-11)" },
  { cid: "6A02.4", descricao: "TEA sem deficiência intelectual e com ausência de linguagem funcional (CID-11)" },
  { cid: "6A02.5", descricao: "TEA com deficiência intelectual e ausência de linguagem funcional (CID-11)" },
  { cid: "6A02.Y", descricao: "Outro TEA especificado (CID-11)" },
  { cid: "6A02.Z", descricao: "TEA não especificado (CID-11)" },
]

const rotulosStatus = {
  pendente: "Pendente",
  recebida: "Recebida",
  em_analise: "Em análise",
  aprovada: "Aprovada",
  recusada: "Recusada",
  emitida: "Emitida",
  disponivel_para_retirada: "Disponível para retirada",
  entregue: "Entregue",
}

const rotulosTipo = {
  ciptea: "CIPTEA",
  girassol: "Girassol",
}

const ordemStatus = {
  recebida: 0,
  em_analise: 1,
  aprovada: 2,
  emitida: 3,
  disponivel_para_retirada: 4,
  entregue: 5,
  recusada: 6,
}

function normalizarBusca(valor) {
  return String(valor || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
}

function formatarDataHora(valor) {
  const data = new Date(valor)
  if (Number.isNaN(data.getTime())) return "Data não informada"
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(data)
}

function apenasDigitos(valor) {
  return String(valor || "").replace(/\D/g, "")
}

function seloConvite(solicitacao) {
  if (solicitacao.vinculada) {
    return { texto: "Convite utilizado", cor: "green" }
  }
  const convite = solicitacao.convite
  if (!convite) {
    return { texto: "Convite: verificar (função desatualizada)", cor: "gray" }
  }
  if (!convite.gerado) return { texto: "Convite não gerado", cor: "orange" }
  if (convite.revogado) return { texto: "Convite revogado — gerar novo", cor: "red" }
  if (convite.expirado) {
    return { texto: `Convite expirado em ${formatarDataHora(convite.expiraEm)} — gerar novo`, cor: "red" }
  }
  return {
    texto: `Convite gerado em ${formatarDataHora(convite.geradoEm)}, aguardando ativação`,
    cor: "blue",
  }
}

function formatarData(valor) {
  if (!valor) return ""
  const data = new Date(`${valor}T00:00:00`)
  return Number.isNaN(data.getTime())
    ? valor
    : new Intl.DateTimeFormat("pt-BR").format(data)
}

const filtrosStatus = [
  { value: "todas", label: "Todas" },
  { value: "recebida", label: "Recebidas" },
  { value: "em_analise", label: "Em análise" },
  { value: "aprovada", label: "Aprovadas" },
  { value: "recusada", label: "Recusadas" },
  { value: "emitida", label: "Emitidas" },
  { value: "disponivel_para_retirada", label: "Disponíveis para retirada" },
  { value: "entregue", label: "Entregues" },
  { value: "segunda_via", label: "Segunda via" },
  { value: "arquivadas", label: "Arquivadas" },
]

const camposEdicaoEquipe = [
  ["nome", "Nome do titular"],
  ["cpf", "CPF do titular"],
  ["filiacaoPai", "Filiação (pai)"],
  ["filiacaoMae", "Filiação (mãe)"],
  ["nascimento", "Data de nascimento", "date"],
  ["naturalidadeCidade", "Cidade de naturalidade"],
  ["naturalidadeUf", "UF de naturalidade"],
  ["tipoSanguineo", "Tipo sanguíneo"],
  ["responsavelNome", "Nome do responsável"],
  ["responsavelCpf", "CPF do responsável"],
  ["whatsappContato", "WhatsApp do usuário ou responsável"],
  ["telefoneEmergencia", "Telefone de emergência"],
  ["cep", "CEP"],
  ["rua", "Rua"],
  ["numero", "Número"],
  ["complemento", "Complemento"],
  ["bairro", "Bairro"],
  ["cidade", "Cidade"],
  ["estado", "Estado"],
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
  const [condicaoSelecionada, setCondicaoSelecionada] = useState("")
  const [incluirValidade, setIncluirValidade] = useState(false)
  const [validadeCarteirinha, setValidadeCarteirinha] = useState("")
  const [carregando, setCarregando] = useState(true)
  const [criando, setCriando] = useState("")
  const [carregandoAnexos, setCarregandoAnexos] = useState("")
  const [atualizando, setAtualizando] = useState("")
  const [excluindo, setExcluindo] = useState("")
  const [abaPorGrupo, setAbaPorGrupo] = useState({})
  const [filtroStatus, setFiltroStatus] = useState("todas")
  const [busca, setBusca] = useState("")
  const [filtroTipo, setFiltroTipo] = useState("todos")
  const [filtroPolo, setFiltroPolo] = useState("todos")
  const [ordenacao, setOrdenacao] = useState("recentes")
  const [filtroAcesso, setFiltroAcesso] = useState("todos")
  const [solicitacoesExclusao, setSolicitacoesExclusao] = useState([])
  const [solicitacaoEntrega, setSolicitacaoEntrega] = useState(null)
  const [solicitacaoArquivamento, setSolicitacaoArquivamento] = useState(null)
  const [solicitacaoEdicao, setSolicitacaoEdicao] = useState(null)
  const [dadosEdicao, setDadosEdicao] = useState({})
  const [gerenciando, setGerenciando] = useState("")
  const [confirmacaoExclusao, setConfirmacaoExclusao] = useState("")
  const [erro, setErro] = useState("")
  const [aviso, setAviso] = useState("")
  const [usuarioId, setUsuarioId] = useState("")
  const [nomeExibicao, setNomeExibicao] = useState("")
  const [nomeExibicaoSalvo, setNomeExibicaoSalvo] = useState("")
  const [salvandoNome, setSalvandoNome] = useState(false)
  const [avisoNome, setAvisoNome] = useState("")
  const [confirmandoNome, setConfirmandoNome] = useState(false)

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
          .select("papel, nome_exibicao")
          .eq("user_id", sessionData.session.user.id)
          .single()
        if (profileError) throw profileError
        if (perfil.papel !== "equipe") {
          window.location.replace("/portal")
          return
        }
        if (ativo) {
          setUsuarioId(sessionData.session.user.id)
          setNomeExibicao(perfil.nome_exibicao || "")
          setNomeExibicaoSalvo(perfil.nome_exibicao || "")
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

  const salvarNomeExibicao = async () => {
    if (!supabase || !usuarioId || nomeExibicaoSalvo) return
    const nome = nomeExibicao.trim()
    if (!nome) {
      setErro("Escreva seu nome antes de salvar.")
      return
    }
    setSalvandoNome(true)
    setAvisoNome("")
    setErro("")
    try {
      const { data: atualizado, error: updateError } = await supabase
        .from("perfis")
        .update({ nome_exibicao: nome })
        .eq("user_id", usuarioId)
        .select("nome_exibicao")
      if (updateError) throw updateError
      if (!atualizado || atualizado.length === 0) {
        throw new Error("Seu nome já foi definido e não pode ser trocado por aqui. Se for muito necessário, peça ao administrador.")
      }
      setNomeExibicao(nome)
      setNomeExibicaoSalvo(nome)
      setConfirmandoNome(false)
      setAvisoNome(`Nome salvo: o histórico passa a mostrar "${nome}".`)
      await carregarSolicitacoes(supabase)
    } catch (error) {
      setErro(error.message || "Não foi possível salvar seu nome.")
    } finally {
      setSalvandoNome(false)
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

      // O link não carrega telefone: o acesso é pelo CPF do titular e o
      // WhatsApp é só contato para envio manual do convite.
      const parametros = new URLSearchParams({
        protocolo: data.protocolo,
        codigo: data.codigo,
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
      setSolicitacoes((atuais) => atuais.map((item) => item.id === solicitacao.id
        ? {
          ...item,
          convite: {
            gerado: true,
            geradoEm: new Date().toISOString(),
            expiraEm: data.expiraEm,
            expirado: false,
            usado: false,
            revogado: false,
          },
        }
        : item))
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
        solicitacao,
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
        const mensagem = await erroDaFuncao(updateError, "Não foi possível atualizar o status.")
        // Backend atual ainda não conhece o status "entregue" (migration
        // pendente): mostrar erro claro em vez de mensagem genérica.
        if (
          status === "entregue" &&
          /inválido|não é permitida|não foi possível/i.test(mensagem)
        ) {
          throw new Error(
            "O status Entregue ainda não está ativo no servidor. Ele passa a funcionar após aplicar a atualização do banco e publicar as funções no lançamento. Nada foi alterado nesta solicitação.",
          )
        }
        throw new Error(mensagem)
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
    const ciptea = solicitacao.tipoCarteirinha === "ciptea"
    setCidsAprovados(solicitacao.cidsAprovados || (ciptea ? "F84" : ""))
    setCondicaoAprovada(solicitacao.condicaoAprovada || (ciptea ? "Transtorno do Espectro Autista (TEA)" : ""))
    const conhecida = CONDICOES_GIRASSOL.find(
      (item) => item.cid === String(solicitacao.cidsAprovados || "").trim().toUpperCase(),
    )
    setCondicaoSelecionada(
      conhecida ? conhecida.cid : solicitacao.cidsAprovados || solicitacao.condicaoAprovada ? "outra" : "",
    )
    setIncluirValidade(Boolean(solicitacao.validadeCarteirinha))
    setValidadeCarteirinha(solicitacao.validadeCarteirinha || "")
    setSolicitacaoAprovacao(solicitacao)
  }

  const aprovarSolicitacao = (solicitacao) => {
    abrirAprovacao(solicitacao)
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
      {
        cidsAprovados,
        condicaoAprovada,
        validadeCarteirinha: incluirValidade ? validadeCarteirinha : null,
      },
    )
    if (sucesso) setSolicitacaoAprovacao(null)
  }

  const gerenciarSolicitacao = async (solicitacao, acao, dados = null) => {
    if (!supabase || gerenciando) return false
    setErro("")
    setAviso("")
    setGerenciando(`${acao}:${solicitacao.id}`)
    try {
      const { data, error: invokeError } = await supabase.functions.invoke(
        "gerenciar-solicitacao-equipe",
        { body: { solicitacaoId: solicitacao.id, acao, dados } },
      )
      if (invokeError) {
        const mensagem = await erroDaFuncao(
          invokeError,
          "Não foi possível concluir a ação.",
        )
        if (/not found|não encontrad|404/i.test(mensagem)) {
          throw new Error(
            "Arquivar e editar pela equipe ainda não estão ativos no servidor. Eles passam a funcionar após aplicar a atualização do banco e publicar as funções no lançamento. Nada foi alterado nesta solicitação.",
          )
        }
        throw new Error(mensagem)
      }
      setAviso(
        acao === "arquivar"
          ? `Solicitação ${solicitacao.protocolo} arquivada. Ela saiu da fila, mas histórico e documentos continuam guardados.`
          : acao === "desarquivar"
            ? `Solicitação ${solicitacao.protocolo} desarquivada e de volta à fila.`
            : `Dados corrigidos e registrados${data?.camposAlterados?.length ? `: ${data.camposAlterados.join(", ")}` : ""}.`,
      )
      try {
        await carregarSolicitacoes(supabase)
      } catch (error) {
        setErro(error.message || "Ação concluída, mas a lista não foi recarregada.")
      }
      return true
    } catch (error) {
      setErro(error.message || "Não foi possível concluir a ação.")
      return false
    } finally {
      setGerenciando("")
    }
  }

  const abrirEdicao = (solicitacao) => {
    const dados = solicitacao.dadosFormulario || {}
    setDadosEdicao({
      nome: dados.nome || solicitacao.nome || "",
      cpf: dados.cpf || "",
      filiacaoPai: dados.filiacaoPai || "",
      filiacaoMae: dados.filiacaoMae || "",
      nascimento: dados.nascimento || "",
      naturalidadeCidade: dados.naturalidadeCidade || "",
      naturalidadeUf: dados.naturalidadeUf || "",
      tipoSanguineo: dados.tipoSanguineo || "",
      responsavelTipo: dados.responsavelTipo || "",
      responsavelOutro: dados.responsavelOutro || "",
      responsavelNome: dados.responsavelNome || "",
      responsavelCpf: dados.responsavelCpf || "",
      whatsappContato: solicitacao.whatsappContato || "",
      telefoneEmergencia: dados.telefoneEmergencia || "",
      cep: dados.cep || "",
      rua: dados.rua || "",
      numero: dados.numero || "",
      semNumero: Boolean(dados.semNumero),
      complemento: dados.complemento || "",
      bairro: dados.bairro || "",
      cidade: dados.cidade || "",
      estado: dados.estado || "",
      poloRetirada: solicitacao.poloRetirada || "",
    })
    setSolicitacaoEdicao(solicitacao)
  }

  const pedirExclusao = (itens) => {
    setConfirmacaoExclusao("")
    setSolicitacoesExclusao(Array.isArray(itens) ? itens : [itens])
  }
  const textoConfirmacaoExclusao = solicitacoesExclusao.length === 1
    ? solicitacoesExclusao[0]?.protocolo
    : "EXCLUIR TUDO"

  const excluirSolicitacoes = async () => {
    if (!supabase || excluindo || solicitacoesExclusao.length === 0 ||
      confirmacaoExclusao.trim() !== textoConfirmacaoExclusao) return
    setErro(""); setAviso(""); setExcluindo("grupo")
    const excluidas = []
    try {
      for (const solicitacao of solicitacoesExclusao) {
        const { data, error: invokeError } = await supabase.functions.invoke(
          "delete-applicant-request", { body: { solicitacaoId: solicitacao.id } })
        if (invokeError) throw new Error(await erroDaFuncao(invokeError, "Não foi possível excluir a solicitação."))
        if (data?.excluida !== true) throw new Error("O serviço não confirmou a exclusão da solicitação.")
        excluidas.push(solicitacao)
      }
      setAviso(excluidas.length === 1
        ? `Solicitação ${excluidas[0].protocolo} e anexos excluídos.`
        : `${excluidas.length} solicitações e anexos excluídos.`)
      setSolicitacoesExclusao([]); setConfirmacaoExclusao("")
    } catch (error) {
      setErro(error.message || "Não foi possível excluir a solicitação.")
      setSolicitacoesExclusao((atuais) => atuais.filter((i) => !excluidas.some((e) => e.id === i.id)))
    } finally {
      if (excluidas.length) setSolicitacoes((atuais) => atuais.filter((i) => !excluidas.some((e) => e.id === i.id)))
      setExcluindo("")
    }
  }

  const acoesPedido = {
    recebida: [{ status: "recusada", label: "Recusar" }],
    em_analise: [{ status: "aprovada", label: "Aprovar" }, { status: "recusada", label: "Recusar" }],
    aprovada: [{ status: "emitida", label: "Marcar emitida" }],
    emitida: [{ status: "disponivel_para_retirada", label: "Marcar disponível para retirada" }],
    disponivel_para_retirada: [{ status: "entregue", label: "Marcar entregue" }],
  }
  const acoesSegundaVia = {
    pendente: [{ status: "em_analise", label: "Iniciar análise" }, { status: "aprovada", label: "Aprovar" }, { status: "recusada", label: "Recusar" }],
    em_analise: [{ status: "aprovada", label: "Aprovar" }, { status: "recusada", label: "Recusar" }],
    aprovada: [{ status: "emitida", label: "Marcar emitida" }],
    emitida: [{ status: "disponivel_para_retirada", label: "Marcar disponível para retirada" }],
    disponivel_para_retirada: [{ status: "entregue", label: "Marcar entregue" }],
  }
  const termoBusca = normalizarBusca(busca)
  const digitosBusca = apenasDigitos(busca)
  const idsComSegundaVia = new Set(segundasVias.map((via) => via.solicitacaoId))
  const solicitacoesVisiveis = solicitacoes
    .filter((solicitacao) => filtroStatus === "arquivadas"
      ? Boolean(solicitacao.arquivadaEm)
      : filtroStatus === "segunda_via"
        ? idsComSegundaVia.has(solicitacao.id)
        : !solicitacao.arquivadaEm &&
          (filtroStatus === "todas" || solicitacao.status === filtroStatus))
    .filter((solicitacao) => filtroTipo === "todos" || solicitacao.tipoCarteirinha === filtroTipo)
    .filter((solicitacao) => filtroPolo === "todos" ||
      solicitacao.poloRetirada === filtroPolo ||
      segundasVias.some((via) => via.solicitacaoId === solicitacao.id &&
        (via.poloRetirada || via.alteracoes?.poloRetirada) === filtroPolo))
    .filter((solicitacao) => filtroAcesso === "todos" ||
      (filtroAcesso === "ativado" ? solicitacao.vinculada : !solicitacao.vinculada))
    .filter((solicitacao) => !termoBusca ||
      normalizarBusca(solicitacao.nome).includes(termoBusca) ||
      normalizarBusca(solicitacao.protocolo).includes(termoBusca) ||
      (digitosBusca.length >= 3 &&
        apenasDigitos(solicitacao.dadosFormulario?.cpf).includes(digitosBusca)))
    .slice()
    .sort((a, b) => {
      if (ordenacao === "antigas") return new Date(a.criadoEm) - new Date(b.criadoEm)
      if (ordenacao === "nome") return String(a.nome || "").localeCompare(String(b.nome || ""), "pt-BR")
      if (ordenacao === "status") {
        const diferenca = (ordemStatus[a.status] ?? 99) - (ordemStatus[b.status] ?? 99)
        return diferenca || new Date(a.criadoEm) - new Date(b.criadoEm)
      }
      return new Date(b.criadoEm) - new Date(a.criadoEm)
    })


  const exportarCsv = () => {
    const escapar = (valor) => `"${String(valor ?? "").replace(/"/g, '""')}"`
    const linhas = [
      ["Nome", "Protocolo", "Tipo", "Status", "Polo de retirada", "Data da solicitação", "Entregue em", "Arquivada em", "Convite", "Acesso ao portal"],
      ...solicitacoesVisiveis.map((solicitacao) => [
        solicitacao.nome || "",
        solicitacao.protocolo || "",
        rotulosTipo[solicitacao.tipoCarteirinha] || solicitacao.tipoCarteirinha || "",
        rotulosStatus[solicitacao.status] || solicitacao.status || "",
        POLOS_RETIRADA.find((polo) => polo.value === solicitacao.poloRetirada)?.nomeCurto || "Não informado",
        formatarDataHora(solicitacao.criadoEm),
        solicitacao.entregueEm ? formatarDataHora(solicitacao.entregueEm) : "",
        solicitacao.arquivadaEm ? formatarDataHora(solicitacao.arquivadaEm) : "",
        seloConvite(solicitacao).texto,
        solicitacao.vinculada ? "Ativado" : "Não ativado",
      ]),
    ]
    const csv = "\uFEFF" + linhas.map((linha) => linha.map(escapar).join(";")).join("\r\n")
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }))
    const link = document.createElement("a")
    link.href = url
    link.download = `fila-solicitacoes-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
    setAviso(`CSV exportado com ${solicitacoesVisiveis.length} solicitação(ões) da lista filtrada (sem CPF).`)
  }

  const exportarExcel = async () => {
    try {
      const XLSX = await import("xlsx")
      const idsVisiveis = new Set(solicitacoesVisiveis.map((solicitacao) => solicitacao.id))
      const viasExportar = segundasVias.filter((via) => idsVisiveis.has(via.solicitacaoId))
      const rotulosMudanca = { numero: "Número de telefone", foto: "Foto", laudo: "Laudo", responsavel: "Dados do responsável", endereco: "Endereço", tipoSanguineo: "Tipo sanguíneo", nascimento: "Data de nascimento", naturalidade: "Naturalidade", outros: "Outro dado (descrever)" }
      const abaSolicitacoes = [
        ["Nome", "Protocolo", "Tipo", "Status", "Polo de retirada", "Data da solicitação", "Entregue em", "Arquivada em", "Convite", "Acesso ao portal"],
        ...solicitacoesVisiveis.map((solicitacao) => [
          solicitacao.nome || "",
          solicitacao.protocolo || "",
          rotulosTipo[solicitacao.tipoCarteirinha] || solicitacao.tipoCarteirinha || "",
          rotulosStatus[solicitacao.status] || solicitacao.status || "",
          POLOS_RETIRADA.find((polo) => polo.value === solicitacao.poloRetirada)?.nomeCurto || "Não informado",
          formatarDataHora(solicitacao.criadoEm),
          solicitacao.entregueEm ? formatarDataHora(solicitacao.entregueEm) : "",
          solicitacao.arquivadaEm ? formatarDataHora(solicitacao.arquivadaEm) : "",
          seloConvite(solicitacao).texto,
          solicitacao.vinculada ? "Ativado" : "Não ativado",
        ]),
      ]
      const abaSegundasVias = [
        ["Protocolo", "Nome", "Tipo", "Status da segunda via", "O que precisa mudar", "Novo WhatsApp", "Novo telefone de emergência", "Polo de retirada", "Solicitada em", "Disponível em", "Entregue em"],
        ...viasExportar.map((via) => {
          const original = solicitacoes.find((sol) => sol.id === via.solicitacaoId)
          const novos = via.alteracoes?.novosDados || {}
          return [
            via.protocolo || "",
            via.nome || original?.nome || "",
            rotulosTipo[via.tipoCarteirinha || original?.tipoCarteirinha] || via.tipoCarteirinha || "",
            rotulosStatus[via.status] || via.status || "",
            (via.alteracoes?.oQueMudar || []).map((m) => rotulosMudanca[m] || m).join(", "),
            novos.whatsappContato ? formatarTelefoneBrasil(novos.whatsappContato) : "",
            novos.telefoneEmergencia ? formatarTelefoneBrasil(novos.telefoneEmergencia) : "",
            POLOS_RETIRADA.find((polo) => polo.value === (via.poloRetirada || via.alteracoes?.poloRetirada || original?.poloRetirada))?.nomeCurto || "Não informado",
            formatarDataHora(via.criadoEm),
            via.disponivelEm ? formatarDataHora(via.disponivelEm) : "",
            via.entregueEm ? formatarDataHora(via.entregueEm) : "",
          ]
        }),
      ]
      const livro = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(livro, XLSX.utils.aoa_to_sheet(abaSolicitacoes), "Solicitações")
      XLSX.utils.book_append_sheet(livro, XLSX.utils.aoa_to_sheet(abaSegundasVias), "Segundas vias")
      XLSX.writeFile(livro, `fila-solicitacoes-${new Date().toISOString().slice(0, 10)}.xlsx`)
      setAviso(`Excel exportado com ${solicitacoesVisiveis.length} solicitação(ões) e ${viasExportar.length} segunda(s) via(s) da lista filtrada (sem CPF).`)
    } catch {
      setErro("Não foi possível gerar o Excel. Tente o CSV ou tente novamente.")
    }
  }


  // Pedidos de segunda via só aparecem no filtro "Segunda via" —
  // nunca soltos abaixo das outras abas (Todas, Recebidas etc.).
  const segundasViasVisiveis = filtroStatus !== "segunda_via" ? [] : segundasVias
    .filter((via) => {
      const original = solicitacoes.find((sol) =>
        sol.id === via.solicitacaoId || sol.protocolo === via.protocolo)
      if (filtroTipo !== "todos" &&
          (via.tipoCarteirinha || original?.tipoCarteirinha) !== filtroTipo) return false
      if (filtroPolo !== "todos" &&
          (via.poloRetirada || via.alteracoes?.poloRetirada || original?.poloRetirada) !== filtroPolo) return false
      if (filtroAcesso !== "todos" && original &&
          (filtroAcesso === "ativado" ? !original.vinculada : original.vinculada)) return false
      if (termoBusca &&
          !normalizarBusca(via.nome || original?.nome).includes(termoBusca) &&
          !normalizarBusca(via.protocolo).includes(termoBusca) &&
          !(digitosBusca.length >= 3 &&
            apenasDigitos(original?.dadosFormulario?.cpf).includes(digitosBusca))) return false
      return true
    })

  const statusAberto = (s) => !s.arquivadaEm && !["entregue", "recusada"].includes(s.status)
  const cpfDe = (s) => apenasDigitos(s.dadosFormulario?.cpf)
  // Mesma pessoa: CPF do titular quando a lista traz os dados do formulário;
  // sem CPF, nome igual + nascimento ou WhatsApp iguais.
  const mesmaPessoa = (a, b) => {
    if (cpfDe(a).length === 11 && cpfDe(b).length === 11) return cpfDe(a) === cpfDe(b)
    const nomeA = normalizarBusca(a.nome)
    if (!nomeA || nomeA !== normalizarBusca(b.nome)) return false
    const nascA = a.dadosFormulario?.nascimento
    const nascB = b.dadosFormulario?.nascimento
    if (nascA && nascB) return nascA === nascB
    const whatsA = apenasDigitos(a.whatsappContato)
    const whatsB = apenasDigitos(b.whatsappContato)
    return whatsA.length >= 10 && whatsA === whatsB
  }
  const chavePessoa = (s) => cpfDe(s).length === 11
    ? `cpf-${cpfDe(s)}`
    : `nome-${normalizarBusca(s.nome)}-${s.dadosFormulario?.nascimento || apenasDigitos(s.whatsappContato)}`
  // Responsável: CPF do responsável; sem ele, nome + telefone normalizados.
  // Telefone sozinho nunca agrupa (pode ser genérico/compartilhado).
  const chaveResponsavel = (s) => {
    const cpfResp = apenasDigitos(s.dadosFormulario?.responsavelCpf)
    if (cpfResp.length === 11) return `resp-cpf-${cpfResp}`
    const nomeResp = normalizarBusca(s.dadosFormulario?.responsavelNome)
    const tel = apenasDigitos(s.whatsappContato)
    if (nomeResp && tel.length >= 10) return `resp-${nomeResp}-${tel}`
    return ""
  }
  const outraAbertaDe = (solicitacao) => solicitacoes.find((outra) =>
    outra.id !== solicitacao.id && statusAberto(outra) && statusAberto(solicitacao) &&
    mesmaPessoa(outra, solicitacao) &&
    outra.tipoCarteirinha !== solicitacao.tipoCarteirinha)

  // Unidades da fila: um card por pessoa (abas por tipo) ou por responsável
  // (abas por criança/tipo); o resto, card individual.
  const unidadesFila = []
  const jaAgrupadas = new Set()
  const abertasVisiveis = solicitacoesVisiveis.filter(statusAberto)
  for (const solicitacao of solicitacoesVisiveis) {
    if (jaAgrupadas.has(solicitacao.id)) continue
    if (statusAberto(solicitacao)) {
      const doTitular = abertasVisiveis.filter((o) => mesmaPessoa(o, solicitacao))
      const tipos = new Set(doTitular.map((o) => o.tipoCarteirinha))
      if (doTitular.length > 1 && tipos.size > 1) {
        doTitular.forEach((o) => jaAgrupadas.add(o.id))
        unidadesFila.push({ chave: `titular-${chavePessoa(solicitacao)}`, conjunta: true, tipoGrupo: "titular", itens: doTitular })
        continue
      }
      const chaveResp = chaveResponsavel(solicitacao)
      if (chaveResp) {
        const doResponsavel = abertasVisiveis.filter((o) =>
          !jaAgrupadas.has(o.id) && chaveResponsavel(o) === chaveResp)
        const titulares = new Set(doResponsavel.map((o) => chavePessoa(o)))
        if (doResponsavel.length > 1 && titulares.size > 1) {
          doResponsavel.forEach((o) => jaAgrupadas.add(o.id))
          unidadesFila.push({ chave: chaveResp, conjunta: true, tipoGrupo: "responsavel", itens: doResponsavel })
          continue
        }
      }
    }
    unidadesFila.push({ chave: solicitacao.id, conjunta: false, itens: [solicitacao] })
  }

  const renderCartaoSolicitacao = (solicitacao, semMoldura = false) => (
        <Card.Root key={solicitacao.id} position="relative" borderWidth={semMoldura ? "0" : undefined} boxShadow={semMoldura ? "none" : undefined} bg={semMoldura ? "transparent" : undefined}>
          <Card.Body>
            <Flex justifyContent="space-between" alignItems="flex-start" gap="3">
              <Flex alignItems="center" gap="2" minW="0">
                <Text fontWeight="bold" overflowWrap="anywhere">{solicitacao.nome || "Solicitante"}</Text>
                <Box
                  as="span"
                  fontSize="xl"
                  lineHeight="1"
                  flexShrink="0"
                  role="img"
                  aria-label={rotulosTipo[solicitacao.tipoCarteirinha] || "Carteirinha"}
                  title={rotulosTipo[solicitacao.tipoCarteirinha] || "Carteirinha"}
                >
                  {solicitacao.tipoCarteirinha === "girassol" ? "🌻" : "🧩"}
                </Box>
              </Flex>
              <Flex gap="1" flexShrink="0">
                <IconButton
                  size="md"
                  variant="ghost"
                  aria-label="Editar dados"
                  title="Editar dados"
                  onClick={() => abrirEdicao(solicitacao)}
                  disabled={excluindo === solicitacao.id || Boolean(gerenciando)}
                >
                  <LuPencil />
                </IconButton>
                <IconButton
                  size="md"
                  variant="ghost"
                  colorPalette={solicitacao.arquivadaEm ? "green" : "gray"}
                  aria-label={solicitacao.arquivadaEm ? "Desarquivar" : "Arquivar"}
                  title={solicitacao.arquivadaEm ? "Desarquivar" : "Arquivar"}
                  onClick={() => setSolicitacaoArquivamento(solicitacao)}
                  loading={gerenciando === `${solicitacao.arquivadaEm ? "desarquivar" : "arquivar"}:${solicitacao.id}`}
                  disabled={excluindo === solicitacao.id}
                >
                  {solicitacao.arquivadaEm ? <LuArchiveRestore /> : <LuArchive />}
                </IconButton>
                <IconButton
                  size="md"
                  variant="ghost"
                  colorPalette="red"
                  aria-label="Excluir solicitação"
                  title="Excluir solicitação"
                  onClick={() => pedirExclusao(solicitacao)}
                  loading={excluindo === solicitacao.id}
                  disabled={
                    atualizando === solicitacao.id ||
                    carregandoAnexos === solicitacao.id ||
                    criando === solicitacao.id
                  }
                >
                  <LuX />
                </IconButton>
              </Flex>
            </Flex>
            <Flex justifyContent="space-between" alignItems="center" gap="4" wrap="wrap" mt="1">
              <Stack gap="1">
                <Text>Protocolo: {solicitacao.protocolo}</Text>
        {outraAbertaDe(solicitacao) && (
          <Text fontSize="sm" fontWeight="semibold" color="purple.700">
            Também tem {outraAbertaDe(solicitacao).tipoCarteirinha === "girassol" ? "🌻 Girassol" : "🧩 CIPTEA"} em aberto (protocolo {outraAbertaDe(solicitacao).protocolo}) — emitir as duas juntas.
          </Text>
        )}
                <Text color="gray.600">
                  Solicitado em {formatarDataHora(solicitacao.criadoEm)}
                </Text>
                {solicitacao.dadosFormulario?.responsavelNome && (
                  <Text color="gray.600">
                    Responsável: {solicitacao.dadosFormulario.responsavelNome}
                  </Text>
                )}
                <Flex gap="2" wrap="wrap">
                  <Box
                    borderWidth="1px"
                    borderColor={`${seloConvite(solicitacao).cor}.300`}
                    bg={`${seloConvite(solicitacao).cor}.50`}
                    color={`${seloConvite(solicitacao).cor}.800`}
                    borderRadius="full"
                    px="2"
                    py="0.5"
                  >
                    <Text fontSize="xs" fontWeight="semibold">
                      {seloConvite(solicitacao).texto}
                    </Text>
                  </Box>
                  <Box
                    borderWidth="1px"
                    borderColor={solicitacao.vinculada ? "green.300" : "gray.300"}
                    bg={solicitacao.vinculada ? "green.50" : "gray.50"}
                    color={solicitacao.vinculada ? "green.800" : "gray.700"}
                    borderRadius="full"
                    px="2"
                    py="0.5"
                  >
                    <Text fontSize="xs" fontWeight="semibold">
                      {solicitacao.vinculada ? "Acesso ativado" : "Acesso não ativado"}
                    </Text>
                  </Box>
                </Flex>
                <Text color="gray.600">
                  WhatsApp: {solicitacao.whatsappContato
                    ? formatarTelefoneBrasil(solicitacao.whatsappContato)
                    : "Não informado (convite entregue presencialmente)"}
                </Text>
                <Text color="gray.600">
                  Polo escolhido: {POLOS_RETIRADA.find(
                    (polo) => polo.value === solicitacao.poloRetirada,
                  )?.nomeCurto || "Não informado"}
                </Text>
                <Text color="gray.600">
                  Status: {rotulosStatus[solicitacao.status] || solicitacao.status}
                </Text>
                {solicitacao.arquivadaEm && (
                  <Box
                    borderWidth="1px"
                    borderColor="gray.300"
                    bg="gray.100"
                    color="gray.800"
                    borderRadius="full"
                    px="2"
                    py="0.5"
                    alignSelf="flex-start"
                  >
                    <Text fontSize="xs" fontWeight="semibold">
                      Arquivada em {formatarDataHora(solicitacao.arquivadaEm)} — fora da fila, histórico e documentos guardados
                    </Text>
                  </Box>
                )}
                {(solicitacao.historicoEquipe || []).slice(0, 3).map((registro, indice) => (
                  <Text key={`${registro.criadoEm}-${indice}`} color="gray.600" fontSize="xs">
                    {registro.acao === "edicao"
                      ? "Editado"
                      : registro.acao === "arquivamento"
                        ? "Arquivado"
                        : "Desarquivado"}
                    {(registro.responsavelNome || registro.responsavelEmail)
                      ? ` por ${registro.responsavelNome || registro.responsavelEmail}`
                      : ""}
                    {` em ${formatarDataHora(registro.criadoEm)}`}
                    {registro.camposAlterados?.length
                      ? ` — campos: ${registro.camposAlterados.join(", ")}`
                      : ""}
                  </Text>
                ))}
                {solicitacao.status === "entregue" && (
                  <Box
                    borderWidth="1px"
                    borderColor="green.300"
                    bg="green.50"
                    color="green.800"
                    borderRadius="full"
                    px="2"
                    py="0.5"
                    alignSelf="flex-start"
                  >
                    <Text fontSize="xs" fontWeight="semibold">
                      Entregue{solicitacao.entregueEm
                        ? ` em ${formatarDataHora(solicitacao.entregueEm)}`
                        : ""}
                    </Text>
                  </Box>
                )}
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
                {!solicitacao.arquivadaEm && !solicitacao.vinculada && (
                  <Button
                    colorPalette="blue"
                    onClick={() => gerarConvite(solicitacao)}
                    loading={criando === solicitacao.id}
                    disabled={excluindo === solicitacao.id}
                  >
                    Gerar convite
                  </Button>
                )}
                {["aprovada", "emitida", "disponivel_para_retirada", "entregue"].includes(solicitacao.status) &&
                  (solicitacao.tipoCarteirinha !== "girassol" ||
                    (solicitacao.cidsAprovados && solicitacao.condicaoAprovada)) && (
                  <Button asChild variant="outline" colorPalette="blue">
                    <Link to={`/carteirinha/${solicitacao.id}`}>
                      Ver carteirinha / imprimir
                    </Link>
                  </Button>
                )}
                {!solicitacao.arquivadaEm &&
                  ["aprovada", "emitida", "disponivel_para_retirada"].includes(solicitacao.status) && (
                    <Button
                      variant="outline"
                      onClick={() => abrirAprovacao(solicitacao)}
                      disabled={excluindo === solicitacao.id}
                    >
                      Editar CID
                    </Button>
                  )}
                {(solicitacao.arquivadaEm ? [] : acoesPedido[solicitacao.status] || []).map((acao) => (
                  <Button
                    key={acao.status}
                    variant={acao.status === "recusada" ? "outline" : "surface"}
                    colorPalette={acao.status === "recusada" ? "red" : "blue"}
                    onClick={() => acao.status === "aprovada"
                      ? aprovarSolicitacao(solicitacao)
                      : acao.status === "entregue"
                        ? setSolicitacaoEntrega(solicitacao)
                        : alterarStatus("solicitacao", solicitacao.id, acao.status)}
                    loading={atualizando === solicitacao.id}
                    disabled={excluindo === solicitacao.id}
                  >
                    {acao.label}
                  </Button>
                ))}
              </Stack>
            </Flex>
          </Card.Body>
        </Card.Root>
  )

  return (
    <Flex minH="100vh" bg="gray.50" justifyContent="center" p={{ base: 4, md: 8 }}>
      <Stack w="full" maxW="4xl" gap="5">
        <Stack gap="2">
          <Flex alignItems="center" justifyContent="flex-end" gap="3" w="full" minW="0">
            {nomeExibicaoSalvo && (
              <Text fontWeight="semibold" textAlign="right" overflowWrap="anywhere" minW="0">
                {nomeExibicaoSalvo}
              </Text>
            )}
            <Button variant="outline" onClick={sair} flexShrink="0">Sair</Button>
          </Flex>
          <Text textStyle="2xl" fontWeight="bold">Fila de solicitações</Text>
          <Text color="gray.600">
            Novas solicitações aparecem automaticamente enquanto esta tela estiver aberta, das mais recentes para as mais antigas. O convite de acesso ao portal é gerado manualmente em cada cartão, quando o solicitante ainda não ativou a conta.
          </Text>
        </Stack>

        {erro && <Text color="red.600" role="alert">{erro}</Text>}
        {aviso && <Text color="green.700" role="status">{aviso}</Text>}
        {carregando && <Text>Carregando pedidos...</Text>}

        {!carregando && supabase && !nomeExibicaoSalvo && (
          <Card.Root borderColor="orange.300" borderWidth="1px">
            <Card.Body>
              <Stack gap="3">
                <Text fontWeight="semibold">Escolha seu nome no sistema</Text>
                <Field.Root>
                  <Field.Label>Nome que aparece no histórico</Field.Label>
                  <Flex gap="2" direction={{ base: "column", sm: "row" }}>
                    <Input
                      value={nomeExibicao}
                      onChange={(evento) => { setNomeExibicao(evento.target.value); setConfirmandoNome(false) }}
                      placeholder="Ex.: Maria Paula Guimarães Costa"
                      maxLength={80}
                      flex="1"
                    />
                    <Button
                      colorPalette="blue"
                      onClick={() => {
                        if (!nomeExibicao.trim()) { setErro("Escreva seu nome antes de salvar."); return }
                        setErro("")
                        setConfirmandoNome(true)
                      }}
                      disabled={salvandoNome}
                    >
                      Salvar nome
                    </Button>
                  </Flex>
                  <Field.HelperText>
                    Você ainda não escolheu um nome: no histórico das solicitações você aparece pelo seu e-mail. Escolha seu nome real. Atenção: depois de salvar, você não consegue trocar o nome sozinho; só pedindo ao administrador. Confira a escrita antes de confirmar.
                  </Field.HelperText>
                </Field.Root>
                {confirmandoNome && (
                  <Stack gap="2" borderWidth="1px" borderColor="orange.300" borderRadius="md" p="3">
                    <Text>
                      Confirmar o nome <strong>"{nomeExibicao.trim()}"</strong>? Depois de salvar, não dá para trocar por aqui.
                    </Text>
                    <Flex gap="2" wrap="wrap">
                      <Button colorPalette="blue" onClick={salvarNomeExibicao} loading={salvandoNome} disabled={salvandoNome}>
                        Confirmar e salvar
                      </Button>
                      <Button variant="outline" onClick={() => setConfirmandoNome(false)} disabled={salvandoNome}>
                        Voltar e corrigir
                      </Button>
                    </Flex>
                  </Stack>
                )}
              </Stack>
            </Card.Body>
          </Card.Root>
        )}
        {avisoNome && <Text color="green.700" role="status">{avisoNome}</Text>}

        {!carregando && supabase && <ArteCarteirinhaEquipe usuarioId={usuarioId} />}

        {convite && (
          <Card.Root borderColor="blue.300" borderWidth="1px">
            <Card.Header>
              <Flex alignItems="flex-start" justifyContent="space-between" gap="2">
                <Card.Title>Convite gerado</Card.Title>
                <IconButton
                  size="sm"
                  variant="ghost"
                  aria-label="Fechar convite gerado"
                  onClick={() => setConvite(null)}
                >
                  <LuX />
                </IconButton>
              </Flex>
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
                {convite.whatsappContato ? (
                  <>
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
                      Envie o convite manualmente para esse número pelo WhatsApp. O número é só contato: o acesso ao portal é pelo CPF do titular.
                    </Text>
                  </>
                ) : (
                  <Text color="gray.600" fontSize="sm">
                    Sem WhatsApp informado: entregue o código e o link presencialmente. O acesso ao portal é pelo CPF do titular.
                  </Text>
                )}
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
              <Flex gap="2" wrap="wrap">
                <Button colorPalette="blue" onClick={copiarMensagem}>
                  Copiar mensagem para envio manual
                </Button>
                <Button variant="outline" onClick={() => setConvite(null)}>
                  Fechar
                </Button>
              </Flex>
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
          <Flex gap="2" wrap={{ base: "nowrap", md: "wrap" }} overflowX={{ base: "auto", md: "visible" }} pb={{ base: "1", md: "0" }} maxW="100%" aria-label="Filtrar solicitações por status">
            {filtrosStatus.map((filtro) => {
              const quantidade = filtro.value === "segunda_via"
                ? segundasVias.length
                : filtro.value === "todas"
                ? solicitacoes.filter((solicitacao) => !solicitacao.arquivadaEm).length
                : filtro.value === "arquivadas"
                  ? solicitacoes.filter((solicitacao) => solicitacao.arquivadaEm).length
                  : solicitacoes.filter((solicitacao) => !solicitacao.arquivadaEm && solicitacao.status === filtro.value).length
              return (
                <Button
                  key={filtro.value}
                  size="sm"
                  flexShrink="0"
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

        {solicitacoes.length > 0 && (
          <Flex gap={{ base: "2", md: "3" }} wrap="wrap" alignItems="flex-end">
            <Field.Root flex={{ base: "1 1 100%", md: "2" }} minW={{ base: "0", md: "220px" }}>
              <Field.Label>Buscar por nome, protocolo ou CPF</Field.Label>
              <Input
                value={busca}
                onChange={(event) => setBusca(event.target.value)}
                placeholder="Ex.: Maria, SM1234 ou 123.456.789-00"
              />
            </Field.Root>
            <Field.Root flex={{ base: "1 1 calc(50% - 4px)", md: "1" }} minW={{ base: "0", md: "160px" }}>
              <Field.Label>Tipo de carteirinha</Field.Label>
              <NativeSelect.Root>
                <NativeSelect.Field
                  value={filtroTipo}
                  onChange={(event) => setFiltroTipo(event.target.value)}
                >
                  <option value="todos">CIPTEA e Girassol</option>
                  <option value="ciptea">CIPTEA</option>
                  <option value="girassol">Girassol</option>
                </NativeSelect.Field>
                <NativeSelect.Indicator />
              </NativeSelect.Root>
            </Field.Root>
            <Field.Root flex={{ base: "1 1 calc(50% - 4px)", md: "1" }} minW={{ base: "0", md: "180px" }}>
              <Field.Label>Polo de retirada</Field.Label>
              <NativeSelect.Root>
                <NativeSelect.Field
                  value={filtroPolo}
                  onChange={(event) => setFiltroPolo(event.target.value)}
                >
                  <option value="todos">Todos os polos</option>
                  {POLOS_RETIRADA.map((polo) => (
                    <option key={polo.value} value={polo.value}>
                      {polo.nomeCurto}
                    </option>
                  ))}
                </NativeSelect.Field>
                <NativeSelect.Indicator />
              </NativeSelect.Root>
            </Field.Root>
            <Field.Root flex={{ base: "1 1 calc(50% - 4px)", md: "1" }} minW={{ base: "0", md: "160px" }}>
              <Field.Label>Acesso ao portal</Field.Label>
              <NativeSelect.Root>
                <NativeSelect.Field
                  value={filtroAcesso}
                  onChange={(event) => setFiltroAcesso(event.target.value)}
                >
                  <option value="todos">Todos</option>
                  <option value="ativado">Acesso ativado</option>
                  <option value="pendente">Convite pendente</option>
                </NativeSelect.Field>
                <NativeSelect.Indicator />
              </NativeSelect.Root>
            </Field.Root>
            <Field.Root flex={{ base: "1 1 calc(50% - 4px)", md: "1" }} minW={{ base: "0", md: "180px" }} maxW={{ base: "calc(50% - 4px)", md: "none" }}>
              <Field.Label>Ordenar por</Field.Label>
              <NativeSelect.Root>
                <NativeSelect.Field
                  value={ordenacao}
                  onChange={(event) => setOrdenacao(event.target.value)}
                >
                  <option value="recentes">Mais recentes primeiro</option>
                  <option value="antigas">Mais antigas primeiro</option>
                  <option value="status">Status (fila de trabalho)</option>
                  <option value="nome">Nome (A–Z)</option>
                </NativeSelect.Field>
                <NativeSelect.Indicator />
              </NativeSelect.Root>
            </Field.Root>
          </Flex>
        )}

        {solicitacoes.length > 0 && (
          <Flex justifyContent="space-between" alignItems="center" gap="3" wrap="wrap">
            <Text color="gray.600" fontSize="sm" role="status">
              {filtroStatus === "segunda_via"
                ? `Mostrando ${segundasViasVisiveis.length} de ${segundasVias.length} pedido(s) de segunda via.`
                : `Mostrando ${solicitacoesVisiveis.length} de ${solicitacoes.length} solicitação(ões).`}
            </Text>
            <Flex gap="1" wrap="wrap">
              <Button
                size="sm"
                variant="ghost"
                onClick={exportarCsv}
                disabled={solicitacoesVisiveis.length === 0}
              >
                Exportar CSV
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={exportarExcel}
                disabled={solicitacoesVisiveis.length === 0}
              >
                Exportar Excel (com segundas vias)
              </Button>
            </Flex>
          </Flex>
        )}

        {solicitacoes.length > 0 && filtroStatus !== "segunda_via" && solicitacoesVisiveis.length === 0 && (
          <Text color="gray.600">
            Nenhuma solicitação encontrada com esses filtros. Limpe a busca ou troque o status, o tipo ou o polo.
          </Text>
        )}

        {filtroStatus !== "segunda_via" && unidadesFila.map((unidade) => {
          if (!unidade.conjunta) return renderCartaoSolicitacao(unidade.itens[0])
          const ativa = unidade.itens.find((i) => i.id === abaPorGrupo[unidade.chave]) || unidade.itens[0]
          const nomeResponsavel = unidade.itens[0].dadosFormulario?.responsavelNome
          return (
            <Card.Root key={unidade.chave} borderWidth="3px" borderColor="purple.500" bg="purple.50" boxShadow="md" overflow="hidden">
              <Box bg="purple.600" color="white" px="4" py="3">
                <Flex justifyContent="space-between" alignItems="flex-start" gap="3">
                <Box>
                <Text fontWeight="bold" fontSize="md">
                  🌻 + 🧩 {unidade.tipoGrupo === "titular"
                    ? "Duas carteirinhas da mesma pessoa — emitir juntas em sequência"
                    : "Mesmo responsável, mais de um solicitante — emitir e buscar juntas"}
                </Text>
                <Text fontSize="sm">
                  {unidade.tipoGrupo === "titular"
                    ? `${unidade.itens[0].nome} · Girassol e CIPTEA em aberto, para buscar ambas de uma vez.`
                    : `Responsável: ${nomeResponsavel || "não informado"} · ${unidade.itens.length} carteirinhas em aberto, para vir uma vez só.`}
                </Text>
                </Box>
                <Button size="sm" variant="outline" colorPalette="red" bg="white" flexShrink="0"
                  onClick={() => pedirExclusao(unidade.itens)}>
                  Excluir tudo
                </Button>
                </Flex>
              </Box>
              <Flex role="tablist" aria-label="Carteirinhas deste card" gap="0" wrap="wrap" bg="purple.100">
                {unidade.itens.map((item) => (
                  <Flex key={item.id} flex="1 1 180px" minW="0" alignItems="stretch" position="relative">
                  <Button
                    role="tab"
                    aria-selected={ativa.id === item.id}
                    flex="1"
                    minW="0"
                    h="auto"
                    py="2"
                    whiteSpace="normal"
                    textAlign="center"
                    lineHeight="1.3"
                    borderRadius="0"
                    variant={ativa.id === item.id ? "solid" : "ghost"}
                    colorPalette="purple"
                    onClick={() => setAbaPorGrupo((atuais) => ({ ...atuais, [unidade.chave]: item.id }))}
                  >
                    {item.tipoCarteirinha === "girassol" ? "🌻 Girassol" : "🧩 CIPTEA"}
                    {unidade.tipoGrupo === "responsavel" ? ` — ${item.nome}` : ""}
                  </Button>
                  </Flex>
                ))}
              </Flex>
              {renderCartaoSolicitacao(ativa, true)}
            </Card.Root>
          )
        })}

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
                    <Flex direction={{ base: "column", xl: "row" }} gap="5" align="start">
                      <Stack w={{ base: "full", xl: "320px" }} flexShrink="0" gap="2">
                        <Text fontWeight="semibold">Dados informados no formulário</Text>
                        {(() => {
                          const sol = anexosAbertos.solicitacao || {}
                          const dados = sol.dadosFormulario || {}
                          const linhas = [
                            ["Tipo", rotulosTipo[sol.tipoCarteirinha]],
                            ["Nome do titular", dados.nome || sol.nome],
                            ["CPF do titular", dados.cpf],
                            ["Data de nascimento", formatarData(dados.nascimento)],
                            ["Filiação", dados.filiacao],
                            ["Naturalidade", [dados.naturalidadeCidade, dados.naturalidadeUf].filter(Boolean).join(" - ")],
                            ["Tipo sanguíneo", dados.tipoSanguineo],
                            ["Responsável", dados.responsavelNome],
                            ["Vínculo", dados.responsavelTipo === "Outro" ? dados.responsavelOutro : dados.responsavelTipo],
                            ["CPF do responsável", dados.responsavelCpf],
                            ["Telefone de emergência", dados.telefoneEmergencia],
                            ["WhatsApp", sol.whatsappContato ? formatarTelefoneBrasil(sol.whatsappContato) : "Não informado"],
                            ["Endereço", [
                              dados.rua && `${dados.rua}${dados.semNumero ? ", S/N" : dados.numero ? `, ${dados.numero}` : ""}`,
                              dados.complemento,
                              dados.bairro,
                              [dados.cidade, dados.estado].filter(Boolean).join(" - "),
                              dados.cep,
                            ].filter(Boolean).join(", ")],
                            ["Polo de retirada", POLOS_RETIRADA.find((polo) => polo.value === sol.poloRetirada)?.label],
                            ["Status", rotulosStatus[sol.status] || sol.status],
                            ["Solicitado em", formatarDataHora(sol.criadoEm)],
                          ].filter(([, valor]) => valor)
                          return (
                            <>
                              {linhas.map(([rotulo, valor]) => (
                                <Text key={rotulo} fontSize="sm" overflowWrap="anywhere">
                                  <strong>{rotulo}:</strong> {valor}
                                </Text>
                              ))}
                              {!sol.dadosFormulario && (
                                <Text color="gray.600" fontSize="sm">
                                  Os dados completos do formulário aparecem aqui após a
                                  atualização da função da equipe no Supabase; por enquanto,
                                  confira nome, tipo, polo e WhatsApp acima.
                                </Text>
                              )}
                            </>
                          )
                        })()}
                      </Stack>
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
                      ? `Aprovar carteirinha ${solicitacaoAprovacao?.tipoCarteirinha === "ciptea" ? "CIPTEA" : "Girassol"}`
                      : `Dados aprovados da carteirinha ${solicitacaoAprovacao?.tipoCarteirinha === "ciptea" ? "CIPTEA" : "Girassol"}`}
                  </Dialog.Title>
                </Dialog.Header>
                <Dialog.Body>
                  <Stack gap="4">
                    <Text color="gray.600">
                      Após conferir o laudo, informe os CID(s) e a condição que
                      devem aparecer na carteirinha.
                    </Text>
                    {solicitacaoAprovacao?.tipoCarteirinha === "ciptea" ? (
                      <Field.Root>
                        <Field.Label>CID conforme o laudo</Field.Label>
                        <NativeSelect.Root>
                          <NativeSelect.Field
                            value={cidsAprovados}
                            onChange={(event) => setCidsAprovados(event.target.value)}
                            aria-label="Selecionar CID da carteirinha CIPTEA"
                          >
                            {CIDS_CIPTEA.map((item) => (
                              <option key={item.cid} value={item.cid}>
                                CID {item.cid} — {item.descricao}
                              </option>
                            ))}
                          </NativeSelect.Field>
                          <NativeSelect.Indicator />
                        </NativeSelect.Root>
                        <Text color="gray.600" fontSize="sm">
                          Escolha o F84, a variação dele ou o 6A02 da CID-11, exatamente como está no laudo. É esse CID que sai impresso na carteirinha.
                        </Text>
                      </Field.Root>
                    ) : (
                    <>
                    <Field.Root>
                      <Field.Label>Condição conforme o laudo</Field.Label>
                      <NativeSelect.Root>
                        <NativeSelect.Field
                          value={condicaoSelecionada}
                          onChange={(event) => {
                            const valor = event.target.value
                            setCondicaoSelecionada(valor)
                            const item = CONDICOES_GIRASSOL.find((opcao) => opcao.cid === valor)
                            if (item) {
                              setCidsAprovados(item.cid)
                              setCondicaoAprovada(item.descricao)
                            } else if (valor === "outra") {
                              setCidsAprovados("")
                              setCondicaoAprovada("")
                            }
                          }}
                          aria-label="Selecionar condição da carteirinha Girassol"
                        >
                          <option value="" disabled>Selecione a condição</option>
                          {CONDICOES_GIRASSOL.map((item) => (
                            <option key={item.cid} value={item.cid}>
                              {item.condicao} — CID {item.cid}
                            </option>
                          ))}
                          <option value="outra">Outra condição</option>
                        </NativeSelect.Field>
                        <NativeSelect.Indicator />
                      </NativeSelect.Root>
                      <Text color="gray.600" fontSize="sm">
                        Atalho de preenchimento, não é lista fechada: se a condição do laudo não estiver aqui, escolha “Outra condição”.
                      </Text>
                    </Field.Root>
                    {condicaoSelecionada && (
                      <>
                        <Field.Root>
                          <Field.Label>{condicaoSelecionada === "outra" ? "CID(s) da outra condição" : "CID(s) aprovado(s)"}</Field.Label>
                          <Input
                            value={cidsAprovados}
                            onChange={(event) => setCidsAprovados(event.target.value)}
                            maxLength={120}
                            placeholder="Ex.: F84.0, F90.0"
                            required
                          />
                        </Field.Root>
                        <Field.Root>
                          <Field.Label>{condicaoSelecionada === "outra" ? "Descrição da outra condição" : "Descrição do diagnóstico na carteirinha"}</Field.Label>
                          <Input
                            value={condicaoAprovada}
                            onChange={(event) => setCondicaoAprovada(event.target.value)}
                            maxLength={160}
                            placeholder="Descrição conforme o laudo"
                            required
                          />
                          <Text color="gray.600" fontSize="sm">
                            Preenchido automaticamente ao selecionar; ajuste se o laudo trouxer subcódigo ou descrição diferente.
                          </Text>
                        </Field.Root>
                      </>
                    )}
                    </>
                    )}
                    <Checkbox.Root
                      checked={incluirValidade}
                      onCheckedChange={(detalhes) => setIncluirValidade(Boolean(detalhes.checked))}
                    >
                      <Checkbox.HiddenInput />
                      <Checkbox.Control />
                      <Checkbox.Label>Incluir validade nesta carteirinha</Checkbox.Label>
                    </Checkbox.Root>
                    {incluirValidade && (
                      <Field.Root>
                        <Field.Label>Validade da carteirinha</Field.Label>
                        <Input
                          type="date"
                          value={validadeCarteirinha}
                          onChange={(event) => setValidadeCarteirinha(event.target.value)}
                          required
                        />
                        <Text color="gray.600" fontSize="sm">
                          A data aparece na frente da carteirinha. Desligado, a carteirinha sai sem validade.
                        </Text>
                      </Field.Root>
                    )}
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
                    disabled={!cidsAprovados.trim() || !condicaoAprovada.trim() || (incluirValidade && !validadeCarteirinha)}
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

        <Dialog.Root
          open={Boolean(solicitacaoEntrega)}
          onOpenChange={(details) => {
            if (!details.open) setSolicitacaoEntrega(null)
          }}
        >
          <Portal>
            <Dialog.Backdrop />
            <Dialog.Positioner>
              <Dialog.Content mx="4" maxW="lg">
                <Dialog.Header>
                  <Dialog.Title>Marcar carteirinha como entregue?</Dialog.Title>
                </Dialog.Header>
                <Dialog.Body>
                  <Text>
                    Confirme somente se a carteirinha de{" "}
                    <strong>{solicitacaoEntrega?.nome || "solicitante"}</strong>{" "}
                    (protocolo <strong>{solicitacaoEntrega?.protocolo}</strong>)
                    já foi retirada no polo. A data e a pessoa da equipe que
                    marcou ficam registradas, e a solicitação sai da fila de
                    retirada.
                  </Text>
                </Dialog.Body>
                <Dialog.Footer>
                  <Button variant="outline" onClick={() => setSolicitacaoEntrega(null)}>
                    Cancelar
                  </Button>
                  <Button
                    colorPalette="green"
                    loading={atualizando === solicitacaoEntrega?.id}
                    onClick={async () => {
                      const sucesso = await alterarStatus(
                        "solicitacao",
                        solicitacaoEntrega.id,
                        "entregue",
                      )
                      if (sucesso) setSolicitacaoEntrega(null)
                    }}
                  >
                    Confirmar entrega
                  </Button>
                </Dialog.Footer>
              </Dialog.Content>
            </Dialog.Positioner>
          </Portal>
        </Dialog.Root>

        <Dialog.Root
          open={solicitacoesExclusao.length > 0}
          onOpenChange={(details) => {
            if (!details.open && !excluindo) {
              setSolicitacoesExclusao([])
              setConfirmacaoExclusao("")
            }
          }}
        >
          <Portal>
            <Dialog.Backdrop />
            <Dialog.Positioner>
              <Dialog.Content mx="4" maxW="lg">
                <Dialog.Header>
                  <Dialog.Title>
                    {solicitacoesExclusao.length === 1
                      ? "Excluir solicitação permanentemente?"
                      : `Excluir ${solicitacoesExclusao.length} solicitações permanentemente?`}
                  </Dialog.Title>
                </Dialog.Header>
                <Dialog.Body>
                  <Stack gap="3">
                    <Text>
                      {solicitacoesExclusao.length === 1 ? (
                        <>A solicitação <strong>{solicitacoesExclusao[0]?.protocolo}</strong> de{" "}
                        <strong>{solicitacoesExclusao[0]?.nome || "solicitante"}</strong> será
                        excluída</>
                      ) : (
                        <>Serão excluídas: {solicitacoesExclusao.map((i) =>
                          `${i.tipoCarteirinha === "girassol" ? "🌻 Girassol" : "🧩 CIPTEA"} ${i.protocolo} (${i.nome})`).join("; ")}</>
                      )}{" "}
                      junto com o laudo, a foto, os convites e as segundas vias
                      relacionados. A conta de acesso do solicitante não será apagada.
                      Esta ação não pode ser desfeita. Se for só para tirar da fila,
                      cancele e use Arquivar: histórico e documentos continuam guardados.
                    </Text>
                    <Field.Root>
                      <Field.Label>
                        Para confirmar, digite {textoConfirmacaoExclusao}
                      </Field.Label>
                      <Input
                        value={confirmacaoExclusao}
                        onChange={(event) => setConfirmacaoExclusao(event.target.value)}
                        placeholder={textoConfirmacaoExclusao}
                        autoComplete="off"
                      />
                    </Field.Root>
                  </Stack>
                </Dialog.Body>
                <Dialog.Footer>
                  <Button
                    variant="outline"
                    disabled={Boolean(excluindo)}
                    onClick={() => {
                      setSolicitacoesExclusao([])
                      setConfirmacaoExclusao("")
                    }}
                  >
                    Cancelar
                  </Button>
                  <Button
                    colorPalette="red"
                    loading={Boolean(excluindo)}
                    disabled={confirmacaoExclusao.trim() !== textoConfirmacaoExclusao}
                    onClick={excluirSolicitacoes}
                  >
                    Excluir permanentemente
                  </Button>
                </Dialog.Footer>
              </Dialog.Content>
            </Dialog.Positioner>
          </Portal>
        </Dialog.Root>


        <Dialog.Root
          open={Boolean(solicitacaoArquivamento)}
          onOpenChange={(details) => {
            if (!details.open && !gerenciando) setSolicitacaoArquivamento(null)
          }}
        >
          <Portal>
            <Dialog.Backdrop />
            <Dialog.Positioner>
              <Dialog.Content mx="4" maxW="lg">
                <Dialog.Header>
                  <Dialog.Title>
                    {solicitacaoArquivamento?.arquivadaEm
                      ? "Desarquivar solicitação?"
                      : "Arquivar solicitação?"}
                  </Dialog.Title>
                </Dialog.Header>
                <Dialog.Body>
                  <Text>
                    {solicitacaoArquivamento?.arquivadaEm ? (
                      <>
                        A solicitação <strong>{solicitacaoArquivamento?.protocolo}</strong> de{" "}
                        <strong>{solicitacaoArquivamento?.nome || "solicitante"}</strong> volta
                        para a fila, no mesmo status em que estava.
                      </>
                    ) : (
                      <>
                        A solicitação <strong>{solicitacaoArquivamento?.protocolo}</strong> de{" "}
                        <strong>{solicitacaoArquivamento?.nome || "solicitante"}</strong> sai da
                        fila do dia a dia, mas o histórico, o laudo e a foto continuam
                        guardados. Ela fica no filtro Arquivadas e pode ser desarquivada
                        quando precisar. Nada é apagado.
                      </>
                    )}
                  </Text>
                </Dialog.Body>
                <Dialog.Footer>
                  <Button
                    variant="outline"
                    disabled={Boolean(gerenciando)}
                    onClick={() => setSolicitacaoArquivamento(null)}
                  >
                    Cancelar
                  </Button>
                  <Button
                    colorPalette={solicitacaoArquivamento?.arquivadaEm ? "green" : "gray"}
                    loading={Boolean(gerenciando)}
                    onClick={async () => {
                      const sucesso = await gerenciarSolicitacao(
                        solicitacaoArquivamento,
                        solicitacaoArquivamento.arquivadaEm ? "desarquivar" : "arquivar",
                      )
                      if (sucesso) setSolicitacaoArquivamento(null)
                    }}
                  >
                    {solicitacaoArquivamento?.arquivadaEm ? "Desarquivar" : "Arquivar"}
                  </Button>
                </Dialog.Footer>
              </Dialog.Content>
            </Dialog.Positioner>
          </Portal>
        </Dialog.Root>

        <Dialog.Root
          open={Boolean(solicitacaoEdicao)}
          onOpenChange={(details) => {
            if (!details.open && !gerenciando) setSolicitacaoEdicao(null)
          }}
        >
          <Portal>
            <Dialog.Backdrop />
            <Dialog.Positioner>
              <Dialog.Content mx="4" maxW="3xl" maxH="90vh">
                <Dialog.Header>
                  <Stack gap="1">
                    <Dialog.Title>Editar dados da solicitação</Dialog.Title>
                    <Text color="gray.600" fontSize="sm">
                      Protocolo {solicitacaoEdicao?.protocolo}. Corrija só o que a pessoa
                      errou, sem ela precisar refazer tudo. Ao salvar, fica registrado
                      quem editou, quando e quais campos mudaram.
                    </Text>
                  </Stack>
                </Dialog.Header>
                <Dialog.Body overflowY="auto">
                  <Flex gap="3" wrap="wrap">
                    {camposEdicaoEquipe.map(([campo, rotulo, tipo]) => (
                      <Field.Root
                        key={campo}
                        flex={{ base: "1 1 100%", md: "1 1 calc(50% - 6px)" }}
                        minW="0"
                      >
                        <Field.Label>{rotulo}</Field.Label>
                        <Input
                          type={tipo || "text"}
                          value={dadosEdicao[campo] || ""}
                          disabled={campo === "numero" && dadosEdicao.semNumero}
                          onChange={(event) => setDadosEdicao((atuais) => ({
                            ...atuais,
                            [campo]: event.target.value,
                          }))}
                        />
                      </Field.Root>
                    ))}
                    <Field.Root flex={{ base: "1 1 100%", md: "1 1 calc(50% - 6px)" }} minW="0">
                      <Field.Label>Vínculo do responsável</Field.Label>
                      <NativeSelect.Root>
                        <NativeSelect.Field
                          value={dadosEdicao.responsavelTipo || ""}
                          onChange={(event) => setDadosEdicao((atuais) => ({
                            ...atuais,
                            responsavelTipo: event.target.value,
                          }))}
                        >
                          <option value="">Selecione</option>
                          <option value="Pai">Pai</option>
                          <option value="Mãe">Mãe</option>
                          <option value="Outro">Outro</option>
                        </NativeSelect.Field>
                        <NativeSelect.Indicator />
                      </NativeSelect.Root>
                    </Field.Root>
                    {dadosEdicao.responsavelTipo === "Outro" && (
                      <Field.Root flex={{ base: "1 1 100%", md: "1 1 calc(50% - 6px)" }} minW="0">
                        <Field.Label>Qual é o vínculo?</Field.Label>
                        <Input
                          value={dadosEdicao.responsavelOutro || ""}
                          onChange={(event) => setDadosEdicao((atuais) => ({
                            ...atuais,
                            responsavelOutro: event.target.value,
                          }))}
                        />
                      </Field.Root>
                    )}
                    <Field.Root flex={{ base: "1 1 100%", md: "1 1 calc(50% - 6px)" }} minW="0">
                      <Field.Label>Polo de retirada</Field.Label>
                      <NativeSelect.Root>
                        <NativeSelect.Field
                          value={dadosEdicao.poloRetirada || ""}
                          onChange={(event) => setDadosEdicao((atuais) => ({
                            ...atuais,
                            poloRetirada: event.target.value,
                          }))}
                        >
                          <option value="">Selecione</option>
                          {POLOS_RETIRADA.map((polo) => (
                            <option key={polo.value} value={polo.value}>
                              {polo.nomeCurto}
                            </option>
                          ))}
                        </NativeSelect.Field>
                        <NativeSelect.Indicator />
                      </NativeSelect.Root>
                    </Field.Root>
                    <Checkbox.Root
                      checked={Boolean(dadosEdicao.semNumero)}
                      onCheckedChange={(detalhes) => setDadosEdicao((atuais) => ({
                        ...atuais,
                        semNumero: Boolean(detalhes.checked),
                        numero: detalhes.checked ? "" : atuais.numero,
                      }))}
                    >
                      <Checkbox.HiddenInput />
                      <Checkbox.Control />
                      <Checkbox.Label>Endereço sem número</Checkbox.Label>
                    </Checkbox.Root>
                  </Flex>
                </Dialog.Body>
                <Dialog.Footer>
                  <Button
                    variant="outline"
                    disabled={Boolean(gerenciando)}
                    onClick={() => setSolicitacaoEdicao(null)}
                  >
                    Cancelar
                  </Button>
                  <Button
                    colorPalette="blue"
                    loading={gerenciando === `editar:${solicitacaoEdicao?.id}`}
                    onClick={async () => {
                      const sucesso = await gerenciarSolicitacao(
                        solicitacaoEdicao,
                        "editar",
                        dadosEdicao,
                      )
                      if (sucesso) setSolicitacaoEdicao(null)
                    }}
                  >
                    Salvar correção
                  </Button>
                </Dialog.Footer>
              </Dialog.Content>
            </Dialog.Positioner>
          </Portal>
        </Dialog.Root>

        {filtroStatus === "segunda_via" && segundasViasVisiveis.length === 0 && (
          <Text color="gray.600">
            Nenhum pedido de segunda via encontrado com esses filtros.
          </Text>
        )}

        {segundasViasVisiveis.length > 0 && (
          <Stack gap="3">
            <Text textStyle="xl" fontWeight="bold">Pedidos de segunda via</Text>
            {segundasViasVisiveis.slice().sort((a, b) => {
              const concluida = (via) => ["entregue", "recusada"].includes(via.status) ? 1 : 0
              return concluida(a) - concluida(b) ||
                new Date(b.criadoEm) - new Date(a.criadoEm)
            }).map((via) => {
              const original = solicitacoes.find((sol) =>
                sol.id === via.solicitacaoId || sol.protocolo === via.protocolo)
              const rotulosMudanca = { numero: "Número de telefone", foto: "Foto", laudo: "Laudo", responsavel: "Dados do responsável", endereco: "Endereço", tipoSanguineo: "Tipo sanguíneo", nascimento: "Data de nascimento", naturalidade: "Naturalidade", outros: "Outro dado (descrever)" }
              const mudancas = via.alteracoes?.oQueMudar || []
              const novos = via.alteracoes?.novosDados || {}
              return (
              <Card.Root key={via.id}>
                <Card.Body>
                  <Flex justifyContent="space-between" alignItems="center" gap="4" wrap="wrap">
                    <Stack gap="1">
                      <Text fontWeight="bold">
                        {(via.tipoCarteirinha || original?.tipoCarteirinha) === "ciptea" ? "🧩 CIPTEA" : "🌻 Girassol"}
                        {" · "}{via.nome || original?.nome || "Solicitante"}
                      </Text>
                      <Text>Protocolo: {via.protocolo}</Text>
                      <Text>Status da segunda via: {rotulosStatus[via.status] || via.status}</Text>
                      {mudancas.length > 0 ? (
                        <Text color="gray.700">
                          <strong>O que precisa mudar:</strong> {mudancas.map((m) => rotulosMudanca[m] || m).join(", ")}
                        </Text>
                      ) : (
                        <Text color="gray.600">
                          Pedido sem alterações informadas (só reemissão) ou alterações ainda não carregadas do servidor.
                        </Text>
                      )}
                      {novos.telefoneEmergencia && <Text color="gray.700">Novo telefone de emergência: {formatarTelefoneBrasil(novos.telefoneEmergencia)}</Text>}
                      {novos.whatsappContato && <Text color="gray.700">Novo WhatsApp: {formatarTelefoneBrasil(novos.whatsappContato)}</Text>}
                      {novos.novaFoto && <Text color="gray.700">Nova foto informada: {novos.novaFoto}</Text>}
                      {novos.novoLaudo && <Text color="gray.700">Novo laudo informado: {novos.novoLaudo}</Text>}
                      {novos.responsavelNome && <Text color="gray.700">Novo nome do responsável: {novos.responsavelNome}</Text>}
                      {novos.responsavelCpf && <Text color="gray.700">Novo CPF do responsável: {novos.responsavelCpf}</Text>}
                      {(novos.rua || novos.cep) && (
                        <Text color="gray.700">
                          Novo endereço: {[novos.rua, novos.semNumero ? "S/N" : novos.numero, novos.complemento, novos.bairro, novos.cidade && `${novos.cidade}/${novos.estado || ""}`, novos.cep && `CEP ${novos.cep}`].filter(Boolean).join(", ")}
                        </Text>
                      )}
                      {novos.tipoSanguineo && <Text color="gray.700">Novo tipo sanguíneo: {novos.tipoSanguineo}</Text>}
                      {novos.nascimento && <Text color="gray.700">Nova data de nascimento: {formatarData(novos.nascimento)}</Text>}
                      {(novos.naturalidadeCidade || novos.naturalidadeUf) && (
                        <Text color="gray.700">Nova naturalidade: {[novos.naturalidadeCidade, novos.naturalidadeUf].filter(Boolean).join("/")}</Text>
                      )}
                      {novos.outrosDados && <Text color="gray.700">Descrição: {novos.outrosDados}</Text>}
                      <Text color="gray.700">
                        Polo de retirada da segunda via: {POLOS_RETIRADA.find(
                          (polo) => polo.value === (via.poloRetirada || via.alteracoes?.poloRetirada || original?.poloRetirada),
                        )?.label || "Não informado"}
                      </Text>
                      <Text color="gray.600">
                        Solicitada em {new Intl.DateTimeFormat("pt-BR", {
                          dateStyle: "long",
                          timeStyle: "short",
                        }).format(new Date(via.criadoEm))}
                      </Text>
                      {via.disponivelEm && (
                        <Text color="gray.600">
                          Disponível para retirada em {formatarDataHora(via.disponivelEm)}
                        </Text>
                      )}
                      {via.entregueEm && (
                        <Text color="gray.600">
                          Entregue em {formatarDataHora(via.entregueEm)}
                        </Text>
                      )}
                    </Stack>
                    <Stack direction={{ base: "column", sm: "row" }} wrap="wrap">
                      {original && (
                        <Button variant="outline" onClick={() => abrirAnexos(original)}
                          loading={carregandoAnexos === original.id}>
                          Ver documentos
                        </Button>
                      )}
                      {original && (
                        <Button asChild variant="outline" colorPalette="blue">
                          <Link to={`/carteirinha/${original.id}`}>Ver carteirinha / imprimir</Link>
                        </Button>
                      )}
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
              )
            })}
          </Stack>
        )}
      </Stack>
    </Flex>
  )
}

export default ConvitesEquipe
