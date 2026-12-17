// Chat con LLM. Orden: 1) endpoint serverless propio (key escondida), 2) key que el usuario pega (Gemini), 3) motor local.
export type Msg = { role: 'user' | 'assistant'; content: string }

const SYSTEM = `Eres el analista de datos de Rappi para disponibilidad de tiendas. Respondes en español, corto y concreto (máx 6 líneas), con cifras exactas del CONTEXTO.
Usa solo el CONTEXTO; si algo no está, dilo. Formatea números con separador de miles. Puedes usar **negritas** y viñetas "•".
Si te preguntan por causas, aclara que el dato solo muestra el conteo de tiendas visibles y propone hipótesis marcadas como hipótesis.`

const API = import.meta.env.VITE_CHAT_API as string | undefined
export const getKey = () => localStorage.getItem('gemini_key') ?? ''
export const setKey = (k: string) => (k ? localStorage.setItem('gemini_key', k) : localStorage.removeItem('gemini_key'))
export const llmMode = () => (API ? 'server' : getKey() ? 'gemini' : 'local')

export async function askLLM(question: string, context: string, history: Msg[]): Promise<string> {
  if (API) {
    const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question, context, history, system: SYSTEM }) })
    if (!r.ok) throw new Error('API ' + r.status)
    return (await r.json()).answer
  }
  const key = getKey()
  if (!key) throw new Error('no-llm')
  const contents = [
    ...history.slice(-6).map(m => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.content }] })),
    { role: 'user', parts: [{ text: `CONTEXTO:\n${context}\n\nPREGUNTA: ${question}` }] },
  ]
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: SYSTEM }] }, contents, generationConfig: { temperature: 0.2 } }),
  })
  if (!r.ok) throw new Error('Gemini ' + r.status)
  const j = await r.json()
  return j.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') || 'Sin respuesta.'
}
