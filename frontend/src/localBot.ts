// Motor de respuesta local (sin LLM): detecta intención con palabras clave y responde con datos reales.
// Sirve como respaldo si el LLM no está disponible.
import { type Point, type Incident, dailySummary, dayName, fmt, hhmm, days } from './analytics'

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
const DOW = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado']

function pickDays(q: string, all: string[]) {
  const n = norm(q)
  const out = new Set<string>()
  for (const m of n.matchAll(/\b(\d{1,2})\s*(de\s*)?feb/g)) out.add(`2026-02-${m[1].padStart(2, '0')}`)
  for (const m of n.matchAll(/2026-02-(\d{2})/g)) out.add(`2026-02-${m[1]}`)
  all.forEach(d => { if (n.includes(norm(dayName(d)))) out.add(d) })
  DOW.forEach(w => { if (n.includes(w)) all.filter(d => norm(dayName(d)) === w).forEach(d => out.add(d)) })
  return [...out].filter(d => all.includes(d))
}

export function answerLocal(q: string, all: Point[], inc: Incident[]): string {
  const n = norm(q)
  const ds = dailySummary(all, inc)
  const sel = pickDays(q, days(all))
  const scope = sel.length ? ds.filter(d => sel.includes(d.day)) : ds
  const pts = sel.length ? all.filter(p => sel.includes(p.day)) : all
  const scopeTxt = sel.length ? `el ${sel.map(d => `${dayName(d)} ${Number(d.slice(8))}`).join(', ')}` : 'todo el periodo (1–11 feb)'
  const hourM = n.match(/(?:a las|las)\s*(\d{1,2})/)

  if (/incidente|caida|caido|problema|anomal|falla|outage/.test(n)) {
    const ii = sel.length ? inc.filter(i => sel.includes(i.day)) : inc
    if (!ii.length) return `No detecté incidentes en ${scopeTxt}.`
    const top = [...ii].sort((a, b) => b.dropPct - a.dropPct).slice(0, 5)
    return `Detecté **${ii.length} incidentes** en ${scopeTxt} (${ii.reduce((s, i) => s + i.minutes, 0)} min en total). Los más fuertes:\n` +
      top.map(i => `• ${dayName(i.day)} ${Number(i.day.slice(8))} feb, ${hhmm(i.start)}–${hhmm(i.end)}: de ${fmt(i.baseline)} a ${fmt(i.minV)} tiendas (−${i.dropPct.toFixed(1)}%)`).join('\n')
  }
  if (hourM) {
    const h = Number(hourM[1])
    const hp = pts.filter(p => p.hour === h)
    if (!hp.length) return `No hay datos a las ${h}h (la plataforma no reporta entre ~00:06 y 06:11).`
    return `A las ${h}h, en ${scopeTxt}, hubo en promedio **${fmt(hp.reduce((s, p) => s + p.v, 0) / hp.length)} tiendas visibles** (mín ${fmt(Math.min(...hp.map(p => p.v)))}, máx ${fmt(Math.max(...hp.map(p => p.v)))}).`
  }
  if (/peor|menos|mas bajo|minimo/.test(n) && /dia/.test(n)) {
    const w = [...ds].sort((a, b) => a.peak - b.peak)[0]
    return `El día con menor pico fue **${dayName(w.day)} ${Number(w.day.slice(8))} feb**: ${fmt(w.peak)} tiendas a las ${w.peakT}.`
  }
  if (/mejor|mas alto|maximo|pico|max/.test(n)) {
    const b = [...scope].sort((a, b) => b.peak - a.peak)[0]
    return `El pico de ${scopeTxt} fue **${fmt(b.peak)} tiendas visibles** el ${dayName(b.day)} ${Number(b.day.slice(8))} feb a las ${b.peakT}.`
  }
  if (/minimo|menor|mas bajo/.test(n)) {
    const ops = pts.filter(p => p.hour >= 9 && p.hour <= 21)
    const m = ops.reduce((a, b) => (b.v < a.v ? b : a))
    return `El mínimo en horario operativo (9–21h) en ${scopeTxt} fue **${fmt(m.v)} tiendas** el ${dayName(m.day)} ${Number(m.day.slice(8))} a las ${hhmm(m.t)}.`
  }
  if (/promedio|media|normal|tipic/.test(n)) {
    return `Promedio de tiendas visibles (9–21h) en ${scopeTxt}: **${fmt(scope.reduce((s, d) => s + d.avg, 0) / scope.length)}**.\n` +
      scope.map(d => `• ${d.label}: ${fmt(d.avg)}`).join('\n')
  }
  if (/compar|fin de semana|semana|tendencia|resumen|dia/.test(n) || sel.length) {
    return `Resumen de ${scopeTxt}:\n` + scope.map(d => `• ${d.label}: pico ${fmt(d.peak)} (${d.peakT}), promedio ${fmt(d.avg)}, ${d.incidents} incidentes`).join('\n')
  }
  return 'Puedo responder sobre picos, mínimos, promedios, horas específicas ("¿cuántas tiendas a las 18?"), días ("¿cómo estuvo el domingo 8?") e incidentes/caídas. ¿Qué quieres saber?'
}
