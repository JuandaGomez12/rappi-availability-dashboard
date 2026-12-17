// Recuperación RAG léxica (BM25) en el navegador: instantánea, sin descargar modelos (apto para celular).
import type { Doc } from './docs'

const STOP = new Set('el la los las de del en y a al que cual cuál cuales como cómo fue fueron hay habia había por para con un una unos unas se su sus es son lo me mi tu te qué que o u e muy mas más menos sobre entre'.split(' '))
export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
const tokens = (s: string) => norm(s).replace(/[^a-z0-9ñ\s]/g, ' ').split(/\s+/).filter(t => t && !STOP.has(t))

export function makeIndex(docs: Doc[]) {
  const toks = docs.map(d => tokens(d.title + ' ' + d.text))
  const df = new Map<string, number>()
  toks.forEach(ts => new Set(ts).forEach(t => df.set(t, (df.get(t) ?? 0) + 1)))
  const avgLen = toks.reduce((s, t) => s + t.length, 0) / toks.length
  const N = docs.length

  return function search(q: string, k = 6): Doc[] {
    const qt = tokens(q)
    const n = norm(q)
    const dayNums = [...n.matchAll(/\b(\d{1,2})\s*(de\s*)?feb/g)].map(m => m[1].padStart(2, '0'))
    const dayOnly = [...n.matchAll(/\b(?:domingo|lunes|martes|miercoles|jueves|viernes|sabado)\s+(\d{1,2})\b/g)].map(m => m[1].padStart(2, '0'))
    const hourM = n.match(/(?:a las|las|hora|las)\s*(\d{1,2})\b/)
    const scored = docs.map((d, i) => {
      const tf = new Map<string, number>()
      toks[i].forEach(t => tf.set(t, (tf.get(t) ?? 0) + 1))
      let s = 0
      for (const t of qt) {
        const f = tf.get(t); if (!f) continue
        const idf = Math.log(1 + (N - (df.get(t) ?? 0) + 0.5) / ((df.get(t) ?? 0) + 0.5))
        s += idf * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * toks[i].length / avgLen))
      }
      const days = [...dayNums, ...dayOnly]
      if (days.some(x => d.id.includes(`2026-02-${x}`))) s += 4
      if (hourM && d.id.endsWith(`-${Number(hourM[1])}`)) s += 4
      if (/incidente|caida|falla|problema|peor/.test(n) && d.id.startsWith('inc')) s += 3
      if (/fin de semana|entre semana/.test(n) && d.id === 'weekend') s += 6
      if (/mejor|peor|ranking|pico/.test(n) && d.id === 'rank') s += 2
      return { d, s }
    })
    return scored.sort((a, b) => b.s - a.s).slice(0, k).map(x => x.d)
  }
}
