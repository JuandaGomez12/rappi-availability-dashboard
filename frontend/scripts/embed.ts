// Precalcula embeddings de las fichas RAG -> public/rag.json (el navegador solo embebe la pregunta).
import { readFileSync, writeFileSync } from 'fs'
import { pipeline } from '@huggingface/transformers'
import { buildDocs } from '../src/rag/docs'

const j = JSON.parse(readFileSync('public/data.json', 'utf8')) as { series: [string, number][] }
const pts = j.series.map(([t, v]) => ({ t, day: t.slice(0, 10), hour: Number(t.slice(11, 13)), v, ms: Date.parse(t + ':00-05:00') }))
const docs = buildDocs(pts)
const MODEL = 'Xenova/multilingual-e5-small'
const embed = await pipeline('feature-extraction', MODEL, { dtype: 'q8' })
const emb: number[][] = []
for (const d of docs) {
  const o = await embed('passage: ' + d.text, { pooling: 'mean', normalize: true })
  emb.push(Array.from(o.data as Float32Array).map(x => Math.round(x * 1e4) / 1e4))
}
writeFileSync('public/rag.json', JSON.stringify({ model: MODEL, docs, emb }))
console.log(docs.length, 'fichas indexadas')
