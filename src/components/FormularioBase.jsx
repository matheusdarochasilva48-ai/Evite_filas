import FileUploadList from "./FileUploadList"
import { useNavigate } from "react-router-dom"
import { Box, ButtonGroup, Button, Card, createListCollection, Checkbox, For, Field, FileUpload,  HStack, Input, Portal, RadioCard, Stack, Select,Steps, Text} from '@chakra-ui/react'
import { LuFileImage} from "react-icons/lu"
import { HiUpload } from "react-icons/hi"
import { IMaskInput } from 'react-imask'
import { useState } from 'react'
import './mascaras.css'
import { Link} from "react-router-dom"

const items = [
  { value: "1", title: "Pai" },
  { value: "2", title: "Mãe" },
  { value: "3", title: "Outro"},
]

const frameworks = createListCollection({
  items: [
    { label: "React.js", value: "react" },
    { label: "Vue.js", value: "vue" },
    { label: "Angular", value: "angular" },
    { label: "Svelte", value: "svelte" },
  ],
})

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
  { title: "Naturalidade" },
  { title: "Responsável" },
  { title: "Endereço" },
  { title: "Documentos" },
]


function FormularioBase({ onEnderecoEncontrado, camposExtras, banner, carteirinhaF, carteirinhaV}) {
  const navigate = useNavigate()

  const [info, setInfo] = useState('')

  const handleBlur = async (valor) => {
    try{
      const response = await fetch(`https://viacep.com.br/ws/${valor}/json/`)

      const data = await response.json()
      setInfo(data)
      onEnderecoEncontrado(data) /* ler sobre */
    }catch(erro){
      console.log(erro)
    }
  }

  

  return (

  
      <Stack  direction="row">
      
      <Stack >
        {/* Pagina inicial */}
        <Button
        onClick={() => navigate("/home")}
        variant="solid">Página inicial
        </Button>
      
          <Card.Root maxW="2xl" w="100%" minW="800px" overflow="hidden" justifyContent="space-between" >
            <Steps.Root size="sm" defaultStep={0} count={5}>
              <Card.Header >
                  {banner && banner}
                <Card.Description> {/* Descrição */}
                  Preencha o formulário abaixo para gerar sua identificação
                </Card.Description>
      
              </Card.Header>
      
      
            <Card.Body>
              <Box >
                <Steps.List w="100%"  mb="6" >
                {steps.map((step, index) => (
                  <Steps.Item key={index} index={index} title={step.title}>
                    <Steps.Indicator />
                    <Steps.Title>{step.title}</Steps.Title>
                    <Steps.Separator />
                  </Steps.Item>
                ))}
                </Steps.List>
                <Stack w="full">
                  <Steps.Content index={0}>
                  <Stack gap="4"> {/* espaçamento entre as colunas */}
                    <Stack direction="row"> {/* Nome e CPF */}
                      <Field.Root flex="2">
                        <Field.Label>Nome completo do usuário</Field.Label>
                        <Input placeholder="Digite o nome completo"/>
                      </Field.Root>
                      <Field.Root flex="1">
                          <Field.Label>CPF</Field.Label>
                          <IMaskInput className="mascarados"
                          mask="000.000.000-00"
                          placeholder="000.000.000-00"
                          />
                        </Field.Root>
                    </Stack>
                    <Stack direction="row"> {/* Filiação e data de nascimento*/}
                      <Field.Root flex="2">
                      <Field.Label >Filiação (nome completo dos pais que constam no documento)</Field.Label>
                      <Input placeholder="Sua resposta" />
                    </Field.Root>
                      <Field.Root flex="1">
                        <Field.Label>Data de nascimento</Field.Label>
                        <Input type="date" />
                      </Field.Root>
                    </Stack>
                  </Stack>
                    </Steps.Content>
                    {camposExtras && camposExtras}
                    <Steps.Content index={1}> {/* naturalidade */}
                    <Stack gap="4"> {/* espaçamento entre as colunas */}
                      <Stack direction="row">  {/* Estado e Municipio */}
                        <Select.Root collection={frameworks} size="md" >
                              <Select.HiddenSelect />
                              <Select.Label>Estado em que nasceu</Select.Label>
                              <Select.Control>
                        <Select.Trigger>
                          <Select.ValueText placeholder="Estado" />
                        </Select.Trigger>
                        <Select.IndicatorGroup>
                          <Select.Indicator />
                        </Select.IndicatorGroup>
                              </Select.Control>
                              <Portal>
                        <Select.Positioner>
                          <Select.Content>
                            {frameworks.items.map((framework) => (
                              <Select.Item item={framework} key={framework.value}>
                                {framework.label}
                                <Select.ItemIndicator />
                              </Select.Item>
                            ))}
                          </Select.Content>
                        </Select.Positioner>
                              </Portal>
                        </Select.Root>
                        <Select.Root collection={frameworks} size="md">
                              <Select.HiddenSelect />
                              <Select.Label>Município em que nasceu</Select.Label>
                              <Select.Control>
                        <Select.Trigger>
                          <Select.ValueText placeholder="Município" />
                        </Select.Trigger>
                        <Select.IndicatorGroup>
                          <Select.Indicator />
                        </Select.IndicatorGroup>
                              </Select.Control>
                              <Portal>
                        <Select.Positioner>
                          <Select.Content>
                            {frameworks.items.map((framework) => (
                              <Select.Item item={framework} key={framework.value}>
                                {framework.label}
                                <Select.ItemIndicator />
                              </Select.Item>
                            ))}
                          </Select.Content>
                        </Select.Positioner>
                              </Portal>
                        </Select.Root>
                      </Stack>
                       <Stack direction="row" >  {/*SANGUE E TEL  */}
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
                        <Field.Root> {/* Telefone */}
                          <Field.Label>Telefone para emergências</Field.Label>
                          <IMaskInput className="mascarados"
                          mask="(00) 90000 - 0000"
                          placeholder="(00) 00000 - 0000" />
                        </Field.Root>
                      </Stack>
                    </Stack>
                    </Steps.Content>
                    <Steps.Content index={2}> {/* Responsável */}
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
                        <Field.Root> {/* Nome responsável*/}
                          <Field.Label>Nome do responsável </Field.Label>
                          <Input placeholder="Sua resposta" />
                        </Field.Root>
                        <Field.Root> {/*Cpf do responsável*/}
                          <Field.Label>CPF do responsável.</Field.Label>
                          <IMaskInput className="mascarados"
                          mask="000.000.000-00"
                          placeholder="000.000.000-00"/>
                        </Field.Root>
                           </Stack>
                        </Stack>
                    </Steps.Content>
                    <Steps.Content index={3}>
                    <Stack gap="4">
                      <Stack direction="row"> {/* CEP e nº casa*/}
                        <Field.Root flex="1">
                          <Field.Label>CEP</Field.Label>
                          <IMaskInput className="mascarados"
                          onBlur={(e) => handleBlur(e.target.value)}
                          mask="00000-000"
                          placeholder="00000-000" />
                        </Field.Root>
                        <Field.Root flex="4">
                          <Field.Label>Rua</Field.Label>
                          <Input placeholder="Rua"
                          value = {info.logradouro} />
                        </Field.Root>
                        <Field.Root flex="1">
                        <Field.Label>Nº da casa</Field.Label>
                          <Input placeholder="Nº" />
                        </Field.Root>
                      </Stack>
                      <Stack direction="row"> {/* Bairro cidade e estado*/}
                        <Field.Root flex="2">
                            <Field.Label>Bairro</Field.Label>
                            <Input placeholder="Sua resposta"
                            value={info.bairro} />
                          </Field.Root>
                          <Field.Root flex="2">
                            <Field.Label>Cidade</Field.Label>
                            <Input placeholder="Sua resposta"
                            value={info.localidade} />
                          </Field.Root>
                          <Field.Root flex="1">
                            <Field.Label>Estado</Field.Label>
                            <Input placeholder="Sua resposta"
                            value={info.uf} />
                          </Field.Root>
                      </Stack>
                    </Stack>
                    </Steps.Content>
                    <Steps.Content index={4}>
                    <Stack gap="4">
                      <Stack direction="row" >
                        <FileUpload.Root accept={['application/pdf', "image/*"]} flex="1"> {/* laudo */}
                              <FileUpload.HiddenInput />
                              <FileUpload.Trigger asChild>
                        <Button variant="outline" size="sm">
                          <HiUpload /> Anexar Laudo
                        </Button>
                              </FileUpload.Trigger>
                              <FileUpload.List />
                            </FileUpload.Root>
                        <FileUpload.Root accept="image/*"> {/* campo imagem */}
                              <FileUpload.HiddenInput />
                              <FileUpload.Trigger asChild>
                        <Button variant="outline" size="sm">
                          <LuFileImage /> Foto 3x4
                        </Button>
                              </FileUpload.Trigger>
                              <FileUploadList />
                            </FileUpload.Root>
                      </Stack>
                      <Field.Root> {/* mensagem de aceite */}
                        <Text fontSize="sm" fontWeight="normal">
                          <strong>Atenção ao Preenchimento</strong>
                        </Text>
                        <Text fontSize="sm" fontWeight="normal">
                          Todas as informações devem ser preenchidas com atenção e em total conformidade com os documentos oficiais. Ressaltamos que este é um <strong>documento oficial da Prefeitura</strong>, sendo indispensável que os dados estejam de acordo com os originais apresentados.
                        </Text>
                        <Text fontSize="sm" fontWeight="normal">
                          O fornecimento de informações incorretas, falsas ou em desacordo com a realidade poderá ser <strong>prejudicial ao(à) interessado(a)</strong>, ocasionando atrasos, indeferimentos ou outras consequências administrativas. Além disso, o ato de declarar informações falsas em documento público configura <strong>crime de falsidade ideológica</strong>, conforme previsto no <strong>artigo 299 do Código Penal Brasileiro.</strong>
                        </Text>
                      <Checkbox.Root>
                        <Checkbox.HiddenInput />
                        <Checkbox.Control />
                        <Checkbox.Label fontSize="sm" fontWeight="normal">Declaro que as informações conferem com meus documentos oficiais.</Checkbox.Label>
                        </Checkbox.Root>
                        </Field.Root>
                    </Stack>
      
                  </Steps.Content>
      
      
                  <Steps.CompletedContent>
                    <Link to="/carteirinhaGerada" flex={1} display="block">
                    <Button variant="solid">Gerar carteirinha</Button>
                    </Link>
                  </Steps.CompletedContent>
      
      
              </Stack>
          <ButtonGroup size="sm" variant="solid" mt="6">
            <Steps.PrevTrigger asChild>
                <Button>Anterior</Button>
            </Steps.PrevTrigger>
            <Steps.NextTrigger asChild>
                <Button>Próximo</Button>
            </Steps.NextTrigger>
          </ButtonGroup>
      
          </Box>
            </Card.Body>
      
          </Steps.Root>
      
            </Card.Root>
      </Stack>
      
        <Card.Root maxW="sm" maxH="sm">
          <Stack direction="row">
            {carteirinhaF && carteirinhaF}
            {carteirinhaV && carteirinhaV}
          </Stack>
      
        </Card.Root>
      </Stack>
    
  
  )
}

export default FormularioBase