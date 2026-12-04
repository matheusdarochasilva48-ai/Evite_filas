import FormularioBase from "../components/FormularioBase"
import { Avatar, Stack } from "@chakra-ui/react"
import girassolFrente from "../assets/Girassol frente.png"
import girassolVerso from "../assets/Girassol verso.png"

function FormGirassol() {

    const banner = (
    <Stack w="100%" h="140px">
        <Avatar.Root size="full" shape="rounded">
            <Avatar.Image src="src/assets/Banner girassol.png" />
            <Avatar.Fallback name="Nue Camp" />
        </Avatar.Root>
    </Stack>
    )

      return <FormularioBase 
      banner={banner}
      tipoCarteirinha="girassol"
      imagemFrente={girassolFrente}
      imagemVerso={girassolVerso}
     />
   
}

export default FormGirassol