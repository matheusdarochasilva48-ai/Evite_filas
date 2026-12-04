import FileUploadList from "./FileUploadList"
import CarteirinhaPreview from "./CarteirinhaPreview"
import { Box, Button, Card, createListCollection, NativeSelect, Checkbox, For, Field, FileUpload, HStack, Input, Portal, RadioCard, Stack, Select, Steps, SkipNavLink, Text, Flex } from '@chakra-ui/react'
import { LuFileImage} from "react-icons/lu"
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
]

function FormularioBase({
  camposExtras,
  banner,
  tipoCarteirinha,
  imagemFrente,
  imagemVerso,
}) {
  const navigate = useNavigate()
  const [declaracao, setDeclaracao] = useState(false)
  const [enderecoEncontrado, setEnderecoEncontrado] = useState(false)
  const [preencherEnderecoManual, setPreencherEnderecoManual] = useState(false)
  const [erroCep, setErroCep] = useState("")
  const [documentosSelecionados, setDocumentosSelecionados] = useState({
    laudo: false,
    foto: false,
  })
  const [fotoPreviewUrl, setFotoPreviewUrl] = useState("")
  const fotoPreviewUrlRef = useRef("")
  const [ajusteFoto, setAjusteFoto] = useState({ x: 50, y: 50, zoom: 1 })
  const [validacaoAnexosTentada, setValidacaoAnexosTentada] = useState(false)
  const [formData, setFormData] = useState({
    nome: "",
    cpf: "",
    filiacaoPai: "",
    filiacaoMae: "",
    nascimento: "",
    naturalidadeUf: "",
    naturalidadeCidade: "",
    responsavelTipo: "",
    responsavelOutro: "",
    responsavelNome: "",
    responsavelCpf: "",
    tipoSanguineo: "",
    telefoneEmergencia: "",
    cep: "",
    rua: "",
    numero: "",
    bairro: "",
    cidade: "",
    estado: "",
  })
  const [erro, setErro] = useState("")

  useEffect(() => () => {
    if (fotoPreviewUrlRef.current) URL.revokeObjectURL(fotoPreviewUrlRef.current)
  }, [])

  const atualizarCampo = (campo, valor) => {
    setFormData((dadosAtuais) => ({ ...dadosAtuais, [campo]: valor }))
  }

  const atualizarFotoSelecionada = (details) => {
    const foto = details.acceptedFiles[0] || null
    if (fotoPreviewUrlRef.current) URL.revokeObjectURL(fotoPreviewUrlRef.current)

    const url = foto ? URL.createObjectURL(foto) : ""
    fotoPreviewUrlRef.current = url
    setFotoPreviewUrl(url)
    setAjusteFoto({ x: 50, y: 50, zoom: 1 })
    setDocumentosSelecionados((atuais) => ({
      ...atuais,
      foto: Boolean(foto),
    }))
  }

  const gerarSolicitacao = () => {
    const camposObrigatorios = [
      "nome", "cpf", "nascimento", "responsavelNome",
      "responsavelCpf", "tipoSanguineo", "telefoneEmergencia",
      "rua", "numero", "bairro", "cidade", "estado",
    ]
    const camposVazios = camposObrigatorios.filter((campo) => !String(formData[campo]).trim())
    const filiacaoInformada = formData.filiacaoPai.trim() || formData.filiacaoMae.trim()

    if (formData.responsavelTipo === "Outro" && !formData.responsavelOutro.trim()) {
      setErro("Informe qual é o vínculo do responsável.")
      return
    }

    if (!preencherEnderecoManual && formData.cep.replace(/\D/g, "").length !== 8) {
      setErro("Informe um CEP válido ou escolha preencher o endereço manualmente.")
      return
    }

    if (camposVazios.length > 0 || !filiacaoInformada || !declaracao) {
      setErro("Preencha os campos obrigatorios, informe ao menos um nome de filiacao e confirme a declaracao.")
      return
    }

    if (!documentosSelecionados.laudo || !documentosSelecionados.foto) {
      setValidacaoAnexosTentada(true)
      setErro("Anexe o laudo médico e a foto 3x4 antes de gerar a solicitação.")
      return
    }

    setValidacaoAnexosTentada(false)
    setErro("")
    const solicitacao = {
      ...formData,
      filiacao: [
        formData.filiacaoPai.trim() && `Pai: ${formData.filiacaoPai.trim()}`,
        formData.filiacaoMae.trim() && `Mãe: ${formData.filiacaoMae.trim()}`,
      ].filter(Boolean).join("; "),
      tipoCarteirinha,
      anexosSelecionados: { ...documentosSelecionados },
      protocolo: `SM${Date.now()}`,
      criadoEm: new Date().toISOString(),
      status: "Solicitacao recebida",
    }
    localStorage.setItem("ultimaSolicitacao", JSON.stringify(solicitacao))
    navigate("/carteirinhaGerada")
  }
  const [ufs, setUfs] = useState([])
  const [cities, setCities] = useState([])
  const [selectedUf, setSelectedUf] = useState("0")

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
        bairro: data.bairro || "",
        cidade: data.localidade || "",
        estado: data.uf || "",
      }))
      setEnderecoEncontrado(true)
      setErroCep("")
      setErro("")
    } catch {
      setEnderecoEncontrado(false)
      setErroCep("Não foi possível consultar o CEP. Tente novamente ou preencha o endereço manualmente.")
    }
  }

  useEffect(() => {
    fetch("https://servicodados.ibge.gov.br/api/v1/localidades/estados/")
      .then((response) => response.json())
      .then((data) => setUfs(data))
  }, [])

  useEffect(() => {
    fetch(`https://servicodados.ibge.gov.br/api/v1/localidades/estados/${selectedUf}/municipios`)
      .then((response) => response.json())
      .then((data) => setCities(data))
  }, [selectedUf])

  function handleSelectedUf(event) {
    const uf = event.target.value
    setSelectedUf(uf)
    atualizarCampo("naturalidadeUf", uf)
  }

  return (
<>

    <Box>
      <SkipNavLink>Skip to Content</SkipNavLink>

      {/* Simulated header with multiple navigation items */}
      
        <Box bg="gray.800" p="4" mb="1">
          
          
            <HStack wrap="wrap" justify="end" gap="0.5">
              <Button asChild colorPalette="blue" variant="solid">
                <Link to="/Home">
                  <ImHome />Início
                </Link>
              </Button>
              <Button colorPalette="blue" variant="solid"> <HiDotsCircleHorizontal />Sobre</Button>
              <Button colorPalette="blue" variant="solid" > <RiServiceLine /> Serviços</Button>
              <Button colorPalette="blue" variant="solid"> <RiCustomerService2Fill /> Contatos</Button>
            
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
      <Stack w="full" maxW="800px" minW="0">
        <Card.Root w="full" maxW="800px" minW="0">
            <Card.Header>
              {banner && banner}              
              <Card.Description>
                Preencha o formulário abaixo para gerar sua identificação
              </Card.Description>
            </Card.Header>
          <Steps.Root size="sm" defaultStep={0} count={4}>
            <Card.Body minW="0">
              <Box h="400px" w="full" minW="0" overflow="auto">
                <Steps.List w="prose" mb="4">
                  {steps.map((step, index) => (
                    <Steps.Item key={index} index={index} title={step.title}>
                      <Steps.Indicator/>
                      <Steps.Title >{step.title}</Steps.Title>
                      <Steps.Separator />
                    </Steps.Item>
                  ))}
                </Steps.List>

                <Stack w="full" minW="0">
                  {/* Step 0 — Identificação */}
                  <Steps.Content index={0}>
                    <Stack gap="4" w="full" minW="0">
                      <Stack direction={{ base: "column", md: "row" }} gap="4" w="full">
                        <Field.Root flex="2" minW="0">
                          <Field.Label>Nome completo do usuário</Field.Label>
                          <Input
                            value={formData.nome}
                            onChange={(event) => atualizarCampo("nome", event.target.value)}
                            placeholder="Digite o nome completo"
                            required
                          />
                        </Field.Root>
                        <Field.Root flex="1" minW="0">
                          <Field.Label>CPF</Field.Label>
                          <IMaskInput
                            id="cpf"                            
                            className="mascarados"
                            mask="000.000.000-00"
                            placeholder="000.000.000-00"
                            value={formData.cpf}
                            onAccept={(valor) => atualizarCampo("cpf", valor)}
                          />
                        </Field.Root>
                      </Stack>

                      <Stack direction={{ base: "column", md: "row" }} gap="4" w="full">
                        <Field.Root flex="1" minW="0">
                          <Field.Label>Nome do pai (opcional)</Field.Label>
                          <Input
                            value={formData.filiacaoPai}
                            onChange={(event) => atualizarCampo("filiacaoPai", event.target.value)}
                            placeholder="Nome completo"
                          />
                        </Field.Root>
                        <Field.Root flex="1" minW="0">
                          <Field.Label>Nome da mãe (opcional)</Field.Label>
                          <Input
                            value={formData.filiacaoMae}
                            onChange={(event) => atualizarCampo("filiacaoMae", event.target.value)}
                            placeholder="Nome completo"
                          />
                        </Field.Root>
                        <Field.Root flex="1" minW="0">
                          <Field.Label>Data de nascimento</Field.Label>
                          <Input
                            type="date"
                            value={formData.nascimento}
                            onChange={(event) => atualizarCampo("nascimento", event.target.value)}
                            required
                          />
                        </Field.Root>
                      </Stack>
                      <Text fontSize="xs" color="gray.600">
                        Informe ao menos um nome de filiação; o outro pode ficar em branco.
                      </Text>

                      <Stack direction={{ base: "column", md: "row" }} gap="4" w="full">
                        <Field.Root flex="1" minW="0">
                          <Field.Label>Estado de nascimento</Field.Label>
                          <NativeSelect.Root>
                            <NativeSelect.Field
                              name="uf"
                              id="uf"
                              onChange={handleSelectedUf}
                              placeholder="Selecione o estado"
                            >
                              {ufs.map((uf) => (
                                <option key={uf.id} value={uf.sigla}>{uf.nome}</option>
                              ))}
                            </NativeSelect.Field>
                            <NativeSelect.Indicator />
                          </NativeSelect.Root>
                        </Field.Root>
                        <Field.Root flex="1" minW="0">
                          <Field.Label>Cidade de nascimento</Field.Label>
                          <NativeSelect.Root>
                            <NativeSelect.Field
                              name="cities"
                              id="cities"
                              placeholder="Selecione a cidade"
                              value={formData.naturalidadeCidade}
                              onChange={(event) => atualizarCampo("naturalidadeCidade", event.target.value)}
                            >
                              {cities.map((city) => (
                                <option key={city.id} value={city.nome}>{city.nome}</option>
                              ))}
                            </NativeSelect.Field>
                            <NativeSelect.Indicator />
                          </NativeSelect.Root>
                        </Field.Root>
                        <Field.Root flex="1" minW="0">
                          <Select.Root
                            collection={tipagem}
                            size="md"
                            width="full"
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
                        </Field.Root>
                      </Stack>
                    </Stack>  
                  </Steps.Content>

                  {camposExtras && camposExtras}                                   

                  {/* Step 1 — Responsável */}
                  <Steps.Content index={1}>
                    <Stack gap="4">
                      <Stack gap="4">
                        <For each={["sm"]}>
                          {(size) => (
                            <RadioCard.Root key={size} size={size} defaultValue="next">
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
                            </RadioCard.Root>
                          )}
                        </For>
                      </Stack>

                      {formData.responsavelTipo === "Outro" && (
                        <Field.Root>
                          <Field.Label>Qual é o vínculo do responsável?</Field.Label>
                          <Input
                            value={formData.responsavelOutro}
                            onChange={(event) => atualizarCampo("responsavelOutro", event.target.value)}
                            placeholder="Ex.: avó, tio, tutor legal"
                            required
                          />
                        </Field.Root>
                      )}

                      <Stack direction={{ base: "column", md: "row" }} gap="4" w="full">
                        <Field.Root flex="1" minW="0">
                          <Field.Label>Nome do responsável</Field.Label>
                          <Input
                            value={formData.responsavelNome}
                            onChange={(event) => atualizarCampo("responsavelNome", event.target.value)}
                            placeholder="Sua resposta"
                            required
                          />
                        </Field.Root>
                        <Field.Root flex="1" minW="0">
                          <Field.Label>CPF do responsável.</Field.Label>
                          <IMaskInput
                            className="mascarados"
                            mask="000.000.000-00"
                            placeholder="000.000.000-00"
                            value={formData.responsavelCpf}
                            onAccept={(valor) => atualizarCampo("responsavelCpf", valor)}
                          />
                        </Field.Root>
                      </Stack>
                      
                    
                      <Stack w="full">
                        <Field.Root w="full">
                          <Field.Label>Telefone para emergências</Field.Label>
                          <IMaskInput
                            className="mascarados"
                            mask="(00) 90000 - 0000"
                            placeholder="(00) 00000 - 0000"
                            value={formData.telefoneEmergencia}
                            onAccept={(valor) => atualizarCampo("telefoneEmergencia", valor)}
                          />
                        </Field.Root>
                      </Stack>
                    </Stack>
                  </Steps.Content>

                  {/* Step 2 — Endereço */}
                  <Steps.Content index={2}>
                    <Stack gap="4">
                      <Stack
                        direction={{ base: "column", sm: "row" }}
                        gap="4"
                        w="full"
                        alignItems={{ base: "stretch", sm: "flex-end" }}
                      >
                        <Field.Root flex="1" minW="0">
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
                                bairro: "",
                                cidade: "",
                                estado: "",
                              }))
                              setEnderecoEncontrado(false)
                              setErroCep("")
                              if (valor.replace(/\D/g, "").length === 8 && !preencherEnderecoManual) {
                                handleBlur(valor)
                              }
                            }}
                          />
                          {erroCep && (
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
                            if (!preenchimentoManual && formData.cep.replace(/\D/g, "").length === 8) {
                              handleBlur(formData.cep)
                            }
                          }}
                          alignSelf={{ base: "flex-start", sm: "center" }}
                        >
                          <Checkbox.HiddenInput />
                          <Checkbox.Control />
                          <Checkbox.Label>Não sei meu CEP</Checkbox.Label>
                        </Checkbox.Root>
                      </Stack>

                      {enderecoEncontrado && (
                        <Text color="gray.600" fontSize="sm">
                          Endereço localizado pelo CEP. Confira os dados e complete ou edite o que for necessário.
                        </Text>
                      )}

                      {(enderecoEncontrado || preencherEnderecoManual) && (
                        <Stack gap="4">
                          <Stack direction={{ base: "column", md: "row" }} gap="4" w="full">
                            <Field.Root flex="2" minW="0">
                              <Field.Label>Rua</Field.Label>
                              <Input
                                placeholder="Rua"
                                value={formData.rua}
                                onChange={(event) => atualizarCampo("rua", event.target.value)}
                              />
                            </Field.Root>
                            <Field.Root flex="1" minW="0">
                              <Field.Label>Nº da casa</Field.Label>
                              <Input
                                placeholder="Nº"
                                value={formData.numero}
                                onChange={(event) => atualizarCampo("numero", event.target.value)}
                              />
                            </Field.Root>
                            <Field.Root flex="2" minW="0">
                              <Field.Label>Bairro</Field.Label>
                              <Input
                                placeholder="Bairro"
                                value={formData.bairro}
                                onChange={(event) => atualizarCampo("bairro", event.target.value)}
                              />
                            </Field.Root>
                          </Stack>
                          <Stack direction={{ base: "column", md: "row" }} gap="4" w="full">
                            <Field.Root flex="2" minW="0">
                              <Field.Label>Cidade</Field.Label>
                              <Input
                                placeholder="Cidade"
                                value={formData.cidade}
                                onChange={(event) => atualizarCampo("cidade", event.target.value)}
                              />
                            </Field.Root>
                            <Field.Root flex="1" minW="0">
                              <Field.Label>Estado</Field.Label>
                              <Input
                                placeholder="Estado"
                                value={formData.estado}
                                onChange={(event) => atualizarCampo("estado", event.target.value)}
                              />
                            </Field.Root>
                          </Stack>
                        </Stack>
                      )}
                    </Stack>
                  </Steps.Content>
                  {/* Step 3 — Documentos */}
                  <Steps.Content index={3} w="full" minW="0">
                    <Stack gap="3" w="full" minW="0">
                      <Text fontSize="sm" color="gray.600">
                        Anexe os documentos necessários para a solicitação.
                      </Text>
                      <Stack direction={{ base: "column", md: "row" }} align="stretch" gap="3">
                        <Box flex="1" minW="0" borderWidth="1px" borderRadius="md" p="3">
                          <Stack gap="2">
                            <Text fontSize="sm" fontWeight="semibold">Laudo médico</Text>
                            <Text fontSize="xs" color="gray.600">PDF ou imagem</Text>
                            <FileUpload.Root
                              accept={["application/pdf", "image/*"]}
                              w="full"
                              minW="0"
                              onFileChange={(details) => setDocumentosSelecionados((atuais) => ({
                                ...atuais,
                                laudo: details.acceptedFiles.length > 0,
                              }))}
                            >
                          <FileUpload.HiddenInput />
                          <FileUpload.Trigger asChild>
                            <Button variant="outline" size="sm" w="full">
                              <HiUpload /> Selecionar laudo
                            </Button>
                          </FileUpload.Trigger>
                          <FileUpload.List />
                        </FileUpload.Root>
                          </Stack>
                        </Box>
                        <Box flex="1" minW="0" borderWidth="1px" borderRadius="md" p="3">
                          <Stack gap="2">
                            <Text fontSize="sm" fontWeight="semibold">Foto 3x4</Text>
                            <Text fontSize="xs" color="gray.600">Imagem</Text>
                            <FileUpload.Root
                              accept="image/*"
                              w="full"
                              minW="0"
                              onFileChange={atualizarFotoSelecionada}
                            >
                          <FileUpload.HiddenInput />
                          <FileUpload.Trigger asChild>
                            <Button variant="outline" size="sm" w="full">
                              <LuFileImage /> Selecionar foto
                            </Button>
                          </FileUpload.Trigger>
                          <FileUploadList />
                        </FileUpload.Root>
                          </Stack>
                        </Box>
                      </Stack>
                      {validacaoAnexosTentada &&
                        (!documentosSelecionados.laudo || !documentosSelecionados.foto) && (
                          <Text color="red.600" fontSize="sm" role="alert">
                            Selecione {!documentosSelecionados.laudo && "o laudo médico"}
                            {!documentosSelecionados.laudo && !documentosSelecionados.foto && " e "}
                            {!documentosSelecionados.foto && "a foto 3x4"} para continuar.
                          </Text>
                        )}
                      <Text fontSize="xs" color="gray.600">
                        Neste protótipo, os arquivos ficam apenas selecionados durante o preenchimento; o envio e o armazenamento ainda não estão integrados.
                      </Text>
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
                            checked={declaracao}
                            onCheckedChange={(details) => setDeclaracao(details.checked)}
                          >
                            <Checkbox.HiddenInput />
                            <Checkbox.Control />
                            <Checkbox.Label fontSize="xs" fontWeight="normal">
                              Declaro que as informações conferem com meus documentos oficiais.
                            </Checkbox.Label>
                          </Checkbox.Root>
                        </Stack>
                      </Box>
                    </Stack>
                  </Steps.Content>
                  <Steps.CompletedContent>
                    <Stack h="200px" justify="center" align="center">
                      {erro && (
                        <Text color="red.600" textAlign="center">
                          {erro}
                        </Text>
                      )}
                      <Button
                        onClick={gerarSolicitacao}
                        fontSize="40px"
                        size="2xl"
                        colorPalette="blue"
                        variant="outline"
                      >
                        <FaIdCard />Gerar carteirinha
                      </Button>
                    </Stack>
                  </Steps.CompletedContent>
                </Stack>                               
              </Box>
              <Flex w="full" mt="4" justifyContent="space-between" alignItems="center">
                <Steps.PrevTrigger asChild>
                  <Button w={{ base: "120px", sm: "150px" }} size="sm">
                    Anterior
                  </Button>
                </Steps.PrevTrigger>
                <Steps.NextTrigger asChild>
                  <Button w={{ base: "120px", sm: "150px" }} size="sm">
                    Próximo
                  </Button>
                </Steps.NextTrigger>
              </Flex>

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
              
            </Card.Body>            
          </Steps.Root>          
        </Card.Root>        
      </Stack>
      
    </Flex>
</>
 )  
}

export default FormularioBase