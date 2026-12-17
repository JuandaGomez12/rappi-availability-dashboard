// Web Worker: RAG completo en el navegador. Embeddings (e5-small) para recuperar fichas + Qwen2.5 para redactar.
import { pipeline, TextStreamer, type FeatureExtractionPipeline, type TextGenerationPipeline } from '@huggingface/transformers'
import type { Doc } from './docs'

const EMB_MODEL = 'Xenova/multilingual-e5-small'
// Qwen2.5-1.5B-Instruct en WebGPU (el 0.5B probado inventaba cifras).
const LLM_GPU = 'onnx-community/Qwen2.5-1.5B-Instruct'

let embed: FeatureExtractionPipeline | null = null
let llm: TextGenerationPipeline | null = null
let docs: Doc[] = []
let emb: number[][] = []

const post = (m: unknown) => (self as unknown as Worker).postMessage(m)
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

async function init(base: string) {
  const r = await (await fetch(base + 'rag.json')).json()
  docs = r.docs; emb = r.emb
  const hasGPU = 'gpu' in navigator && !!(await (navigator as unknown as { gpu: { requestAdapter(): Promise<unknown> } }).gpu.requestAdapter().catch(() => null))
  const progress = (name: string) => (p: { status: string; progress?: number; file?: string }) => {
    if (p.status === 'progress' && p.file?.endsWith('.onnx')) post({ type: 'progress', name, pct: p.progress ?? 0 })
  }
  embed = (await pipeline('feature-extraction', EMB_MODEL, { dtype: 'q8', progress_callback: progress('Embeddings') })) as FeatureExtractionPipeline
  // Sin WebGPU no se carga el LLM: un modelo pequeño en CPU inventa cifras. Se responde con RAG + dato exacto.
  if (hasGPU) llm = (await pipeline('text-generation', LLM_GPU, { dtype: 'q4', device: 'webgpu', progress_callback: progress('Qwen2.5') })) as TextGenerationPipeline // q4 (activaciones fp32): q4f16 da basura en GPUs Intel
  post({ type: 'ready', model: hasGPU ? 'Qwen2.5-1.5B' : 'Sin GPU: RAG + dato exacto', device: hasGPU ? 'WebGPU' : 'CPU', docs: docs.length })
}

function retrieve(qv: number[], q: string, k = 6) {
  const n = norm(q)
  const dayNums = [...n.matchAll(/\b(\d{1,2})\s*(de\s*)?feb/g)].map(m => m[1].padStart(2, '0'))
  const hourM = n.match(/(?:a las|las|hora)\s*(\d{1,2})/)
  const scored = docs.map((d, i) => {
    let s = emb[i].reduce((acc, x, j) => acc + x * qv[j], 0)
    const dn = norm(d.text)
    if (dayNums.some(x => d.id.includes(`2026-02-${x}`))) s += 0.04
    for (const w of ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado']) if (n.includes(w) && dn.startsWith(w)) s += 0.03
    if (hourM && d.id.endsWith(`-${Number(hourM[1])}`)) s += 0.04
    return { d, s }
  })
  return scored.sort((a, b) => b.s - a.s).slice(0, k).map(x => x.d)
}

async function ask(id: number, q: string, history: { role: string; content: string }[], calc: string) {
  const o = await embed!('query: ' + q, { pooling: 'mean', normalize: true })
  const top = retrieve(Array.from(o.data as Float32Array), q)
  post({ type: 'sources', id, sources: top.map(d => ({ id: d.id, title: d.title, text: d.text })) })
  if (!llm) { post({ type: 'token', id, t: calc }); post({ type: 'done', id }); return }
  const messages = [
    { role: 'system', content: 'Eres el analista de datos de Rappi sobre disponibilidad de tiendas. Responde en español, en máximo 4 frases, usando SOLO el DATO CALCULADO y las FICHAS. Copia las cifras exactamente como aparecen. Si la respuesta no está en las fichas, di que no tienes ese dato.' },
    ...history.slice(-4),
    { role: 'user', content: `DATO CALCULADO (exacto, priorízalo): ${calc}\n\nFICHAS:\n${top.map((d, i) => `[${i + 1}] ${d.text}`).join('\n')}\n\nPREGUNTA: ${q}` },
  ]
  const streamer = new TextStreamer(llm!.tokenizer, { skip_prompt: true, skip_special_tokens: true, callback_function: (t: string) => post({ type: 'token', id, t }) })
  await llm!(messages, { max_new_tokens: 220, do_sample: false, repetition_penalty: 1.1, streamer })
  post({ type: 'done', id })
}

self.onmessage = async (e: MessageEvent) => {
  const m = e.data
  try {
    if (m.type === 'init') await init(m.base)
    if (m.type === 'ask') await ask(m.id, m.q, m.history, m.calc)
  } catch (err) {
    post({ type: 'error', id: m.id, error: String(err) })
  }
}
