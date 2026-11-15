import FileUploadList from "./FileUploadList"
import { useNavigate } from "react-router-dom"
import { Box, ButtonGroup, Button, Card, Center, createListCollection, NativeSelect, Checkbox, For, Field, FileUpload, Heading,  HStack, Input, Portal, RadioCard, Stack, Select,Steps, SkipNavContent, SkipNavLink, Text, VStack, Flex, Image} from '@chakra-ui/react'
import { LuFileImage} from "react-icons/lu"
import { HiUpload } from "react-icons/hi"
import { IMaskInput } from 'react-imask'
import { useState, useEffect } from 'react'
import './mascaras.css'
import { Link} from "react-router-dom"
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

function FormularioBase({ onEnderecoEncontrado, camposExtras, banner, carteirinhaF, carteirinhaV }) {
  const navigate = useNavigate()

  const [info, setInfo] = useState("")
  const [ufs, setUfs] = useState([])
  const [cities, setCities] = useState([])
  const [selectedUf, setSelectedUf] = useState("0")

  const handleBlur = async (valor) => {
    try {
      const response = await fetch(`https://viacep.com.br/ws/${valor}/json/`)
      const data = await response.json()
      setInfo(data)
      onEnderecoEncontrado(data)
    } catch (erro) {
      console.log(erro)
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
  }

  return (
<>

    <Box>
      <SkipNavLink>Skip to Content</SkipNavLink>

      {/* Simulated header with multiple navigation items */}
      
        <Box bg="gray.800" p="4" mb="1">
          
          
            <HStack wrap="wrap" justify="end" gap="0.5">
              <Button colorPalette="blue" variant="solid"> <ImHome />Inicio</Button>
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

    <Flex minH="100vh" justifyContent="center" alignItems="flex-start" bg="gray.150">
      <Stack>        
        <Card.Root   minW={{ base: "auto", md: "800px" }}>
            <Card.Header>
              {banner && banner}              
              <Card.Description>
                Preencha o formulário abaixo para gerar sua identificação
              </Card.Description>
            </Card.Header>
          <Steps.Root size="sm" defaultStep={0} count={4}>
            <Card.Body>
              <Box h="400px" overflow="auto">
                <Steps.List w="prose" mb="4">
                  {steps.map((step, index) => (
                    <Steps.Item key={index} index={index} title={step.title}>
                      <Steps.Indicator/>
                      <Steps.Title >{step.title}</Steps.Title>
                      <Steps.Separator />
                    </Steps.Item>
                  ))}
                </Steps.List>

                <Stack w="full">
                  {/* Step 0 — Identificação */}
                  <Steps.Content index={0}>
                    <Stack gap="4">
                      <Stack direction={{base: "column", md:"row"}}>
                        <Field.Root flex="2">
                          <Field.Label>Nome completo do usuário</Field.Label>
                          <Input  placeholder="Digite o nome completo" />
                        </Field.Root>
                        <Field.Root flex="1">
                          <Field.Label>CPF</Field.Label>
                          <IMaskInput
                            id="cpf"                            
                            className="mascarados"
                            mask="000.000.000-00"
                            placeholder="000.000.000-00"
                          />
                        </Field.Root>
                      </Stack>

                      <Stack direction={{base: "column", md:"row"}}>
                        <Field.Root flex="2">
                          <Field.Label>
                            Filiação
                          </Field.Label>
                          <Input placeholder="Nome completo dos pais" />
                        </Field.Root>
                        <Field.Root flex="1">
                          <Field.Label>Data de nascimento</Field.Label>
                          <Input type="date" />
                        </Field.Root>
                      </Stack>

                      
                      <Stack direction={{base: "column", md:"row"}}>
                        <Stack flex='1'>
                          <Field.Root>
                            <Field.Label>Naturalidade</Field.Label>
                            <NativeSelect.Root>
                              <NativeSelect.Field                            
                                name="uf"
                                id="uf"
                                onChange={handleSelectedUf}
                                placeholder="Estado em que nasceu"
                              >
                                {ufs.map((uf) => (
                                  <option
                                  key={uf.id}
                                  value={uf.sigla}>{uf.nome}
                                  </option>
                                ))}
                              </NativeSelect.Field>
                              <NativeSelect.Indicator />
                            </NativeSelect.Root>
                          </Field.Root>
                        </Stack>

                        <Stack flex='1'>
                          <Field.Root>
                            {/* O &nbsp; é uma entidade HTML que representa um espaço em branco */}
                            <Field.Label> &nbsp; </Field.Label> 
                            <NativeSelect.Root>
                              <NativeSelect.Field
                                name="cities"
                                id="cities"
                                placeholder="Cidade em que nasceu"
                              >
                                {cities.map((city) => (
                                  <option key={city.id} value={city.nome}>
                                    {city.nome}
                                  </option>
                                ))}
                              </NativeSelect.Field>
                              <NativeSelect.Indicator />
                            </NativeSelect.Root>
                          </Field.Root>
                        </Stack>
                      </Stack>
                    </Stack>  
                  </Steps.Content>

                  {camposExtras && camposExtras}                                   

                  {/* Step 1 — Responsável */}
                  <Steps.Content index={1}>
                    <Stack gap="2.5">
                      <Stack gap="8">
                        <For each={["sm"]}>
                          {(size) => (
                            <RadioCard.Root key={size} size={size} defaultValue="next">
                              <RadioCard.Label>Responsável</RadioCard.Label>
                              <HStack align="stretch">
                                {items.map((item) => (
                                  <RadioCard.Item key={item.value} value={item.value}>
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

                      <Stack direction="row">
                        <Field.Root>
                          <Field.Label>Nome do responsável</Field.Label>
                          <Input placeholder="Sua resposta" />
                        </Field.Root>
                        <Field.Root>
                          <Field.Label>CPF do responsável.</Field.Label>
                          <IMaskInput
                            className="mascarados"
                            mask="000.000.000-00"
                            placeholder="000.000.000-00"
                          />
                        </Field.Root>
                      </Stack>
                      
                    
                    <Stack direction="row">
                        <Select.Root collection={tipagem} size="md" width="320px">
                          <Select.HiddenSelect />
                          <Select.Label>Tipo sanguíneo</Select.Label>
                          <Select.Control>
                            <Select.Trigger>
                              <Select.ValueText placeholder="Tipo" />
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
                        <Field.Root>
                          <Field.Label>Telefone para emergências</Field.Label>
                          <IMaskInput
                            className="mascarados"
                            mask="(00) 90000 - 0000"
                            placeholder="(00) 00000 - 0000"
                          />
                        </Field.Root>
                      </Stack>
                    </Stack>
                  </Steps.Content>

                  {/* Step 2 — Endereço */}
                  <Steps.Content index={2}>
                    <Stack gap="4">
                      <Stack direction="row">
                        <Field.Root flex="1">
                          <Field.Label>CEP</Field.Label>
                          <IMaskInput
                            className="mascarados"
                            onBlur={(e) => handleBlur(e.target.value)}
                            mask="00000-000"
                            placeholder="00000-000"
                          />
                        </Field.Root>
                        <Field.Root flex="4">
                          <Field.Label>Rua</Field.Label>
                          <Input placeholder="Rua" value={info.logradouro} />
                        </Field.Root>
                        <Field.Root flex="1">
                          <Field.Label>Nº da casa</Field.Label>
                          <Input placeholder="Nº" />
                        </Field.Root>
                      </Stack>
                      <Stack direction="row">
                        <Field.Root flex="2">
                          <Field.Label>Bairro</Field.Label>
                          <Input placeholder="Sua resposta" value={info.bairro} />
                        </Field.Root>
                        <Field.Root flex="2">
                          <Field.Label>Cidade</Field.Label>
                          <Input placeholder="Sua resposta" value={info.localidade} />
                        </Field.Root>
                        <Field.Root flex="1">
                          <Field.Label>Estado</Field.Label>
                          <Input placeholder="Sua resposta" value={info.uf} />
                        </Field.Root>
                      </Stack>
                    </Stack>
                  </Steps.Content>
                  {/* Step 3 — Documentos */}
                  <Steps.Content index={3}>
                    <Stack gap="4">
                      <Stack direction="row">
                        <FileUpload.Root accept={["application/pdf", "image/*"]} flex="1">
                          <FileUpload.HiddenInput />
                          <FileUpload.Trigger asChild>
                            <Button variant="outline" size="sm">
                              <HiUpload /> Anexar Laudo
                            </Button>
                          </FileUpload.Trigger>
                          <FileUpload.List />
                        </FileUpload.Root>
                        <FileUpload.Root accept="image/*">
                          <FileUpload.HiddenInput />
                          <FileUpload.Trigger asChild>
                            <Button variant="outline" size="sm">
                              <LuFileImage /> Foto 3x4
                            </Button>
                          </FileUpload.Trigger>
                          <FileUploadList />
                        </FileUpload.Root>
                      </Stack>
                      <Field.Root>
                        <Text fontSize="sm" fontWeight="normal">
                          <strong>Atenção ao Preenchimento</strong>
                        </Text>
                        <Text fontSize="sm" fontWeight="normal">
                          Todas as informações devem ser preenchidas com atenção e em total
                          conformidade com os documentos oficiais. Ressaltamos que este é um{" "}
                          <strong>documento oficial da Prefeitura</strong>, sendo indispensável
                          que os dados estejam de acordo com os originais apresentados.
                        </Text>
                        <Text fontSize="sm" fontWeight="normal">
                          O fornecimento de informações incorretas, falsas ou em desacordo com
                          a realidade poderá ser{" "}
                          <strong>prejudicial ao(à) interessado(a)</strong>, ocasionando
                          atrasos, indeferimentos ou outras consequências administrativas. Além
                          disso, o ato de declarar informações falsas em documento público
                          configura <strong>crime de falsidade ideológica</strong>, conforme
                          previsto no{" "}
                          <strong>artigo 299 do Código Penal Brasileiro.</strong>
                        </Text>
                        <Checkbox.Root>
                          <Checkbox.HiddenInput />
                          <Checkbox.Control />
                          <Checkbox.Label fontSize="sm" fontWeight="normal">
                            Declaro que as informações conferem com meus documentos oficiais.
                          </Checkbox.Label>
                        </Checkbox.Root>
                      </Field.Root>
                    </Stack>
                  </Steps.Content>
                  <Steps.CompletedContent>
                    <Link to="/carteirinhaGerada" flex={1} display="block">
                      <Stack h="200px" justify="center" align="center">

                        <Button fontSize="40px" size="2xl" colorPalette="blue" variant="outline"> <FaIdCard/>Gerar carteirinha</Button>
                        
                      </Stack>
                    </Link>
                  </Steps.CompletedContent>
                </Stack>                               
              </Box>
              <ButtonGroup size="sm" variant="solid" mt="6">
              <Steps.PrevTrigger asChild>
                 <Button
                 w="150px" 
                 position="absolute"
                 top="-24"
                 left="0"
                 zIndex="10"
                 >Anterior</Button>
                </Steps.PrevTrigger>
                <Steps.NextTrigger asChild>
                  <Button
                 w="150px"  
                 position="absolute"
                 top="-24"
                 left="96"
                 zIndex="10"
                 >Próximo</Button>
              </Steps.NextTrigger>
            </ButtonGroup>

              <Stack direction={{base: "column", md:"row"}} justifyContent="center" gap="1">
              {carteirinhaF && carteirinhaF}
              {carteirinhaV && carteirinhaV}
              </Stack> 
              
            </Card.Body>            
          </Steps.Root>          
        </Card.Root>        
      </Stack>
      
    </Flex>
</>
 )  
}

export default FormularioBase