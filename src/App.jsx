import { BrowserRouter, Routes, Route } from "react-router-dom"

import Login from "./pages/Login"
import Home from "./pages/Home"
import FormCiptea from "./pages/FormCiptea"
import FormGirassol from "./pages/FormGirassol"
import CarteirinhaGerada from "./pages/CarteirinhaGerada"
import AtivarConta from "./pages/AtivarConta"
import PortalSolicitante from "./pages/PortalSolicitante"
import ConvitesEquipe from "./pages/ConvitesEquipe"
import CarteirinhaOficial from "./pages/CarteirinhaOficial"
function App() {
  return (

    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/Home" element={<Home />} />
        <Route path="/FormCiptea" element={<FormCiptea />} />
        <Route path="/FormGirassol" element={<FormGirassol />} />
        <Route path="/carteirinhaGerada" element={<CarteirinhaGerada />} />
        <Route path="/ativar" element={<AtivarConta />} />
        <Route path="/portal" element={<PortalSolicitante />} />
        <Route path="/equipe/convites" element={<ConvitesEquipe />} />
        <Route path="/carteirinha/:id" element={<CarteirinhaOficial />} />
        {/*<Route path="/Estudos" element={<Estudos />} />*/}
      </Routes>
    </BrowserRouter>
    
  )
}

export default App