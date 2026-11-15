import FormularioBase from "../components/FormularioBase"
import { Avatar, Stack, Image } from "@chakra-ui/react"
import { useState } from "react"

function FormCiptea() {

    const [endereco, setEndereco] = useState(null)
    

    const banner = (
    <Stack h="140px">
        <Avatar.Root size="full" shape="rounded">
            <Avatar.Image src="src/assets/banner ciptea.png" />
        </Avatar.Root>
    </Stack>
    )

    const carteirinhaFrente = (
        <Image      
        src="src/assets/Ciptea frente.png"
        w="250px"
         />
    )

    const carteirinhaVerso = (
        <Image      
        src="src/assets/Ciptea verso.png"
        w="250px"   
         />
        ) 

  return <FormularioBase 
  banner={banner}
  onEnderecoEncontrado={(dados) => setEndereco(dados)}
  carteirinhaF={carteirinhaFrente}
  carteirinhaV={carteirinhaVerso}
 />
          
}

export default FormCiptea