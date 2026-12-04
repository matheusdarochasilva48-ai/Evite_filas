import { createClient } from "@supabase/supabase-js"

let client

export function getSupabaseClient() {
  if (client) return client

  const url = import.meta.env.VITE_SUPABASE_URL?.trim()
  const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

  if (!url || !publishableKey) {
    throw new Error(
      "Supabase não configurado. Copie .env.example para .env.local e informe a URL do projeto e a chave publicável.",
    )
  }

  client = createClient(url, publishableKey)
  return client
}
