import CarteirinhaPreview from "./CarteirinhaPreview"
import { Box, Button, Card, createListCollection, NativeSelect, Checkbox, Dialog, For, Field, FileUpload, HStack, Input, Portal, RadioCard, Stack, Select, Steps, SkipNavLink, Text, Flex } from '@chakra-ui/react'
import { LuCamera, LuFileImage, LuX } from "react-icons/lu"
import { HiUpload } from "react-icons/hi"
import { IMaskInput } from 'react-imask'
import { useState, useEffect, useRef } from 'react'
import './mascaras.css'
import { Link, useNavigate } from "react-router-dom"
import { RiCustomerService2Fill } from "react-icons/ri";
import { RiServiceLine } from "react-icons/ri";
import { HiDotsCircleHorizontal } from "react-icons/hi";
import { FaIdCard } from "react-icons/fa";
import { ImHome } from "react-icons/im";
import { enviarSolicitacao } from "../lib/solicitacoes"
import { normalizarTelefoneBrasil } from "../lib/telefone"
import { POLOS_RETIRADA } from "../lib/polosRetirada"
import { getSupabaseClient } from "../lib/supabase"
import { pedirConviteWhatsApp } from "../lib/contatoEquipe"
import {
  apagarDadosResponsavel,
  consumirRepetirDadosResponsavel,
  lerDadosResponsavel,
  salvarDadosResponsavel,
  VALIDADE_DADOS_RESPONSAVEL_DIAS,
} from "../lib/dadosResponsavel"
import { normalizarCpf } from "../../supabase/functions/_shared/cpf.ts"

const items = [
  { value: "1", title: "Pai" },
  { value: "2", title: "Mãe" },
  { value: "3", title: "Outro" },
]

const tipagem = createListCollection({
  items: [
    { label: "A-", value: "A-" },
    { label: "A+", value: "A+" },
    { label: "B-", value: "B-" },
    { label: "B+", value: "B+" },
    { label: "AB-", value: "AB-" },
    { label: "AB+", value: "AB+" },
    { label: "O-", value: "O-" },
    { label: "O+", value: "O+" },
  ],
})

const steps = [
  { title: "Identificação" },
  { title: "Responsável" },
  { title: "Endereço" },
  { title: "Anexos" },
  { title: "Conferência" },
]

const formularioVazio = {
  nome: "",
  cpf: "",
  filiacaoPai: "",
  filiacaoMae: "",
  filiacoes: [{ vinculo: "", nome: "" }],
  nascimento: "",
  naturalidadeUf: "",
  naturalidadeCidade: "",
  responsavelTipo: "",
  responsavelOutro: "",
  responsavelNome: "",
  responsavelCpf: "",
  whatsappContato: "",
  tipoSanguineo: "",
  telefoneEmergencia: "",
  cep: "",
  rua: "",
  numero: "",
  semNumero: false,
  complemento: "",
  bairro: "",
  cidade: "",
  estado: "",
  poloRetirada: "",
}

const CHAVE_RASCUNHO = (tipo) => `evite-filas-rascunho-${tipo || "carteirinha"}`
const VALIDADE_RASCUNHO_MS = 7 * 24 * 60 * 60 * 1000

function lerRascunho(tipo) {
  try {
    const bruto = localStorage.getItem(CHAVE_RASCUNHO(tipo))
    if (!bruto) return null
    const rascunho = JSON.parse(bruto)
    if (
      !rascunho ||
      typeof rascunho !== "object" ||
      !rascunho.formData ||
      typeof rascunho.formData !== "object" ||
      Date.now() - Number(rascunho.salvoEm || 0) > VALIDADE_RASCUNHO_MS
    ) {
      localStorage.removeItem(CHAVE_RASCUNHO(tipo))
      return null
    }
    const formData = { ...formularioVazio }
    Object.keys(formularioVazio).forEach((campo) => {
      if (campo === "filiacoes") {
        if (Array.isArray(rascunho.formData.filiacoes)) {
          formData.filiacoes = rascunho.formData.filiacoes
            .filter((f) => f && typeof f === "object")
            .slice(0, 3)
            .map((f) => ({ vinculo: String(f.vinculo || ""), nome: String(f.nome || "") }))
          if (!formData.filiacoes.length) formData.filiacoes = [{ vinculo: "", nome: "" }]
        } else if (rascunho.formData.filiacaoPai || rascunho.formData.filiacaoMae) {
          formData.filiacoes = [
            rascunho.formData.filiacaoMae && { vinculo: "Mãe", nome: rascunho.formData.filiacaoMae },
            rascunho.formData.filiacaoPai && { vinculo: "Pai", nome: rascunho.formData.filiacaoPai },
          ].filter(Boolean)
        }
        return
      }
      if (typeof rascunho.formData[campo] === typeof formularioVazio[campo]) {
        formData[campo] = rascunho.formData[campo]
      }
    })
    const temConteudo = Object.entries(formData).some(
      ([campo, valor]) => campo !== "semNumero" && String(valor).trim(),
    )
    if (!temConteudo) return null
    return {
      formData,
      activeStep: Math.min(Math.max(Number(rascunho.activeStep) || 0, 0), steps.length - 1),
      declaracao: rascunho.declaracao === true,
      preencherEnderecoManual: rascunho.preencherEnderecoManual === true,
      enderecoEncontrado: rascunho.enderecoEncontrado === true,
      ajusteFoto:
        rascunho.ajusteFoto &&
        [rascunho.ajusteFoto.x, rascunho.ajusteFoto.y, rascunho.ajusteFoto.zoom]
          .every((valor) => Number.isFinite(valor))
          ? rascunho.ajusteFoto
          : { x: 50, y: 50, zoom: 1 },
    }
  } catch {
    return null
  }
}

function formatarDataResumo(valor) {
  if (!valor) return "Não informado"
  const data = new Date(`${valor}T00:00:00`)
  return Number.isNaN(data.getTime())
    ? valor
    : new Intl.DateTimeFormat("pt-BR").format(data)
}

const nomesCamposObrigatorios = {
  nome: "Nome completo do usuário",
  cpf: "CPF",
  filiacao: "Filiação",
  nascimento: "Data de nascimento",
  tipoSanguineo: "Tipo sanguíneo",
  responsavelTipo: "Tipo de responsável",
  responsavelOutro: "Vínculo do responsável",
  responsavelNome: "Nome do responsável",
  responsavelCpf: "CPF do responsável",
  telefoneEmergencia: "Telefone para emergências",
  cep: "CEP",
  rua: "Rua",
  numero: "Número da casa",
  bairro: "Bairro",
  cidade: "Cidade",
  estado: "Estado",
  poloRetirada: "Polo de retirada",
  laudo: "Laudo médico",
  foto: "Foto 3x4",
  declaracao: "Declaração de veracidade",
}

function normalizarBusca(valor) {
  return String(valor || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
}

function CampoDigitavel({ rotulo, placeholder, valor, opcoes, onSelecionar, disabled, ajuda }) {
  const [texto, setTexto] = useState("")
  const [aberto, setAberto] = useState(false)
  const exibicao = aberto ? texto : valor
  const filtradas = opcoes.filter((opcao) =>
    normalizarBusca(opcao.rotulo).includes(normalizarBusca(texto)),
  ).slice(0, 30)
  return (
    <Field.Root flex="1" minW="0">
      <Field.Label>{rotulo}</Field.Label>
      <Box position="relative" w="full">
        <Input
          value={exibicao}
          placeholder={placeholder}
          disabled={disabled}
          autoComplete="off"
          onFocus={() => { setTexto(""); setAberto(true) }}
          onBlur={() => setTimeout(() => setAberto(false), 150)}
          onChange={(event) => { setTexto(event.target.value); setAberto(true) }}
        />
        {aberto && !disabled && (
          <Box position="absolute" zIndex="20" top="100%" left="0" right="0" mt="1"
            bg="white" borderWidth="1px" borderRadius="md" boxShadow="md"
            maxH="220px" overflowY="auto">
            {filtradas.length === 0 && (
              <Text fontSize="sm" p="3" color="gray.600">Nenhum local encontrado. Continue digitando.</Text>
            )}
            {filtradas.map((opcao) => (
              <Button key={opcao.valor} variant="ghost" w="full" justifyContent="flex-start"
                borderRadius="0" fontWeight="normal" whiteSpace="normal" textAlign="left" h="auto" py="2"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => { onSelecionar(opcao); setAberto(false); setTexto("") }}>
                {opcao.rotulo}
              </Button>
            ))}
          </Box>
        )}
      </Box>
      {ajuda && <Text color="gray.600" fontSize="xs">{ajuda}</Text>}
    </Field.Root>
  )
}

