import { BrowserRouter, Routes, Route } from "react-router-dom"

import Login from "./pages/Login"
import Home from "./pages/Home"
import FormCiptea from "./pages/FormCiptea"
import FormGirassol from "./pages/FormGirassol"
import CarteirinhaGerada from "./pages/CarteirinhaGerada"
{/*import Estudos from "./pages/Estudos"*/}

function App() {
  return (

    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/Home" element={<Home />} />
        <Route path="/FormCiptea" element={<FormCiptea />} />
        <Route path="/FormGirassol" element={<FormGirassol />} />
        <Route path="/carteirinhaGerada" element={<CarteirinhaGerada />} />
        {/*<Route path="/Estudos" element={<Estudos />} />*/}
      </Routes>
    </BrowserRouter>
    
  )
}

export default App