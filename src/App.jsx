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
import DefinirSenha from "./pages/DefinirSenha"
function App() {
  // Aviso só no build de teste (VITE_AMBIENTE_TESTE=1): o preview aponta
  // para o banco real, então nada de solicitação real nem mudar status.
  const ambienteTeste = import.meta.env.VITE_AMBIENTE_TESTE === "1"
  return (
    <>
      {ambienteTeste && (
        <div
          role="alert"
          style={{
            background: "#7c2d12",
            color: "#fff7ed",
            padding: "10px 14px",
            textAlign: "center",
            fontWeight: 600,
            fontSize: 14,
            lineHeight: 1.4,
          }}
        >
          VERSÃO DE TESTE — aponta para o banco real. Não envie solicitação
          real nem mude status na equipe.
        </div>
      )}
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
        <Route path="/definir-senha" element={<DefinirSenha />} />
        <Route path="/carteirinha/:id" element={<CarteirinhaOficial />} />
        {/*<Route path="/Estudos" element={<Estudos />} />*/}
      </Routes>
      <footer style={{ textAlign: "center", padding: "18px 14px 26px", fontSize: 13, lineHeight: 1.6, color: "#64748b" }}>
        Evite Filas © {new Date().getFullYear()} Matheus da Rocha Silva
        <br />
        Desenvolvido por Matheus da Rocha Silva ·{" "}
        <a href="mailto:matheusdarochasilva48@gmail.com" style={{ color: "#475569", textDecoration: "underline" }}>
          matheusdarochasilva48@gmail.com
        </a>
        <br />
        <a href="https://www.linkedin.com/in/matheus-da-rocha-silva-50916622b" target="_blank" rel="noreferrer" style={{ color: "#475569", textDecoration: "underline" }}>
          LinkedIn
        </a>
        {" · "}
        <a href="https://github.com/matheusdarochasilva48-ai" target="_blank" rel="noreferrer" style={{ color: "#475569", textDecoration: "underline" }}>
          GitHub
        </a>
      </footer>
    </BrowserRouter>
    </>
  )
}

export default App