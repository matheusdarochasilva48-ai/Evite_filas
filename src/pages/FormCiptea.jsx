import FormularioBase from "../components/FormularioBase"
import { Avatar, Stack } from "@chakra-ui/react"
import cipteaFrente from "../assets/Ciptea frente.png"
import cipteaVerso from "../assets/Ciptea verso.png"

function FormCiptea() {
    const banner = (
    <Stack h="140px">
        <Avatar.Root size="full" shape="rounded">
            <Avatar.Image src="src/assets/banner ciptea.png" />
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