function FormularioBase({
  camposExtras,
  banner,
  tipoCarteirinha,
  imagemFrente,
  imagemVerso,
}) {
  const navigate = useNavigate()
  const [rascunhoInicial] = useState(() => lerRascunho(tipoCarteirinha))
  const [dadosResponsavelSalvos, setDadosResponsavelSalvos] = useState(() => lerDadosResponsavel())
  const [repetirResponsavelInicial] = useState(() => consumirRepetirDadosResponsavel())
  const aplicarResponsavelInicial = repetirResponsavelInicial && dadosResponsavelSalvos
  const [dadosResponsavelAplicados, setDadosResponsavelAplicados] = useState(Boolean(aplicarResponsavelInicial))
  const [avisoDadosResponsavel, setAvisoDadosResponsavel] = useState("")
  const [rascunhoRestaurado, setRascunhoRestaurado] = useState(Boolean(rascunhoInicial && !aplicarResponsavelInicial))
  const [secaoAberta, setSecaoAberta] = useState("")
  const [conferenciaDadosAbertos, setConferenciaDadosAbertos] = useState(false)
  const [responsavelNomeManual, setResponsavelNomeManual] = useState(Boolean(aplicarResponsavelInicial))
  const [activeStep, setActiveStep] = useState(aplicarResponsavelInicial ? 0 : rascunhoInicial?.activeStep || 0)
  const [errosValidacao, setErrosValidacao] = useState({})
  const [campoParaFocar, setCampoParaFocar] = useState("")
  const [declaracao, setDeclaracao] = useState(aplicarResponsavelInicial ? false : rascunhoInicial?.declaracao || false)
  const [enderecoEncontrado, setEnderecoEncontrado] = useState(aplicarResponsavelInicial ? dadosResponsavelSalvos.enderecoEncontrado : rascunhoInicial?.enderecoEncontrado || false)
  const [preencherEnderecoManual, setPreencherEnderecoManual] = useState(aplicarResponsavelInicial ? dadosResponsavelSalvos.preencherEnderecoManual : rascunhoInicial?.preencherEnderecoManual || false)
  const [erroCep, setErroCep] = useState("")
  const [erroEnvio, setErroEnvio] = useState("")
  const [enviandoSolicitacao, setEnviandoSolicitacao] = useState(false)
  const [arquivosSelecionados, setArquivosSelecionados] = useState({
    laudo: null,
    foto: null,
  })
  const [documentosSelecionados, setDocumentosSelecionados] = useState({
    laudo: false,
    foto: false,
  })
  const [fotoPreviewUrl, setFotoPreviewUrl] = useState("")
  const fotoPreviewUrlRef = useRef("")
  const fotoGaleriaInputRef = useRef(null)
  const fotoCameraInputRef = useRef(null)
  const [ajusteFoto, setAjusteFoto] = useState(aplicarResponsavelInicial ? { x: 50, y: 50, zoom: 1 } : rascunhoInicial?.ajusteFoto || { x: 50, y: 50, zoom: 1 })
  const [avisoConfirmado, setAvisoConfirmado] = useState(false)
  const [formData, setFormData] = useState(
    aplicarResponsavelInicial
      ? { ...formularioVazio, filiacoes: [{ vinculo: "", nome: "" }], ...dadosResponsavelSalvos.dados }
      : rascunhoInicial?.formData || formularioVazio,
  )
  const [cpfExistente, setCpfExistente] = useState(null)
  const [avisoConvite, setAvisoConvite] = useState("")

  // CPF do titular é a identidade: se já houver solicitação/conta para
  // ele, avisa no início para não duplicar. Se a função ainda não foi
  // publicada (preview), degrada em silêncio e o formulário segue.
  useEffect(() => {
    const cpf = formData.cpf.replace(/\D/g, "")
    if (cpf.length !== 11) return
    let ativo = true
    const timer = setTimeout(async () => {
      try {
        const { data, error } = await getSupabaseClient().functions.invoke(
          "verificar-cpf-titular", { body: { cpf } },
        )
        if (ativo && !error && data?.temSolicitacao) setCpfExistente({ ...data, cpfConferido: cpf })
        else if (ativo) setCpfExistente(null)
      } catch { if (ativo) setCpfExistente(null) }
    }, 600)
    return () => { ativo = false; clearTimeout(timer) }
  }, [formData.cpf])

  const pedirConvite = async () => {
    const resultado = await pedirConviteWhatsApp({
      nome: formData.nome, cpf: formData.cpf,
      protocolo: cpfExistente?.protocolo || "",
    })
    setAvisoConvite(resultado === "copiado"
      ? "Mensagem copiada. Envie para a equipe da Secretaria pelo WhatsApp para receber o convite."
      : resultado === "aberto" ? "" : resultado)
  }

  useEffect(() => () => {
    if (fotoPreviewUrlRef.current) URL.revokeObjectURL(fotoPreviewUrlRef.current)
  }, [])

  useEffect(() => {
    localStorage.removeItem("ultimaSolicitacao")
  }, [])

  useEffect(() => {
    const temConteudo = Object.entries(formData).some(
      ([campo, valor]) => campo !== "semNumero" && String(valor).trim(),
    )
    try {
      if (!temConteudo && activeStep === 0 && !declaracao) {
        localStorage.removeItem(CHAVE_RASCUNHO(tipoCarteirinha))
        return
      }
      localStorage.setItem(
        CHAVE_RASCUNHO(tipoCarteirinha),
        JSON.stringify({
          formData,
          activeStep,
          declaracao,
          preencherEnderecoManual,
          enderecoEncontrado,
          ajusteFoto,
          salvoEm: Date.now(),
        }),
      )
    } catch {
      // Se o navegador bloquear o armazenamento local, o formulário continua utilizável.
    }
  }, [
    activeStep,
    ajusteFoto,
    declaracao,
    enderecoEncontrado,
    formData,
    preencherEnderecoManual,
    tipoCarteirinha,
  ])

  const limparRascunho = () => {
    try {
      localStorage.removeItem(CHAVE_RASCUNHO(tipoCarteirinha))
    } catch {
      // Ignora bloqueio de armazenamento local.
    }
    setFormData(formularioVazio)
    setActiveStep(0)
    setDeclaracao(false)
    setEnderecoEncontrado(false)
    setPreencherEnderecoManual(false)
    setErroCep("")
    setErrosValidacao({})
    setRascunhoRestaurado(false)
    setAjusteFoto({ x: 50, y: 50, zoom: 1 })
    setSelectedUf("")
    setCities([])
    atualizarFotoSelecionada({ acceptedFiles: [] })
    setArquivosSelecionados({ laudo: null, foto: null })
    setDocumentosSelecionados({ laudo: false, foto: false })
  }

  const usarDadosResponsavelSalvos = () => {
    if (!dadosResponsavelSalvos) return
    setFormData({
      ...formularioVazio,
      filiacoes: [{ vinculo: "", nome: "" }],
      ...dadosResponsavelSalvos.dados,
    })
    setActiveStep(0)
    setDeclaracao(false)
    setEnderecoEncontrado(dadosResponsavelSalvos.enderecoEncontrado)
    setPreencherEnderecoManual(dadosResponsavelSalvos.preencherEnderecoManual)
    setErroCep("")
    setErrosValidacao({})
    setRascunhoRestaurado(false)
    setResponsavelNomeManual(true)
    setDadosResponsavelAplicados(true)
    setAvisoDadosResponsavel("")
    setAjusteFoto({ x: 50, y: 50, zoom: 1 })
    setSelectedUf("")
    setCities([])
    atualizarFotoSelecionada({ acceptedFiles: [] })
    setArquivosSelecionados({ laudo: null, foto: null })
    setDocumentosSelecionados({ laudo: false, foto: false })
  }

  const apagarDadosResponsavelSalvos = () => {
    apagarDadosResponsavel()
    setDadosResponsavelSalvos(null)
    setDadosResponsavelAplicados(false)
    setAvisoDadosResponsavel("Dados do responsável apagados deste aparelho. O que já está preenchido nesta tela não foi alterado.")
  }

  useEffect(() => {
    if (!campoParaFocar) return
    const campo = Array.from(
      document.querySelectorAll(`[data-validation-field="${campoParaFocar}"]`),
    ).find((elemento) => elemento.getClientRects().length > 0)
    if (!campo) return

    campo.scrollIntoView({ behavior: "smooth", block: "center" })
    campo.querySelector("input, select, button, [role='combobox']")?.focus({ preventScroll: true })
  }, [activeStep, campoParaFocar])

  const limparErrosValidacao = (...campos) => {
    setErrosValidacao((errosAtuais) => {
      const novosErros = { ...errosAtuais }
      campos.forEach((campo) => delete novosErros[campo])
      return novosErros
    })
  }

  const nomeFiliacaoPorVinculo = (filiacoes, vinculo, dados = {}) => {
    const alvo = normalizarBusca(vinculo)
    const encontrada = (filiacoes || []).find(
      (f) => normalizarBusca(f.vinculo) === alvo && String(f.nome || "").trim(),
    )
    if (encontrada) return encontrada.nome
    if (alvo === "pai") return dados.filiacaoPai || ""
    if (alvo === "mae") return dados.filiacaoMae || ""
    return ""
  }

  const atualizarFiliacoes = (novasFiliacoes) => {
    setFormData((dadosAtuais) => {
      const proximo = {
        ...dadosAtuais,
        filiacoes: novasFiliacoes,
        filiacaoPai: nomeFiliacaoPorVinculo(novasFiliacoes, "Pai"),
        filiacaoMae: nomeFiliacaoPorVinculo(novasFiliacoes, "Mãe"),
      }
      if ((proximo.responsavelTipo === "Pai" || proximo.responsavelTipo === "Mãe") && !responsavelNomeManual) {
        proximo.responsavelNome = nomeFiliacaoPorVinculo(novasFiliacoes, proximo.responsavelTipo)
      }
      return proximo
    })
    if (novasFiliacoes.every((f) => ["Pai", "Mãe"].includes(f.vinculo) && f.nome.trim())) {
      setErrosValidacao((errosAtuais) => Object.fromEntries(
        Object.entries(errosAtuais).filter(([campo]) => !campo.startsWith("filiacao")),
      ))
    }
  }

  const atualizarCampo = (campo, valor) => {
    if (campo === "responsavelTipo") {
      setResponsavelNomeManual(false)
      setFormData((dadosAtuais) => ({
        ...dadosAtuais,
        responsavelTipo: valor,
        responsavelNome: valor === "Pai" || valor === "Mãe"
          ? nomeFiliacaoPorVinculo(dadosAtuais.filiacoes, valor, dadosAtuais)
          : dadosAtuais.responsavelNome,
      }))
      if (valor !== "Outro") limparErrosValidacao(campo, "responsavelOutro")
      else limparErrosValidacao(campo)
      return
    }
    if (campo === "responsavelNome") setResponsavelNomeManual(true)
    setFormData((dadosAtuais) => ({ ...dadosAtuais, [campo]: valor }))
    limparErrosValidacao(campo)
  }

  const atualizarOpcaoSemNumero = (details) => {
    const semNumero = details.checked === true
    setFormData((dadosAtuais) => ({
      ...dadosAtuais,
      semNumero,
      numero: semNumero ? "" : dadosAtuais.numero,
    }))
    if (semNumero) limparErrosValidacao("numero")
  }

  const atualizarFotoSelecionada = (details) => {
    const foto = details.acceptedFiles[0] || null
    if (fotoPreviewUrlRef.current) URL.revokeObjectURL(fotoPreviewUrlRef.current)

    const url = foto ? URL.createObjectURL(foto) : ""
    fotoPreviewUrlRef.current = url
    setFotoPreviewUrl(url)
    setAjusteFoto({ x: 50, y: 50, zoom: 1 })
    if (foto) limparErrosValidacao("foto")
    setArquivosSelecionados((atuais) => ({ ...atuais, foto }))
    setDocumentosSelecionados((atuais) => ({
      ...atuais,
      foto: Boolean(foto),
    }))
  }

  const selecionarFotoDoInput = (event) => {
    const foto = event.currentTarget.files?.[0]
    if (foto) atualizarFotoSelecionada({ acceptedFiles: [foto] })
    event.currentTarget.value = ""
  }

  const limparFotoSelecionada = () => {
    atualizarFotoSelecionada({ acceptedFiles: [] })
  }

  const limparLaudoSelecionado = () => {
    setArquivosSelecionados((atuais) => ({ ...atuais, laudo: null }))
    setDocumentosSelecionados((atuais) => ({ ...atuais, laudo: false }))
  }

  const coletarProblemasValidacao = () => {
    const camposComProblema = []
    const adicionarProblema = (campo, etapa, mensagem) => {
      camposComProblema.push({ campo, etapa, mensagem })
    }
    const validarTexto = (campo, etapa, mensagem) => {
      if (!String(formData[campo]).trim()) adicionarProblema(campo, etapa, mensagem)
    }

    validarTexto("nome", 0, "Informe o nome completo do usuário.")
    if (!normalizarCpf(formData.cpf)) {
      adicionarProblema("cpf", 0, "Informe um CPF válido do titular.")
    } else if (
      cpfExistente?.cpfConferido === formData.cpf.replace(/\D/g, "") &&
      cpfExistente.tiposAbertos?.includes(tipoCarteirinha)
    ) {
      // Uma carteirinha de cada categoria por CPF: Girassol + CIPTEA pode,
      // duas da mesma categoria não (para isso existe a segunda via).
      adicionarProblema(
        "cpf",
        0,
        tipoCarteirinha === "ciptea"
          ? "Este CPF já tem uma carteirinha CIPTEA. Não é possível solicitar outra da mesma categoria; para acompanhar ou pedir segunda via, entre na conta."
          : "Este CPF já tem uma carteirinha Girassol. Não é possível solicitar outra da mesma categoria; para acompanhar ou pedir segunda via, entre na conta.",
      )
    }
    formData.filiacoes.forEach((filiacao, indice) => {
      const rotulo = indice === 2 ? "da multiparentalidade" : `da filiação ${indice + 1}`
      if (!["Pai", "Mãe"].includes(filiacao.vinculo)) {
        adicionarProblema(
          `filiacaoVinculo${indice}`,
          0,
          `Selecione Pai ou Mãe ${rotulo}.`,
        )
      }
      if (!filiacao.nome.trim()) {
        adicionarProblema(
          `filiacaoNome${indice}`,
          0,
          `Informe o nome completo ${rotulo}.`,
        )
      }
    })
    if (!formData.nascimento) {
      adicionarProblema("nascimento", 0, "Informe a data de nascimento.")
    } else {
      const nascimento = new Date(`${formData.nascimento}T00:00:00`)
      if (Number.isNaN(nascimento.getTime()) || nascimento > new Date()) {
        adicionarProblema("nascimento", 0, "Informe uma data de nascimento válida, sem ser uma data futura.")
      }
    }
    validarTexto("tipoSanguineo", 0, "Selecione o tipo sanguíneo.")

    if (!formData.responsavelTipo) {
      adicionarProblema("responsavelTipo", 1, "Selecione quem é o responsável.")
    }
    validarTexto("responsavelNome", 1, "Informe o nome do responsável.")
    if (!normalizarCpf(formData.responsavelCpf)) {
      adicionarProblema("responsavelCpf", 1, "Informe um CPF válido do responsável.")
    } else if (normalizarCpf(formData.responsavelCpf) === normalizarCpf(formData.cpf)) {
      adicionarProblema(
        "responsavelCpf",
        1,
        "O CPF do responsável não pode ser o mesmo CPF do usuário. Informe o CPF de quem responde pelo usuário.",
      )
    }
    if (formData.telefoneEmergencia.replace(/\D/g, "").length < 10) {
      adicionarProblema("telefoneEmergencia", 1, "Informe o telefone para emergências completo, com DDD.")
    }
    if (!normalizarTelefoneBrasil(formData.whatsappContato)) {
      adicionarProblema(
        "whatsappContato",
        1,
        "Informe o WhatsApp do usuário ou responsável, completo e com DDD. A equipe precisa dele para entrar em contato.",
      )
    }
    if (formData.responsavelTipo === "Outro") {
      validarTexto("responsavelOutro", 1, "Informe qual é o vínculo do responsável.")
    }

    const cepValido = formData.cep.replace(/\D/g, "").length === 8
    if (!preencherEnderecoManual && (!cepValido || !enderecoEncontrado)) {
      adicionarProblema(
        "cep",
        2,
        erroCep || (cepValido
          ? "Aguarde a consulta do CEP ou escolha preencher o endereço manualmente."
          : "Informe um CEP válido ou escolha preencher o endereço manualmente."),
      )
    }
    if (preencherEnderecoManual || enderecoEncontrado) {
      validarTexto("rua", 2, "Informe a rua.")
      if (!formData.semNumero) validarTexto("numero", 2, "Informe o número da casa ou marque “Sem número (S/N)”.")
      validarTexto("bairro", 2, "Informe o bairro.")
      validarTexto("cidade", 2, "Informe a cidade.")
      validarTexto("estado", 2, "Informe o estado.")
    }
    validarTexto("poloRetirada", 2, "Selecione o polo onde deseja retirar a carteirinha.")

    if (!documentosSelecionados.laudo) {
      adicionarProblema("laudo", 3, "Selecione o laudo médico.")
    }
    if (!documentosSelecionados.foto) {
      adicionarProblema("foto", 3, "Selecione a foto 3x4.")
    }
    if (!declaracao) {
      adicionarProblema("declaracao", 3, "Marque a declaração de veracidade.")
    }

    return camposComProblema
  }

  const mostrarProblemas = (camposComProblema) => {
    setErrosValidacao(Object.fromEntries(
      camposComProblema.map(({ campo, mensagem }) => [campo, mensagem]),
    ))
    if (camposComProblema.length > 0) {
      setActiveStep(camposComProblema[0].etapa)
      setCampoParaFocar(camposComProblema[0].campo)
    }
    return camposComProblema.length === 0
  }

  const validarEtapa = (etapa) => mostrarProblemas(
    coletarProblemasValidacao().filter((problema) => problema.etapa === etapa),
  )

  const avancarEtapa = () => {
    if (activeStep >= steps.length - 1) return
    if (validarEtapa(activeStep)) {
      setErrosValidacao({})
      setCampoParaFocar("")
      setActiveStep(activeStep + 1)
    }
  }

  const voltarEtapa = () => {
    setErrosValidacao({})
    setCampoParaFocar("")
    setActiveStep(Math.max(0, activeStep - 1))
  }

  const tratarMudancaEtapa = (details) => {
    const destino = details.step
    if (destino <= activeStep) {
      setActiveStep(destino)
      return
    }
    // Só avança uma etapa por vez e somente com a etapa atual válida.
    if (validarEtapa(activeStep)) {
      setErrosValidacao({})
      setActiveStep(activeStep + 1)
    }
  }

  const gerarSolicitacao = async () => {
    if (!mostrarProblemas(coletarProblemasValidacao())) return

    setErroEnvio("")
    setEnviandoSolicitacao(true)
    try {
      const solicitacao = await enviarSolicitacao({
        tipoCarteirinha,
        dados: {
          ...formData,
          ajusteFoto,
          preencherEnderecoManual,
          declaracao,
        },
        laudo: arquivosSelecionados.laudo,
        foto: arquivosSelecionados.foto,
      })
      const resumoSolicitacao = {
        protocolo: solicitacao.protocolo,
        nome: formData.nome,
        criadoEm: solicitacao.criadoEm,
        status: solicitacao.status,
      }
      sessionStorage.setItem("ultimaSolicitacao", JSON.stringify(resumoSolicitacao))
      salvarDadosResponsavel(formData, { preencherEnderecoManual, enderecoEncontrado })
      localStorage.removeItem("ultimaSolicitacao")
      localStorage.removeItem(CHAVE_RASCUNHO(tipoCarteirinha))
      navigate("/carteirinhaGerada")
    } catch (erro) {
      setErroEnvio(
        erro instanceof Error
          ? `Não foi possível enviar a solicitação: ${erro.message}`
          : "Não foi possível enviar a solicitação. Tente novamente.",
      )
    } finally {
      setEnviandoSolicitacao(false)
    }
  }
  const [ufs, setUfs] = useState([])
  const [cities, setCities] = useState([])
  const [selectedUf, setSelectedUf] = useState(aplicarResponsavelInicial ? "" : rascunhoInicial?.formData.naturalidadeUf || "")

  const handleBlur = async (valor) => {
    try {
      const cep = valor.replace(/\D/g, "")
      if (cep.length !== 8) {
        setEnderecoEncontrado(false)
        setErroCep("Digite um CEP com 8 números ou escolha preencher o endereço manualmente.")
        return
      }
      const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`)
      if (!response.ok) throw new Error("Falha na consulta do CEP.")
      const data = await response.json()
      if (data.erro) {
        setEnderecoEncontrado(false)
        setErroCep("CEP não encontrado. Confira o número ou preencha o endereço manualmente.")
        return
      }
      setFormData((dadosAtuais) => ({
        ...dadosAtuais,
        cep: valor,
        rua: data.logradouro || "",
        semNumero: false,
        complemento: data.complemento || "",
        bairro: data.bairro || "",
        cidade: data.localidade || "",
        estado: data.uf || "",
      }))
      setEnderecoEncontrado(true)
      setErroCep("")
    } catch {
      setEnderecoEncontrado(false)
      setErroCep("Não foi possível consultar o CEP. Tente novamente ou preencha o endereço manualmente.")
    }
  }

  useEffect(() => {
    fetch("https://servicodados.ibge.gov.br/api/v1/localidades/estados/")
      .then((response) => response.json())
      .then((data) => setUfs(Array.isArray(data) ? data : []))
      .catch(() => setUfs([]))
  }, [])

  useEffect(() => {
    if (!selectedUf) {
      setCities([])
      return
    }
    fetch(`https://servicodados.ibge.gov.br/api/v1/localidades/estados/${selectedUf}/municipios`)
      .then((response) => response.json())
      .then((data) => setCities(Array.isArray(data) ? data : []))
      .catch(() => setCities([]))
  }, [selectedUf])

  function handleSelectedUf(uf) {
    setSelectedUf(uf)
    setFormData((dadosAtuais) => ({
      ...dadosAtuais,
      naturalidadeUf: uf,
      naturalidadeCidade: dadosAtuais.naturalidadeUf === uf
        ? dadosAtuais.naturalidadeCidade
        : "",
    }))
  }

  const erroCampo = (campo) => errosValidacao[campo] && (
    <Text color="red.600" fontSize="xs" role="alert">
      {errosValidacao[campo]}
    </Text>
  )

  return (
<>
    <Dialog.Root
      open={!avisoConfirmado}
      closeOnEscape={false}
      closeOnInteractOutside={false}
    >
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content mx="4" maxW="lg">
            <Dialog.Header>
              <Dialog.Title>Antes de começar</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>
              <Stack gap="4">
                <Text>
                  Confira com atenção todos os dados e a pré-visualização da
                  carteirinha antes de enviar. Depois que ela for emitida, não
                  será possível reclamar de erros de preenchimento.
                </Text>
                <Checkbox.Root
                  checked={avisoConfirmado}
                  onCheckedChange={(details) => {
                    setAvisoConfirmado(details.checked === true)
                  }}
                >
                  <Checkbox.HiddenInput />
                  <Checkbox.Control />
                  <Checkbox.Label>Li e estou ciente</Checkbox.Label>
                </Checkbox.Root>
              </Stack>
            </Dialog.Body>
            <Dialog.Footer>
              <Button asChild variant="outline">
                <Link to="/">← Voltar</Link>
              </Button>
              <Button
                colorPalette="blue"
                disabled={!avisoConfirmado}
                onClick={() => setAvisoConfirmado(true)}
              >
                Continuar
              </Button>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>

    <Dialog.Root
      open={Boolean(secaoAberta)}
      onOpenChange={(details) => {
        if (!details.open) setSecaoAberta("")
      }}
    >
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content mx="4" maxW="lg">
            <Dialog.Header>
              <Dialog.Title>
                {secaoAberta === "sobre" && "Sobre as carteirinhas"}
                {secaoAberta === "servicos" && "Serviços"}
                {secaoAberta === "contatos" && "Contatos e polos de retirada"}
              </Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>
              {secaoAberta === "sobre" && (
                <Stack gap="3">
                  <Text>
                    A <strong>CIPTEA</strong> identifica pessoas com Transtorno do
                    Espectro Autista (TEA), com o CID F84, e a{" "}
                    <strong>Carteirinha Girassol</strong> identifica pessoas com
                    deficiências ocultas ou invisíveis.
                  </Text>
                  <Text>
                    A solicitação é feita neste site: você preenche os dados,
                    confere a prévia da carteirinha, anexa o laudo médico e a foto
                    3x4 e escolhe o polo de retirada. A equipe da SEMDIH analisa os
                    documentos antes da emissão.
                  </Text>
                  <Text>
                    Depois da aprovação, a retirada é feita no polo escolhido
                    na solicitação. Para acompanhar o andamento, entre com o
                    CPF do titular em “Acompanhar minha solicitação”.
                  </Text>
                </Stack>
              )}
              {secaoAberta === "servicos" && (
                <Stack gap="3">
                  <Button asChild colorPalette="blue" variant="outline">
                    <Link to="/FormCiptea">Solicitar CIPTEA</Link>
                  </Button>
                  <Button asChild colorPalette="green" variant="outline">
                    <Link to="/FormGirassol">Solicitar Carteirinha Girassol</Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link to="/login">Acompanhar minha solicitação</Link>
                  </Button>
                </Stack>
              )}
                {secaoAberta === "contatos" && (
                  <Stack gap="3">
                    <Text fontWeight="semibold">WhatsApp da secretaria</Text>
                    <Button asChild colorPalette="green" variant="outline">
                      <a href="https://wa.me/5521966698637" target="_blank" rel="noreferrer">
                        (21) 96669-8637
                      </a>
                    </Button>
                    <Text fontWeight="semibold">Redes sociais</Text>
                    <Button asChild colorPalette="pink" variant="outline">
                      <a href="https://www.instagram.com/semdih_japeri" target="_blank" rel="noreferrer">
                        Instagram @semdih_japeri
                      </a>
                    </Button>
                    <Button asChild colorPalette="blue" variant="outline">
                      <a href="https://www.facebook.com/share/1CLLCzCHen/" target="_blank" rel="noreferrer">
                        Facebook da SEMDIH
                      </a>
                    </Button>
                    <Text fontWeight="semibold">Polos de retirada</Text>
                    {POLOS_RETIRADA.map((polo) => (
                      <Text key={polo.value} fontSize="sm">{polo.label}</Text>
                    ))}
                  </Stack>
                )}
            </Dialog.Body>
            <Dialog.Footer>
              <Button colorPalette="blue" onClick={() => setSecaoAberta("")}>
                Fechar
              </Button>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>

    <Box>
      <SkipNavLink>Skip to Content</SkipNavLink>

      {/* Simulated header with multiple navigation items */}
      
        <Box bg="gray.800" px={{ base: "2", md: "4" }} py={{ base: "2", md: "4" }} mb="1">
          
          
            <HStack w="full" minW="0" wrap="nowrap" justify="space-between" gap={{ base: "1", md: "2" }}>
              <Button asChild flex="1" minW="0" size="sm" px={{ base: "1", md: "4" }} fontSize={{ base: "xs", md: "sm" }} whiteSpace="nowrap" colorPalette="blue" variant="solid">
                <Link to="/Home">
                  <ImHome />Início
                </Link>
              </Button>
              <Button flex="1" minW="0" size="sm" px={{ base: "1", md: "4" }} fontSize={{ base: "xs", md: "sm" }} whiteSpace="nowrap" colorPalette="blue" variant="solid" onClick={() => setSecaoAberta("sobre")}><HiDotsCircleHorizontal />Sobre</Button>
              <Button flex="1" minW="0" size="sm" px={{ base: "1", md: "4" }} fontSize={{ base: "xs", md: "sm" }} whiteSpace="nowrap" colorPalette="blue" variant="solid" onClick={() => setSecaoAberta("servicos")}><RiServiceLine /> Serviços</Button>
              <Button flex="1" minW="0" size="sm" px={{ base: "1", md: "4" }} fontSize={{ base: "xs", md: "sm" }} whiteSpace="nowrap" colorPalette="blue" variant="solid" onClick={() => setSecaoAberta("contatos")}><RiCustomerService2Fill /> Contatos</Button>
            
            </HStack>
          
        </Box>
      

      {/* SkipNavContent wrapping main content */}
      {/*<SkipNavContent>
        <Box p="6" bg="purple.50" borderRadius="md">
          <Heading size="lg" mb="4">
            Welcome to Our Site
          </Heading>

          <VStack align="start" gap="4">
            <Text fontSize="sm" color="purple.600">
              This is especially helpful for users with screen readers or those
              who navigate primarily with keyboards.
            </Text>
          </VStack>
        </Box>
      </SkipNavContent>*/}
    </Box>

    {/*<Button
  position="fixed"
  top="4"
  left="4"
  zIndex="10"
  onClick={() => navigate("/home")}
  variant="plain"
  aria-label="Ir para página inicial"
>
  <Image src="src/assets/giraCabeçaFinal.png"></Image>
</Button> */}

    <Flex w="full" minH="100vh" px={{ base: "3", md: "6" }} justifyContent="center" alignItems="flex-start" bg="gray.150">
      <Stack w="full" maxW="1280px" minW="0">
        <Card.Root w="full" maxW="1280px" minW="0">
          <Steps.Root
            size="sm"
            step={activeStep}
            onStepChange={tratarMudancaEtapa}
            count={steps.length}
          >
            <Card.Body minW="0">
              <Flex
                w="full"
                minW="0"
                direction={{ base: "column", lg: "row" }}
                gap={{ base: "6", lg: "8" }}
                align="flex-start"
              >
              <Box w={{ base: "full", lg: "auto" }} flex="1" minW="0" display="flex" flexDirection="column">
                {banner && <Box mb="2">{banner}</Box>}
                <Card.Description mb="3">
                  Preencha o formulário abaixo para gerar sua identificação
                </Card.Description>
                {rascunhoRestaurado && (
                  <Box borderWidth="1px" borderColor="blue.300" bg="blue.50" borderRadius="md" p="3" mb="3" role="status">
                    <Flex justifyContent="space-between" alignItems="center" gap="3" wrap="wrap">
                      <Text fontSize="sm" color="blue.900">
                        Restauramos o rascunho salvo neste aparelho. Confira os dados;
                        o laudo e a foto precisam ser selecionados novamente na etapa Anexos.
                      </Text>
                      <Button size="sm" variant="outline" colorPalette="blue" onClick={limparRascunho}>
                        Limpar rascunho
                      </Button>
                    </Flex>
                  </Box>
                )}
                {(dadosResponsavelSalvos || avisoDadosResponsavel) && (
                  <Box borderWidth="1px" borderColor="green.300" bg="green.50" borderRadius="md" p="3" mb="3" role="status">
                    <Stack gap="2">
                      <Text fontSize="sm" color="green.900">
                        {avisoDadosResponsavel || (dadosResponsavelAplicados
                          ? `Dados do responsável e endereço repetidos da solicitação anterior. Confira tudo. Eles ficam salvos neste aparelho por até ${VALIDADE_DADOS_RESPONSAVEL_DIAS} dias; os dados da criança, filiação, foto e laudo começam limpos.`
                          : `Há dados do responsável e endereço salvos neste aparelho por até ${VALIDADE_DADOS_RESPONSAVEL_DIAS} dias. Ao usar, esta tela começa uma nova solicitação: dados da criança, filiação, foto e laudo ficam limpos.`)}
                      </Text>
                      {dadosResponsavelSalvos && (
                        <Flex gap="2" wrap="wrap">
                          {!dadosResponsavelAplicados && (
                            <Button size="sm" colorPalette="green" onClick={usarDadosResponsavelSalvos}>
                              Fazer outra com os dados salvos do responsável
                            </Button>
                          )}
                          <Button size="sm" variant="outline" colorPalette="red" onClick={apagarDadosResponsavelSalvos}>
                            Apagar dados salvos deste aparelho
                          </Button>
                        </Flex>
                      )}
                    </Stack>
                  </Box>
                )}
                <Flex w="full" justifyContent="center" mb="2" order="0">
                  <Box w="full" minW="0">
                    <Text
                      display={{ base: "block", sm: "none" }}
                      textAlign="center"
                      fontSize="xs"
                      fontWeight="semibold"
                      mb="1"
                    >
                      {activeStep >= steps.length
                        ? `Etapas concluídas: ${steps.length} de ${steps.length}`
                        : `Etapa ${activeStep + 1} de ${steps.length}: ${steps[activeStep]?.title}`}
                    </Text>
                    <Steps.List w={{ base: "full", sm: "fit-content" }} minW="0">
                    {steps.map((step, index) => (
                      <Steps.Item key={index} index={index} title={step.title} flex="1" minW="0">
                        <Steps.Indicator/>
                        <Steps.Title display={{ base: "none", sm: "block" }}>{step.title}</Steps.Title>
                        <Steps.Separator />
                      </Steps.Item>
                    ))}
                    </Steps.List>
                  </Box>
                </Flex>
                <Box w="full" minW="0">
                {Object.keys(errosValidacao).length > 0 && (
                  <Box borderWidth="1px" borderColor="red.300" bg="red.50" borderRadius="md" p="3" mb="4" role="alert">
                    <Text fontSize="sm" fontWeight="semibold" color="red.700">
                      Confira os campos destacados antes de continuar:
                    </Text>
                    <Text fontSize="sm" color="red.700">
                      {Object.keys(errosValidacao)
                        .map((campo) => nomesCamposObrigatorios[campo])
                        .join(", ")}
                    </Text>
                  </Box>
                )}

                <Stack w="full" minW="0">
                  {/* Step 0 — Identificação */}
                  <Steps.Content index={0}>
                    <Stack gap="4" w="full" minW="0" className="rotulo-flutuante">
                      <Stack direction="row" gap="3" w="full" alignItems="flex-start">
                        <Field.Root flex="1.45" minW="0" data-validation-field="nome" invalid={Boolean(errosValidacao.nome)}>
                          <Field.Label>Nome do usuário</Field.Label>
                          <Input
                            value={formData.nome}
                            onChange={(event) => atualizarCampo("nome", event.target.value)}
                            placeholder="Digite o nome completo"
                            required
                          />
                          {erroCampo("nome")}
                        </Field.Root>
                        <Field.Root flex="1.15" minW="0" data-validation-field="cpf" invalid={Boolean(errosValidacao.cpf)}>
                          <Field.Label>CPF</Field.Label>
                          <IMaskInput
                            id="cpf"                            
                            className="mascarados"
                            mask="000.000.000-00"
                            placeholder="000.000.000-00"
                            value={formData.cpf}
                            onAccept={(valor) => atualizarCampo("cpf", valor)}
                          />
                          {erroCampo("cpf")}
                        </Field.Root>
                      </Stack>

                      <Field.Root w="full" minW="0" data-validation-field="nascimento" invalid={Boolean(errosValidacao.nascimento)}>
                        <Field.Label>Data de nascimento</Field.Label>
                        <Input
                          type="date"
                          value={formData.nascimento}
                          onChange={(event) => atualizarCampo("nascimento", event.target.value)}
                          required
                        />
                        <Text color="gray.600" fontSize="xs">
                          No celular, toque no campo e escolha dia, mês e ano no
                          calendário — não precisa digitar as barras.
                        </Text>
                        {erroCampo("nascimento")}
                      </Field.Root>

                      {cpfExistente?.cpfConferido === formData.cpf.replace(/\D/g, "") && (
                        <Box bg="yellow.50" borderWidth="1px" borderColor="yellow.300" borderRadius="md" p="3">
                          <Stack gap="2">
                            <Text fontSize="sm" fontWeight="semibold">
                              {cpfExistente.tiposAbertos?.includes(tipoCarteirinha)
                                ? "Este CPF já tem uma solicitação desta carteirinha."
                                : "Este CPF já tem solicitação ou conta no Evite Filas."}
                            </Text>
                            <Text fontSize="xs" color="gray.700">
                              {cpfExistente.tiposAbertos?.includes(tipoCarteirinha)
                                ? "Cada CPF pode ter uma carteirinha de cada categoria (uma Girassol e uma CIPTEA), mas não duas da mesma categoria. Para acompanhar ou pedir segunda via, entre na conta."
                                : "Este CPF ainda pode solicitar esta categoria. O acesso é pelo CPF do titular e mostra todas as solicitações dele."}
                              {cpfExistente.protocolo ? ` Protocolo: ${cpfExistente.protocolo}.` : ""}
                            </Text>
                            <Flex gap="2" wrap="wrap">
                              <Button size="sm" colorPalette="blue" onClick={() => navigate("/login")}>
                                Entrar na conta
                              </Button>
                              <Button size="sm" variant="outline" onClick={pedirConvite}>
                                Pedir convite no WhatsApp
                              </Button>
                            </Flex>
                            {avisoConvite && <Text fontSize="xs" color="gray.700">{avisoConvite}</Text>}
                          </Stack>
                        </Box>
                      )}
                      <Stack gap="3" w="full" data-validation-field="filiacao">
                        {formData.filiacoes.map((filiacao, indice) => (
                          <Stack key={indice} direction={{ base: "column", sm: "row" }} gap="3" w="full" alignItems={{ base: "stretch", sm: "flex-end" }}>
                            <Field.Root w={{ base: "full", sm: "180px" }} flexShrink="0" data-validation-field={`filiacaoVinculo${indice}`} invalid={Boolean(errosValidacao[`filiacaoVinculo${indice}`])}>
                              <Field.Label>{indice === 0 ? "Filiação" : indice === 2 ? "Multiparentalidade (terceira filiação)" : `Filiação ${indice + 1}`}</Field.Label>
                              <NativeSelect.Root>
                                <NativeSelect.Field
                                  required
                                  aria-required="true"
                                  value={filiacao.vinculo}
                                  onChange={(event) => atualizarFiliacoes(formData.filiacoes.map((f, i) => i === indice ? { ...f, vinculo: event.target.value } : f))}
                                >
                                  <option value="" disabled hidden>Pai ou mãe</option>
                                  <option value="Pai">Pai</option>
                                  <option value="Mãe">Mãe</option>
                                </NativeSelect.Field>
                                <NativeSelect.Indicator />
                              </NativeSelect.Root>
                              {erroCampo(`filiacaoVinculo${indice}`)}
                            </Field.Root>
                            <Field.Root flex="1" minW="0" data-validation-field={`filiacaoNome${indice}`} invalid={Boolean(errosValidacao[`filiacaoNome${indice}`])}>
                              <Field.Label>Nome completo da filiação</Field.Label>
                              <Input
                                required
                                aria-required="true"
                                value={filiacao.nome}
                                onChange={(event) => atualizarFiliacoes(formData.filiacoes.map((f, i) => i === indice ? { ...f, nome: event.target.value } : f))}
                                placeholder="Nome completo"
                              />
                              {erroCampo(`filiacaoNome${indice}`)}
                            </Field.Root>
                            {formData.filiacoes.length > 1 && (
                              <Button size="sm" variant="ghost" colorPalette="red"
                                onClick={() => atualizarFiliacoes(formData.filiacoes.filter((_, i) => i !== indice))}>
                                Remover
                              </Button>
                            )}
                          </Stack>
                        ))}
                        {formData.filiacoes.length < 3 && (
                          <Stack gap="1" alignSelf="flex-start">
                            <Button size="sm" variant="outline"
                              onClick={() => atualizarFiliacoes([...formData.filiacoes, { vinculo: "", nome: "" }])}>
                              {formData.filiacoes.length === 2
                                ? "+ Multiparentalidade (terceira filiação)"
                                : "+ Incluir outra filiação"}
                            </Button>
                            {formData.filiacoes.length === 2 && (
                              <Text fontSize="xs" color="gray.600">
                                Para quem tem mais de dois pais/mães no registro.
                              </Text>
                            )}
                          </Stack>
                        )}
                        <Text fontSize="xs" color="gray.600">
                          Selecione Pai ou Mãe e informe o nome de cada filiação. Use o + para incluir outra (até 3).
                        </Text>
                        {erroCampo("filiacao")}
                      </Stack>

                      <Stack direction={{ base: "column", md: "row" }} gap="4" w="full">
                        <CampoDigitavel
                          rotulo="Estado de nascimento"
                          placeholder="Digite para buscar o estado"
                          valor={ufs.find((uf) => uf.sigla === selectedUf)?.nome || ""}
                          opcoes={ufs.map((uf) => ({ valor: uf.sigla, rotulo: `${uf.nome} (${uf.sigla})` }))}
                          onSelecionar={(opcao) => handleSelectedUf(opcao.valor)}
                          ajuda="Digite as letras e toque no estado."
                        />
                        <CampoDigitavel
                          rotulo="Cidade de nascimento"
                          placeholder={selectedUf ? "Digite para buscar a cidade" : "Escolha o estado primeiro"}
                          valor={formData.naturalidadeCidade}
                          opcoes={cities.map((city) => ({ valor: city.nome, rotulo: city.nome }))}
                          onSelecionar={(opcao) => atualizarCampo("naturalidadeCidade", opcao.valor)}
                          disabled={!selectedUf}
                          ajuda="Digite as letras e toque na cidade."
                        />
                      </Stack>
                      <Stack direction="column" gap="3" w="full">
                        <Field.Root
                          w="full"
                          minW="0"
                          data-validation-field="tipoSanguineo"
                          invalid={Boolean(errosValidacao.tipoSanguineo)}
                        >
                          <Select.Root
                            collection={tipagem}
                            size="md"
                            width="full"
                            value={formData.tipoSanguineo ? [formData.tipoSanguineo] : []}
                            onValueChange={(details) => atualizarCampo("tipoSanguineo", details.value[0] || "")}
                          >
                            <Select.HiddenSelect />
                            <Select.Label>Tipo sanguíneo</Select.Label>
                            <Select.Control>
                              <Select.Trigger>
                                <Select.ValueText placeholder="Selecione" />
                              </Select.Trigger>
                              <Select.IndicatorGroup>
                                <Select.Indicator />
                              </Select.IndicatorGroup>
                            </Select.Control>
                            <Portal>
                              <Select.Positioner>
                                <Select.Content>
                                  {tipagem.items.map((tipagem) => (
                                    <Select.Item item={tipagem} key={tipagem.value}>
                                      {tipagem.label}
                                      <Select.ItemIndicator />
                                    </Select.Item>
                                  ))}
                                </Select.Content>
                              </Select.Positioner>
                            </Portal>
                          </Select.Root>
                          {erroCampo("tipoSanguineo")}
                        </Field.Root>
                      </Stack>
                    </Stack>  
                  </Steps.Content>

                  {camposExtras && camposExtras}                                   

                  {/* Step 1 — Responsável */}
                  <Steps.Content index={1}>
                    <Stack gap="4" className="rotulo-flutuante">
                      <Stack gap="4">
                        <For each={["sm"]}>
                          {(size) => (
                            <RadioCard.Root
                              key={size}
                              size={size}
                              value={items.find((item) => item.title === formData.responsavelTipo)?.value || ""}
                              onValueChange={(details) => {
                                const item = items.find((opcao) => opcao.value === details.value)
                                if (item) atualizarCampo("responsavelTipo", item.title)
                              }}
                              data-validation-field="responsavelTipo"
                            >
                              <RadioCard.Label>Responsável</RadioCard.Label>
                              <HStack align="stretch" wrap="wrap">
                                {items.map((item) => (
                                  <RadioCard.Item
                                    key={item.value}
                                    value={item.value}
                                    onClick={() => atualizarCampo("responsavelTipo", item.title)}
                                  >
                                    <RadioCard.ItemHiddenInput />
                                    <RadioCard.ItemControl>
                                      <RadioCard.ItemText>{item.title}</RadioCard.ItemText>
                                      <RadioCard.ItemIndicator />
                                    </RadioCard.ItemControl>
                                  </RadioCard.Item>
                                ))}
                              </HStack>
                              {erroCampo("responsavelTipo")}
                            </RadioCard.Root>
                          )}
                        </For>
                      </Stack>

                      {formData.responsavelTipo === "Outro" && (
                        <Field.Root
                          data-validation-field="responsavelOutro"
                          invalid={Boolean(errosValidacao.responsavelOutro)}
                        >
                          <Field.Label>Qual é o vínculo do responsável?</Field.Label>
                          <Input
                            value={formData.responsavelOutro}
                            onChange={(event) => atualizarCampo("responsavelOutro", event.target.value)}
                            placeholder="Ex.: avó, tio, tutor legal"
                            required
                          />
                          {erroCampo("responsavelOutro")}
                        </Field.Root>
                      )}

                      <Stack direction="row" gap="3" w="full" alignItems="flex-start">
                        <Field.Root
                          flex="1.4"
                          minW="0"
                          data-validation-field="responsavelNome"
                          invalid={Boolean(errosValidacao.responsavelNome)}
                        >
                          <Field.Label minH="1.5rem" display="flex" alignItems="flex-end">Nome do responsável</Field.Label>
                          <Input
                            value={formData.responsavelNome}
                            onChange={(event) => atualizarCampo("responsavelNome", event.target.value)}
                            placeholder="Sua resposta"
                            required
                          />
                          {(formData.responsavelTipo === "Pai" || formData.responsavelTipo === "Mãe") && (
                            <Text color="gray.600" fontSize="xs">
                              Preenchido automaticamente pela filiação. Você pode corrigir se precisar.
                            </Text>
                          )}
                          {erroCampo("responsavelNome")}
                        </Field.Root>
                        <Field.Root
                          flex="1"
                          minW="0"
                          data-validation-field="responsavelCpf"
                          invalid={Boolean(errosValidacao.responsavelCpf)}
                        >
                          <Field.Label minH="1.5rem" display="flex" alignItems="flex-end">CPF do responsável</Field.Label>
                          <IMaskInput
                            className="mascarados"
                            mask="000.000.000-00"
                            placeholder="000.000.000-00"
                            value={formData.responsavelCpf}
                            onAccept={(valor) => atualizarCampo("responsavelCpf", valor)}
                          />
                          {erroCampo("responsavelCpf")}
                        </Field.Root>
                      </Stack>
                      
                    
                      <Stack direction="row" gap="3" w="full" alignItems="flex-start">
                        <Field.Root
                          flex="1"
                          minW="0"
                          data-validation-field="whatsappContato"
                          invalid={Boolean(errosValidacao.whatsappContato)}
                        >
                          <Field.Label minH="3rem" display="flex" alignItems="flex-end">WhatsApp do usuário ou responsável</Field.Label>
                          <IMaskInput
                            className="mascarados"
                            mask="+55 (00) 00000 - 0000"
                            placeholder="+55 (00) 00000 - 0000"
                            value={formData.whatsappContato}
                            required
                            aria-required="true"
                            onAccept={(valor) => atualizarCampo("whatsappContato", valor)}
                          />
                          <Text color="gray.600" fontSize="xs">
                            Obrigatório: a equipe usa para entrar em contato e enviar o convite. Acesso pelo CPF do titular.
                          </Text>
                          {erroCampo("whatsappContato")}
                        </Field.Root>
                        <Field.Root
                          flex="1"
                          minW="0"
                          data-validation-field="telefoneEmergencia"
                          invalid={Boolean(errosValidacao.telefoneEmergencia)}
                        >
                          <Field.Label minH="3rem" display="flex" alignItems="flex-end">Telefone para emergências</Field.Label>
                          <IMaskInput
                            className="mascarados"
                            mask="(00) 90000 - 0000"
                            placeholder="(00) 00000 - 0000"
                            value={formData.telefoneEmergencia}
                            onAccept={(valor) => atualizarCampo("telefoneEmergencia", valor)}
                          />
                          {erroCampo("telefoneEmergencia")}
                        </Field.Root>
                      </Stack>
                    </Stack>
                  </Steps.Content>

                  {/* Step 2 — Endereço */}
                  <Steps.Content index={2}>
                    <Stack gap="3" className="rotulo-flutuante">
                      <Stack
                        direction="row"
                        gap="3"
                        w="full"
                        alignItems="flex-end"
                      >
                        <Field.Root
                          flex="1"
                          minW="0"
                          data-validation-field="cep"
                          invalid={Boolean(errosValidacao.cep)}
                        >
                          <Field.Label>CEP</Field.Label>
                          <IMaskInput
                            className="mascarados"
                            mask="00000-000"
                            placeholder="00000-000"
                            value={formData.cep}
                            onAccept={(valor) => {
                              setFormData((dadosAtuais) => ({
                                ...dadosAtuais,
                                cep: valor,
                                rua: "",
                                numero: "",
                                semNumero: false,
                                complemento: "",
                                bairro: "",
                                cidade: "",
                                estado: "",
                              }))
                              setEnderecoEncontrado(false)
                              setErroCep("")
                              limparErrosValidacao("cep", "rua", "numero", "bairro", "cidade", "estado")
                              if (valor.replace(/\D/g, "").length === 8 && !preencherEnderecoManual) {
                                handleBlur(valor)
                              }
                            }}
                          />
                          {erroCampo("cep")}
                          {!errosValidacao.cep && erroCep && (
                            <Text color="red.600" fontSize="xs" role="alert">
                              {erroCep}
                            </Text>
                          )}
                        </Field.Root>
                        <Checkbox.Root
                          checked={preencherEnderecoManual}
                          onCheckedChange={(details) => {
                            const preenchimentoManual = details.checked === true
                            setPreencherEnderecoManual(preenchimentoManual)
                            setErroCep("")
                            if (preenchimentoManual) limparErrosValidacao("cep")
                            if (!preenchimentoManual && formData.cep.replace(/\D/g, "").length === 8) {
                              handleBlur(formData.cep)
                            }
                          }}
                          alignSelf="center" flexShrink="0" whiteSpace="nowrap" pb="2"
                        >
                          <Checkbox.HiddenInput />
                          <Checkbox.Control />
                          <Checkbox.Label>Não sei meu CEP</Checkbox.Label>
                        </Checkbox.Root>
                      </Stack>

                      {enderecoEncontrado && (
                        <Text color="gray.600" fontSize="xs">
                          Endereço localizado pelo CEP. Confira e complete o que faltar.
                        </Text>
                      )}

                      {(enderecoEncontrado || preencherEnderecoManual) && (
                        <Stack gap="3">
                          <Stack direction="row" gap="3" w="full" alignItems="flex-start">
                            <Field.Root
                              flex="1.8"
                              minW="0"
                              data-validation-field="rua"
                              invalid={Boolean(errosValidacao.rua)}
                            >
                              <Field.Label>Rua</Field.Label>
                              <Input
                                placeholder="Rua"
                                value={formData.rua}
                                onChange={(event) => atualizarCampo("rua", event.target.value)}
                              />
                              {erroCampo("rua")}
                            </Field.Root>
                            <Stack
                              direction="column"
                              flex="1"
                              minW="0"
                              gap="2"
                              alignItems="stretch"
                            >
                              <Box
                                w="full"
                                flexShrink="0"
                                data-validation-field="numero"
                              >
                                <Text id="numero-label" display="block" fontSize="sm" fontWeight="medium" mb="1">
                                  Nº da casa
                                </Text>
                                {formData.semNumero ? (
                                  <Checkbox.Root
                                    checked
                                    size="sm"
                                    w="full"
                                    h="40px"
                                    px="3"
                                    borderWidth="1px"
                                    borderColor="blue.400"
                                    borderRadius="md"
                                    bg="blue.50"
                                    aria-label="Sem número. Desmarque para informar o número da casa."
                                    onCheckedChange={atualizarOpcaoSemNumero}
                                  >
                                    <Checkbox.HiddenInput />
                                    <Checkbox.Control />
                                    <Checkbox.Label>Sem número</Checkbox.Label>
                                  </Checkbox.Root>
                                ) : (
                                  <>
                                    <Input
                                      id="numero"
                                      aria-labelledby="numero-label"
                                      placeholder="Nº"
                                      value={formData.numero}
                                      aria-invalid={Boolean(errosValidacao.numero)}
                                      onChange={(event) => atualizarCampo("numero", event.target.value)}
                                    />
                                    {erroCampo("numero")}
                                  </>
                                )}
                              </Box>
                              {!formData.semNumero && (
                                <Checkbox.Root
                                  checked={false}
                                  size="sm"
                                  flexShrink="0"
                                  whiteSpace="nowrap"
                                  mt="0"
                                  px="2"
                                  py="1"
                                  borderWidth="1px"
                                  borderColor="gray.200"
                                  borderRadius="md"
                                  bg="gray.50"
                                  aria-label="Marcar endereço sem número; exibir S/N na carteirinha"
                                  onCheckedChange={atualizarOpcaoSemNumero}
                                >
                                  <Checkbox.HiddenInput />
                                  <Checkbox.Control />
                                  <Checkbox.Label>Sem número</Checkbox.Label>
                                </Checkbox.Root>
                              )}
                            </Stack>
                          </Stack>
                          <Stack direction="row" gap="3" w="full" alignItems="flex-start">
                            <Field.Root
                              flex="1"
                              minW="0"
                              data-validation-field="bairro"
                              invalid={Boolean(errosValidacao.bairro)}
                            >
                              <Field.Label>Bairro</Field.Label>
                              <Input
                                placeholder="Bairro"
                                value={formData.bairro}
                                onChange={(event) => atualizarCampo("bairro", event.target.value)}
                              />
                              {erroCampo("bairro")}
                            </Field.Root>
                            <Field.Root
                              flex="1"
                              minW="0"
                              data-validation-field="cidade"
                              invalid={Boolean(errosValidacao.cidade)}
                            >
                              <Field.Label>Cidade</Field.Label>
                              <Input
                                placeholder="Cidade"
                                value={formData.cidade}
                                onChange={(event) => atualizarCampo("cidade", event.target.value)}
                              />
                              {erroCampo("cidade")}
                            </Field.Root>
                          </Stack>
                          <Stack direction="row" gap="3" w="full" alignItems="flex-start">
                            <Field.Root
                              flex="1"
                              minW="0"
                              data-validation-field="estado"
                              invalid={Boolean(errosValidacao.estado)}
                            >
                              <Field.Label>Estado</Field.Label>
                              <Input
                                placeholder="Estado"
                                value={formData.estado}
                                onChange={(event) => atualizarCampo("estado", event.target.value)}
                              />
                              {erroCampo("estado")}
                            </Field.Root>
                            <Field.Root flex="2.2" minW="0">
                              <Field.Label>Complemento (opcional)</Field.Label>
                              <Input
                                placeholder="Quadra/lote, bloco, casa dos fundos"
                                value={formData.complemento}
                                onChange={(event) => atualizarCampo("complemento", event.target.value)}
                              />
                            </Field.Root>
                          </Stack>
                        </Stack>
                      )}
                      <Field.Root
                        w="full"
                        data-validation-field="poloRetirada"
                        invalid={Boolean(errosValidacao.poloRetirada)}
                      >
                        <Field.Label>Polo de preferência para retirada da carteirinha</Field.Label>
                        <NativeSelect.Root>
                          <NativeSelect.Field
                            name="poloRetirada"
                            value={formData.poloRetirada}
                            onChange={(event) => atualizarCampo("poloRetirada", event.target.value)}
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
                        {formData.poloRetirada && (
                          <Text color="gray.600" fontSize="xs" overflowWrap="anywhere">
                            Retirada em: {POLOS_RETIRADA.find(
                              (polo) => polo.value === formData.poloRetirada,
                            )?.label}
                          </Text>
                        )}
                        {erroCampo("poloRetirada")}
                      </Field.Root>
                    </Stack>
                  </Steps.Content>
                  {/* Step 3 — Documentos */}
                  <Steps.Content index={3} w="full" minW="0">
                    <Stack gap="3" w="full" minW="0">
                      <Text fontSize="sm" color="gray.600">
                        Anexe os documentos necessários para a solicitação.
                      </Text>
                      <Stack direction={{ base: "column", md: "row" }} align="stretch" gap="3" w="full" minW="0">
                        <Box
                          flex="1"
                          minW="0"
                          borderWidth="1px"
                          borderRadius="md"
                          p="3"
                          data-validation-field="laudo"
                        >
                          <Stack gap="2">
                            <Text fontSize="sm" fontWeight="semibold">Laudo médico</Text>
                            <Text fontSize="xs" color="gray.600">PDF ou imagem</Text>
                            <FileUpload.Root
                              accept={["application/pdf", "image/jpeg", "image/png", "image/webp"]}
                              acceptedFiles={arquivosSelecionados.laudo ? [arquivosSelecionados.laudo] : []}
                              w="full"
                              minW="0"
                              onFileChange={(details) => {
                                const arquivoLaudo = details.acceptedFiles[0] || null
                                const laudoSelecionado = Boolean(arquivoLaudo)
                                setArquivosSelecionados((atuais) => ({
                                  ...atuais,
                                  laudo: arquivoLaudo,
                                }))
                                setDocumentosSelecionados((atuais) => ({
                                  ...atuais,
                                  laudo: laudoSelecionado,
                                }))
                                if (laudoSelecionado) limparErrosValidacao("laudo")
                              }}
                            >
                          <FileUpload.HiddenInput />
                          <FileUpload.Trigger asChild>
                            <Button variant="outline" size="sm" w="full">
                              <HiUpload /> Selecionar laudo
                            </Button>
                          </FileUpload.Trigger>
                          {arquivosSelecionados.laudo && (
                            <Flex
                              alignItems="center"
                              justifyContent="space-between"
                              gap="2"
                              borderWidth="1px"
                              borderRadius="md"
                              px="3"
                              py="2"
                              mt="2"
                            >
                              <Text fontSize="xs" flex="1" minW="0" overflowWrap="anywhere">
                                {arquivosSelecionados.laudo.name}
                              </Text>
                              <Button
                                size="xs"
                                variant="ghost"
                                colorPalette="red"
                                aria-label="Remover laudo anexado"
                                onClick={limparLaudoSelecionado}
                              >
                                <LuX />
                              </Button>
                            </Flex>
                          )}
                        </FileUpload.Root>
                            {erroCampo("laudo")}
                          </Stack>
                        </Box>
                        <Box
                          flex="1"
                          minW="0"
                          borderWidth="1px"
                          borderRadius="md"
                          p="3"
                          data-validation-field="foto"
                        >
                          <Stack gap="2">
                            <Text fontSize="sm" fontWeight="semibold">Foto 3x4</Text>
                            <Text fontSize="xs" color="gray.600">Imagem</Text>
                            <input
                              ref={fotoGaleriaInputRef}
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              hidden
                              onChange={selecionarFotoDoInput}
                            />
                            <input
                              ref={fotoCameraInputRef}
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              capture="user"
                              hidden
                              onChange={selecionarFotoDoInput}
                            />
                            <Stack direction={{ base: "column", sm: "row" }} gap="2">
                              <Button
                                variant="outline"
                                size="sm"
                                flex="1"
                                onClick={() => fotoGaleriaInputRef.current?.click()}
                              >
                                <LuFileImage /> Escolher da galeria
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                flex="1"
                                onClick={() => fotoCameraInputRef.current?.click()}
                              >
                                <LuCamera /> Tirar foto
                              </Button>
                            </Stack>
                            {arquivosSelecionados.foto && (
                              <Flex
                                alignItems="center"
                                justifyContent="space-between"
                                gap="2"
                                borderWidth="1px"
                                borderRadius="md"
                                px="3"
                                py="2"
                              >
                                <Text fontSize="xs" flex="1" minW="0" overflowWrap="anywhere">
                                  {arquivosSelecionados.foto.name}
                                </Text>
                                <Button
                                  size="xs"
                                  variant="ghost"
                                  colorPalette="red"
                                  aria-label="Remover foto anexada"
                                  onClick={limparFotoSelecionada}
                                >
                                  <LuX />
                                </Button>
                              </Flex>
                            )}
                            {erroCampo("foto")}
                          </Stack>
                        </Box>
                      </Stack>
                      <Box bg="gray.50" borderRadius="md" p="3">
                        <Stack gap="2">
                          <Text fontSize="sm" fontWeight="semibold">
                            Atenção ao preenchimento
                          </Text>
                          <Text fontSize="xs">
                          Todas as informações devem ser preenchidas com atenção e em total
                          conformidade com os documentos oficiais. Ressaltamos que este é um{" "}
                          <strong>documento oficial da Prefeitura</strong>, sendo indispensável
                          que os dados estejam de acordo com os originais apresentados.
                          </Text>
                          <Text fontSize="xs">
                          O fornecimento de informações incorretas, falsas ou em desacordo com
                          a realidade poderá ser{" "}
                          <strong>prejudicial ao(à) interessado(a)</strong>, ocasionando
                          atrasos, indeferimentos ou outras consequências administrativas. Além
                          disso, o ato de declarar informações falsas em documento público
                          configura <strong>crime de falsidade ideológica</strong>, conforme
                          previsto no{" "}
                          <strong>artigo 299 do Código Penal Brasileiro.</strong>
                          </Text>
                          <Checkbox.Root
                            data-validation-field="declaracao"
                            className={errosValidacao.declaracao ? "checkbox-obrigatoria-pendente" : undefined}
                            checked={declaracao}
                            onCheckedChange={(details) => {
                              const confirmada = details.checked === true
                              setDeclaracao(confirmada)
                              if (confirmada) limparErrosValidacao("declaracao")
                            }}
                          >
                            <Checkbox.HiddenInput />
                            <Checkbox.Control />
                            <Checkbox.Label fontSize="xs" fontWeight="normal">
                              Declaro que as informações conferem com meus documentos oficiais.
                            </Checkbox.Label>
                          </Checkbox.Root>
                          {erroCampo("declaracao")}
                        </Stack>
                      </Box>
                    </Stack>
                  </Steps.Content>
                  {/* Step 4 — Conferência */}
                  <Steps.Content index={4} w="full" minW="0">
                    <Stack gap="4" w="full" minW="0">
                      {!conferenciaDadosAbertos ? (
                        <Stack gap="3" w="full" minW="0">
                          <Text fontSize="sm" fontWeight="semibold" textAlign="center">
                            Confira sua carteirinha (frente e verso). Está tudo certo?
                          </Text>
                          <Box w="full" maxW="420px" mx="auto" minW="0">
                            <CarteirinhaPreview
                              tipo={tipoCarteirinha}
                              frenteSrc={imagemFrente}
                              versoSrc={imagemVerso}
                              dados={formData}
                              fotoSrc={fotoPreviewUrl}
                              ajusteFoto={ajusteFoto}
                              onAjusteFotoChange={(alteracoes) => setAjusteFoto((atual) => ({ ...atual, ...alteracoes }))}
                            />
                          </Box>
                          <Stack direction="row" gap="3" w="full">
                            <Button flex="1" variant="outline" onClick={() => setConferenciaDadosAbertos(true)}>
                              Corrigir
                            </Button>
                            <Button flex="1" colorPalette="blue" onClick={gerarSolicitacao}
                              loading={enviandoSolicitacao} disabled={enviandoSolicitacao}>
                              <FaIdCard />{enviandoSolicitacao ? "Enviando..." : "Gerar"}
                            </Button>
                          </Stack>
                          {erroEnvio && (
                            <Text color="red.600" fontSize="sm" role="alert" textAlign="center">{erroEnvio}</Text>
                          )}
                        </Stack>
                      ) : (
                      <>
                      <Box borderWidth="1px" borderColor="orange.300" bg="orange.50" borderRadius="md" p="3" role="alert">
                        <Text fontSize="sm" fontWeight="semibold" color="orange.900">
                          Confira os dados e use “Corrigir” na seção correspondente.
                          Depois volte para a carteirinha para gerar.
                        </Text>
                      </Box>
                      <Button variant="outline" alignSelf="flex-start" onClick={() => setConferenciaDadosAbertos(false)}>
                        Voltar para a carteirinha
                      </Button>
                      {[
                        {
                          titulo: "Identificação",
                          etapa: 0,
                          linhas: [
                            ["Nome completo", (formData.nome || "").toLocaleUpperCase("pt-BR")],
                            ["CPF", formData.cpf],
                            ["Filiação", formData.filiacoes.filter((f) => f.nome.trim()).map((f) => f.vinculo ? `${f.vinculo}: ${f.nome}` : f.nome).join("; ")],
                            ["Data de nascimento", formatarDataResumo(formData.nascimento)],
                            ["Naturalidade", [formData.naturalidadeCidade, formData.naturalidadeUf].filter(Boolean).join(" - ")],
                            ["Tipo sanguíneo", formData.tipoSanguineo],
                          ],
                        },
                        {
                          titulo: "Responsável",
                          etapa: 1,
                          linhas: [
                            ["Responsável", formData.responsavelTipo === "Outro" ? formData.responsavelOutro : formData.responsavelTipo],
                            ["Nome do responsável", formData.responsavelNome],
                            ["CPF do responsável", formData.responsavelCpf],
                            ["WhatsApp de contato", formData.whatsappContato],
                            ["Telefone para emergências", formData.telefoneEmergencia],
                          ],
                        },
                        {
                          titulo: "Endereço e retirada",
                          etapa: 2,
                          linhas: [
                            ["Endereço", [
                              formData.rua && `${formData.rua}${formData.semNumero ? ", S/N" : formData.numero ? `, ${formData.numero}` : ""}`,
                              formData.complemento,
                              formData.bairro,
                              [formData.cidade, formData.estado].filter(Boolean).join(" - "),
                              formData.cep,
                            ].filter(Boolean).join(", ")],
                            ["Polo de retirada", POLOS_RETIRADA.find((polo) => polo.value === formData.poloRetirada)?.label || ""],
                          ],
                        },
                        {
                          titulo: "Anexos e declaração",
                          etapa: 3,
                          linhas: [
                            ["Laudo médico", arquivosSelecionados.laudo?.name || "Não selecionado"],
                            ["Foto 3x4", arquivosSelecionados.foto?.name || "Não selecionada"],
                            ["Declaração de veracidade", declaracao ? "Confirmada" : "Não confirmada"],
                          ],
                        },
                      ].map((secao) => (
                        <Box key={secao.titulo} borderWidth="1px" borderRadius="md" p="3">
                          <Flex justifyContent="space-between" alignItems="center" gap="3" mb="2">
                            <Text fontWeight="semibold">{secao.titulo}</Text>
                            <Button
                              size="xs"
                              variant="outline"
                              onClick={() => {
                                setErrosValidacao({})
                                setActiveStep(secao.etapa)
                              }}
                            >
                              Corrigir
                            </Button>
                          </Flex>
                          <Stack gap="1">
                            {secao.linhas.map(([rotulo, valor]) => (
                              <Text key={rotulo} fontSize="sm" overflowWrap="anywhere">
                                <strong>{rotulo}:</strong> {valor || "Não informado"}
                              </Text>
                            ))}
                          </Stack>
                        </Box>
                      ))}
                      <Stack w="full" minW="0" align="center" gap="3">
                        <Button
                          onClick={gerarSolicitacao}
                          w={{ base: "full", sm: "auto" }}
                          maxW="full"
                          h="auto"
                          py={{ base: "3", sm: "5" }}
                          fontSize={{ base: "md", sm: "2xl", lg: "3xl" }}
                          whiteSpace="normal"
                          textAlign="center"
                          colorPalette="blue"
                          variant="outline"
                          loading={enviandoSolicitacao}
                          disabled={enviandoSolicitacao}
                        >
                          <FaIdCard />{enviandoSolicitacao ? "Enviando solicitação..." : "Gerar carteirinha"}
                        </Button>
                        {erroEnvio && (
                          <Text color="red.600" fontSize="sm" role="alert" textAlign="center">
                            {erroEnvio}
                          </Text>
                        )}
                      </Stack>
                      </>
                      )}
                    </Stack>
                  </Steps.Content>
                </Stack>
                </Box>
                <Flex
                  w="full"
                  mt="6"
                  justifyContent="space-between"
                  alignItems="center"
                  gap="3"
                >
                  <Button
                    w={{ base: "120px", sm: "150px" }}
                    size="sm"
                    variant="outline"
                    disabled={activeStep === 0}
                    onClick={voltarEtapa}
                  >
                    Anterior
                  </Button>
                  {activeStep < steps.length - 1 && (
                    <Button
                      w={{ base: "120px", sm: "150px" }}
                      size="sm"
                      colorPalette="blue"
                      onClick={avancarEtapa}
                    >
                      {activeStep === steps.length - 2 ? "Conferir dados" : "Próximo"}
                    </Button>
                  )}
                </Flex>
              </Box>
              <Box w={{ base: "full", lg: "280px" }} flexShrink="0" minW="0" display={activeStep === steps.length - 1 ? "none" : "block"}>
              <CarteirinhaPreview
                tipo={tipoCarteirinha}
                frenteSrc={imagemFrente}
                versoSrc={imagemVerso}
                dados={formData}
                fotoSrc={fotoPreviewUrl}
                ajusteFoto={ajusteFoto}
                onAjusteFotoChange={(alteracoes) => setAjusteFoto((atual) => ({
                  ...atual,
                  ...alteracoes,
                }))}
              />
              </Box>
              </Flex>
            </Card.Body>            
          </Steps.Root>          
        </Card.Root>        
      </Stack>
      
    </Flex>
</>
 )  
}

export default FormularioBase