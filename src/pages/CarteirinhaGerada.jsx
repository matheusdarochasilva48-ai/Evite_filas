import { Text, Timeline } from "@chakra-ui/react"
import { LuCheck, LuClock } from "react-icons/lu"
import { FaIdCard } from "react-icons/fa";
import { useNavigate } from "react-router-dom"
import { Button, Stack } from '@chakra-ui/react'
import { useMemo, useState } from "react"
import {
    apagarDadosResponsavel,
    lerDadosResponsavel,
    marcarRepetirDadosResponsavel,
    VALIDADE_DADOS_RESPONSAVEL_DIAS,
} from "../lib/dadosResponsavel"

function adicionarDiasUteis(dataInicial, quantidade) {
    const data = new Date(dataInicial)
    let diasAdicionados = 0

    while (diasAdicionados < quantidade) {
        data.setDate(data.getDate() + 1)
        if (data.getDay() !== 0 && data.getDay() !== 6) {
            diasAdicionados += 1
        }
    }

    return data
}

function formatarData(data) {
    return new Intl.DateTimeFormat("pt-BR", {
        day: "numeric",
        month: "long",
        year: "numeric",
    }).format(data)
}

function carregarSolicitacao() {
    const dadosDaSessao = sessionStorage.getItem("ultimaSolicitacao")
    const dadosLegados = localStorage.getItem("ultimaSolicitacao")
    localStorage.removeItem("ultimaSolicitacao")

    if (dadosDaSessao) return JSON.parse(dadosDaSessao)
    if (!dadosLegados) return null

    const solicitacaoLegada = JSON.parse(dadosLegados)
    const resumo = {
        protocolo: solicitacaoLegada.protocolo,
        nome: solicitacaoLegada.nome,
        criadoEm: solicitacaoLegada.criadoEm,
        status: solicitacaoLegada.status,
    }
    sessionStorage.setItem("ultimaSolicitacao", JSON.stringify(resumo))
    return resumo
}

function CarteirinhaGerada(){
const navigate = useNavigate()
const solicitacao = useMemo(() => {
    return carregarSolicitacao()
}, [])
const [dadosResponsavelSalvos, setDadosResponsavelSalvos] = useState(() => lerDadosResponsavel())
const [avisoDadosApagados, setAvisoDadosApagados] = useState(false)
const datas = useMemo(() => {
    if (!solicitacao?.criadoEm) return null

    const recebida = new Date(solicitacao.criadoEm)
    if (Number.isNaN(recebida.getTime())) return null

    return {
        recebida: formatarData(recebida),
        previsaoRetirada: formatarData(adicionarDiasUteis(recebida, 5)),
    }
}, [solicitacao])

    return (
        
    <Timeline.Root maxW="600px" size="xl" >
        <Stack gap="4">
            {solicitacao && (
              <Text textStyle="lg">
                <strong>Protocolo:</strong> {solicitacao.protocolo}
                {solicitacao.nome && ` — ${solicitacao.nome}`}
              </Text>
            )}
            {dadosResponsavelSalvos && (
              <Stack gap="2" borderWidth="1px" borderColor="green.300" bg="green.50" borderRadius="md" p="3">
                <Text fontSize="sm" color="green.900">
                  Para outra criança sob sua responsabilidade, você pode repetir
                  responsável, contatos e endereço. Esses dados ficam salvos
                  neste aparelho por até {VALIDADE_DADOS_RESPONSAVEL_DIAS} dias;
                  dados da criança, filiação, foto e laudo começam limpos.
                  Se o aparelho for compartilhado, apague os dados salvos.
                </Text>
                <Button
                    colorPalette="green"
                    whiteSpace="normal"
                    h="auto"
                    py="3"
                    onClick={() => {
                        marcarRepetirDadosResponsavel()
                        navigate("/")
                    }}>
                    Fazer outra carteirinha com os mesmos dados do responsável
                </Button>
                <Button
                    variant="outline"
                    colorPalette="red"
                    whiteSpace="normal"
                    h="auto"
                    py="2"
                    onClick={() => {
                        apagarDadosResponsavel()
                        setDadosResponsavelSalvos(null)
                        setAvisoDadosApagados(true)
                    }}>
                    Apagar dados salvos deste aparelho
                </Button>
              </Stack>
            )}
            {avisoDadosApagados && (
              <Text fontSize="sm" color="green.800" role="status">
                Dados do responsável apagados deste aparelho.
              </Text>
            )}
            <Button
                onClick={() => navigate("/")}
                variant="surface">Página inicial
            </Button>
            <Button
                onClick={() => navigate("/login")}
                variant="outline">Já recebeu convite? Acompanhar pedido
            </Button>
            
                  <Timeline.Item>
            <Timeline.Connector>
              <Timeline.Separator />
              <Timeline.Indicator>
                <LuCheck size="20" />
              </Timeline.Indicator>
            </Timeline.Connector>
            <Timeline.Content>
              <Timeline.Title>Solicitação recebida</Timeline.Title>
              <Timeline.Description>{datas?.recebida || "Data não disponível"}</Timeline.Description>
              <Text textStyle="md">
                Acompanhe a análise da documentação e aguarde a confirmação antes de ir retirar a carteirinha.
              </Text>

              <Text textStyle="sm">
                A confecção leva em média 5 dias úteis. Essa estimativa não considera feriados.
              </Text>
            </Timeline.Content>
                  </Timeline.Item>
            
                  <Timeline.Item>
            <Timeline.Connector>
              <Timeline.Separator />
              <Timeline.Indicator>
                <LuClock size="20" />
              </Timeline.Indicator>
            </Timeline.Connector>
            <Timeline.Content>
              <Timeline.Title textStyle="sm">Análise da documentação</Timeline.Title>
              <Timeline.Description>Aguardando análise</Timeline.Description>
            </Timeline.Content>
                  </Timeline.Item>
            
                  <Timeline.Item>
            <Timeline.Connector>
              <Timeline.Separator />
              <Timeline.Indicator>
                <FaIdCard size="20"/>
              </Timeline.Indicator>
            </Timeline.Connector>
            <Timeline.Content>
              <Timeline.Title textStyle="sm">Previsão para disponibilidade</Timeline.Title>
              <Timeline.Description>
                {datas?.previsaoRetirada || "Será calculada após o envio da solicitação"}
              </Timeline.Description>
              <Text textStyle="sm">
                A data é estimada e pode mudar após a análise dos documentos.
              </Text>
            </Timeline.Content>
                  </Timeline.Item>
        </Stack>
      
    </Timeline.Root>
  )

}

export default CarteirinhaGerada