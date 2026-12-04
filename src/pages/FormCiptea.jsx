import FormularioBase from "../components/FormularioBase"
import { Avatar, Stack } from "@chakra-ui/react"
import bannerCiptea from "../assets/banner ciptea.png"
import cipteaFrente from "../assets/Ciptea frente.png"
import cipteaVerso from "../assets/Ciptea verso.png"

function FormCiptea() {
    const banner = (
    <Stack h="140px">
        <Avatar.Root size="full" shape="rounded">
            <Avatar.Image src={bannerCiptea} />
        </Avatar.Root>
    </Stack>
    )

  return <FormularioBase 
  banner={banner}
  tipoCarteirinha="ciptea"
  imagemFrente={cipteaFrente}
  imagemVerso={cipteaVerso}
 />
          
}

export default FormCiptea