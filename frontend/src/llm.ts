// LLM alojado: Qwen3.8-27B en Groq (API compatible con OpenAI), con streaming.
const KEY = import.meta.env.VITE_GROQ_KEY as string | undefined
const MODEL = 'qwen/qwen3.8-27b'
export const hasLLM = () => !!KEY
export const LLM_LABEL = 'Qwen3.8-27B · Groq'

export const SYSTEM = 'Eres el analista de datos de Rappi sobre disponibilidad de tiendas (tiendas visibles en la app). Responde en español, claro y corto (máximo 4 frases o viñetas "•"). Usa SOLO el DATO CALCULADO y las FICHAS; copia las cifras tal cual aparecen. Si la respuesta no está ahí, dilo. Si preguntan por causas, aclara que el dato solo muestra conteos y marca cualquier explicación como hipótesis. Puedes usar **negritas**.'

export async function askLLM(messages: { role: string; content: string }[], onToken: (t: string) => void) {
  const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({ model: MODEL, messages, temperature: 0.2, max_completion_tokens: 400, stream: true, reasoning_effort: 'none' }),
  })
  if (!r.ok || !r.body) throw new Error('LLM ' + r.status)
  const reader = r.body.getReader(); const dec = new TextDecoder()
  let buf = '', out = ''
  for (;;) {
    const { done, value } = await reader.read(); if (done) break
    buf += dec.decode(value, { stream: true })
    const lines = buf.split('\n'); buf = lines.pop() ?? ''
    for (const l of lines) {
      if (!l.startsWith('data: ') || l.includes('[DONE]')) continue
      const t = JSON.parse(l.slice(6)).choices?.[0]?.delta?.content
      if (t) { out += t; onToken(out.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trimStart()) }
    }
  }
  return out
}
