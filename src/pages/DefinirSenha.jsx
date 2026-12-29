import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { getSupabaseClient } from "../lib/supabase"

export default function DefinirSenha() {
  const navigate = useNavigate()
  const [senha, setSenha] = useState("")
  const [confirmar, setConfirmar] = useState("")
  const [erro, setErro] = useState("")
  const [salvando, setSalvando] = useState(false)

  async function salvar(e) {
    e.preventDefault()
    setErro("")
    if (senha.length < 6) { setErro("A senha precisa ter pelo menos 6 caracteres."); return }
    if (senha !== confirmar) { setErro("As senhas não são iguais."); return }
    setSalvando(true)
    const { error } = await getSupabaseClient().auth.updateUser({ password: senha })
    setSalvando(false)
    if (error) { setErro("Não foi possível salvar. O link pode ter expirado — peça um novo convite."); return }
    navigate("/equipe/convites")
  }

  return (
    <main style={{ maxWidth: 420, margin: "40px auto", padding: 20 }}>
      <h1 style={{ fontSize: 24 }}>Definir sua senha</h1>
      <p>Escolha a senha que você vai usar para entrar na área da equipe.</p>
      <form onSubmit={salvar} style={{ display: "grid", gap: 12 }}>
        <label>Nova senha
          <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} required style={{ width: "100%", padding: 10, marginTop: 4 }} />
        </label>
        <label>Repita a senha
          <input type="password" value={confirmar} onChange={(e) => setConfirmar(e.target.value)} required style={{ width: "100%", padding: 10, marginTop: 4 }} />
        </label>
        {erro && <p role="alert" style={{ color: "#b91c1c" }}>{erro}</p>}
        <button type="submit" disabled={salvando} style={{ padding: 12 }}>{salvando ? "Salvando..." : "Salvar senha e entrar"}</button>
      </form>
    </main>
  )
}
