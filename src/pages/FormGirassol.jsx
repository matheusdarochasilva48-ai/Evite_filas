import FormularioBase from "../components/FormularioBase"
import { Avatar, Stack } from "@chakra-ui/react"
import bannerGirassol from "../assets/Banner girassol.png"
import girassolFrente from "../assets/Girassol frente.png"
import girassolVerso from "../assets/Girassol verso.png"

function FormGirassol() {

    const banner = (
    <Stack w="100%" h="140px">
        <Avatar.Root size="full" shape="rounded">
            <Avatar.Image src={bannerGirassol} />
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