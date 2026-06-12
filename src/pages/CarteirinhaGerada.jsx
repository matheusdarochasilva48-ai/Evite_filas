import { Text, Timeline } from "@chakra-ui/react"
import { LuCheck} from "react-icons/lu"
import { FaIdCard } from "react-icons/fa";
import { useNavigate } from "react-router-dom"
import { Button, Stack } from '@chakra-ui/react'

function CarteirinhaGerada(){
const navigate = useNavigate()

    return (
        
    <Timeline.Root maxW="600px" size="xl" >
        <Stack gap="4">
            <Button
                onClick={() => navigate("/home")}
                variant="surface">Página inicial
            </Button>
            
                  <Timeline.Item>
            <Timeline.Connector>
              <Timeline.Separator />
              <Timeline.Indicator>
                <LuCheck size="20" />
              </Timeline.Indicator>
            </Timeline.Connector>
            <Timeline.Content>
              <Timeline.Title>Seu pedido foi encaminhado para a confecção</Timeline.Title>
              <Timeline.Description>13th May 2021</Timeline.Description>
              <Text textStyle="md">
                Compareça para retirada apenas após a confirmação da emissão da carteirinha pelo WhatsApp.
              </Text>

              <Text textStyle="sm">
                A confecção da sua carteirinha leva <strong>em média</strong> 5 dias úteis.
              </Text>
            </Timeline.Content>
                  </Timeline.Item>
            
                  <Timeline.Item>
            <Timeline.Connector>
              <Timeline.Separator />
              <Timeline.Indicator>
                <LuCheck size="20" />
              </Timeline.Indicator>
            </Timeline.Connector>
            <Timeline.Content>
              <Timeline.Title textStyle="sm">Laudo analisado</Timeline.Title>
              <Timeline.Description>18th May 2021</Timeline.Description>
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
              <Timeline.Title textStyle="sm">Disponivel para retirada</Timeline.Title>
              <Timeline.Description>20th May 2021, 10:30am</Timeline.Description>
            </Timeline.Content>
                  </Timeline.Item>
        </Stack>
      
    </Timeline.Root>
  )

}

export default CarteirinhaGerada