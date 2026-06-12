import FormularioBase from "../components/FormularioBase"
import { Avatar, Stack, Image } from "@chakra-ui/react"
import { useState } from "react"

function FormGirassol() {

    const [endereco, setEndereco] = useState(null)

    const banner = (
    <Stack w="100%" h="140px">
        <Avatar.Root size="full" shape="rounded">
            <Avatar.Image src="src/assets/Banner girassol.png" />
            <Avatar.Fallback name="Nue Camp" />
        </Avatar.Root>
    </Stack>
    )

    const carteirinhaFrente = (
            <Image      
            src="src/assets/Girassol frente.png"
             />
        )

    const carteirinhaVerso = (
            <Image      
            src="src/assets/Girassol verso.png"
             />
        )    
    
    
      return <FormularioBase 
      banner={banner}
      onEnderecoEncontrado={(dados) => setEndereco(dados)}
      carteirinhaF={carteirinhaFrente}
      carteirinhaV={carteirinhaVerso}
     />
   
}

export default FormGirassol