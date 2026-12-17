// Lógica de datos: todo corre en el navegador sobre la serie por minuto.
export type Point = { t: string; day: string; hour: number; v: number; ms: number }
export type Incident = {
  day: string; start: string; end: string; minutes: number
  baseline: number; minV: number; dropPct: number; lost: number
}

const DOW = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
export const dayName = (day: string) => DOW[new Date(day + 'T12:00:00').getDay()]
export const dayLabel = (day: string) => `${dayName(day).slice(0, 3)} ${Number(day.slice(8))} feb`
export const fmt = (n: number) => Math.round(n).toLocaleString('es-CO')
export const fmtM = (n: number) => (n >= 1e6 ? (n / 1e6).toFixed(2) + ' M' : n >= 1e3 ? (n / 1e3).toFixed(0) + ' k' : String(Math.round(n)))
export const hhmm = (t: string) => t.slice(11, 16)

export async function loadData(): Promise<Point[]> {
  const r = await fetch(import.meta.env.BASE_URL + 'data.json')
  const j = (await r.json()) as { series: [string, number][] }
  return j.series.map(([t, v]) => ({ t, day: t.slice(0, 10), hour: Number(t.slice(11, 13)), v, ms: Date.parse(t + ':00-05:00') }))
}

export const days = (pts: Point[]) => [...new Set(pts.map(p => p.day))]

export function filterPts(pts: Point[], sel: Set<string>, h0: number, h1: number) {
  return pts.filter(p => sel.has(p.day) && p.hour >= h0 && p.hour <= h1)
}

const avg = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0)
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0 }
const OPS = (p: Point) => p.hour >= 9 && p.hour <= 21 // horario operativo para mín / incidentes

// Incidente = caída súbita: el valor baja más de `th` frente a la mediana de los `win` minutos previos.
export function detectIncidents(pts: Point[], th = 0.15, win = 15): Incident[] {
  const out: Incident[] = []
  let cur: Incident | null = null
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]
    const prev: number[] = []
    for (let j = i - 1; j >= 0 && prev.length < win; j--) {
      if (pts[j].day !== p.day || p.ms - pts[j].ms > (win + 30) * 60000) break
      prev.push(pts[j].v)
    }
    const base: number = cur ? (cur as Incident).baseline : median(prev)
    const flagged = OPS(p) && prev.length >= win / 2 && p.v < (1 - th) * base
    if (flagged) {
      if (cur && cur.day === p.day && p.ms - Date.parse(cur.end + ':00-05:00') <= 5 * 60000) {
        cur.end = p.t; cur.minutes++
        if (p.v < cur.minV) cur.minV = p.v
      } else {
        cur = { day: p.day, start: p.t, end: p.t, minutes: 1, baseline: base, minV: p.v, dropPct: 0, lost: 0 }
        out.push(cur)
      }
      cur.dropPct = (1 - cur.minV / cur.baseline) * 100
      cur.lost = cur.baseline - cur.minV
    } else if (cur && p.ms - Date.parse(cur.end + ':00-05:00') > 5 * 60000) cur = null
  }
  return out
}

export function kpis(pts: Point[], inc: Incident[]) {
  if (!pts.length) return null
  const peak = pts.reduce((a, b) => (b.v > a.v ? b : a))
  const ops = pts.filter(OPS)
  const low = (ops.length ? ops : pts).reduce((a, b) => (b.v < a.v ? b : a))
  const incMin = inc.reduce((s, i) => s + i.minutes, 0)
  return {
    last: pts[pts.length - 1], peak, low,
    avg: avg(pts.map(p => p.v)),
    incidents: inc.length, incMin,
    worst: inc.reduce((a, b) => (!a || b.dropPct > a.dropPct ? b : a), null as Incident | null),
    uptime: ops.length ? 100 * (1 - incMin / ops.length) : 100,
  }
}

export function dailySummary(pts: Point[], inc: Incident[]) {
  return days(pts).map(d => {
    const dp = pts.filter(p => p.day === d)
    const peak = dp.reduce((a, b) => (b.v > a.v ? b : a))
    const di = inc.filter(i => i.day === d)
    return { day: d, label: dayLabel(d), peak: peak.v, peakT: hhmm(peak.t), avg: avg(dp.filter(OPS).map(p => p.v)), incidents: di.length, incMin: di.reduce((s, i) => s + i.minutes, 0) }
  })
}

export function hourlyProfile(pts: Point[]) {
  const by = new Map<number, number[]>()
  pts.forEach(p => by.set(p.hour, [...(by.get(p.hour) ?? []), p.v]))
  return [...by.entries()].sort((a, b) => a[0] - b[0]).map(([h, v]) => ({ hour: `${String(h).padStart(2, '0')}h`, avg: avg(v) }))
}

// Serie para el gráfico: se baja la resolución para no dibujar 11k puntos.
export function downsample(pts: Point[], max = 900) {
  const step = Math.max(1, Math.ceil(pts.length / max))
  const out: { i: number; t: string; label: string; v: number }[] = []
  for (let i = 0; i < pts.length; i += step) {
    const chunk = pts.slice(i, i + step)
    const m = chunk.reduce((a, b) => (b.v < a.v ? b : a)) // conserva caídas
    out.push({ i: out.length, t: m.t, label: `${dayLabel(m.day)} ${hhmm(m.t)}`, v: m.v })
  }
  return out
}

// Contexto compacto que se le pasa al LLM (y que usa el motor local).
export function buildContext(all: Point[], inc: Incident[], view: { days: string[]; h0: number; h1: number }) {
  const ds = dailySummary(all, inc)
  const hp = hourlyProfile(all)
  const hourlyByDay = days(all).map(d => {
    const dp = all.filter(p => p.day === d)
    const hs = [...new Set(dp.map(p => p.hour))]
    return `${d} (${dayName(d)}): ` + hs.map(h => `${h}h=${fmtM(avg(dp.filter(p => p.hour === h).map(p => p.v)))}`).join(', ')
  })
  return [
    'DATASET: métrica synthetic_monitoring_visible_stores = número de tiendas visibles (online) en la app Rappi, medido cada 10 s, agregado por minuto. Zona horaria Bogotá (GMT-5). Rango 2026-02-01 06:11 a 2026-02-11 15:00. Sin datos ~00:06-06:11 cada noche (la plataforma cierra y reabre).',
    `VISTA ACTUAL DEL DASHBOARD: días ${view.days.join(', ')}; horas ${view.h0}h-${view.h1}h.`,
    'RESUMEN DIARIO (pico, hora pico, promedio 9-21h, incidentes, minutos en incidente):',
    ...ds.map(d => `${d.day} ${dayName(d.day)}: pico ${fmt(d.peak)} a las ${d.peakT}, promedio ${fmt(d.avg)}, ${d.incidents} incidentes, ${d.incMin} min`),
    'PROMEDIO POR HORA (todos los días): ' + hp.map(h => `${h.hour}=${fmtM(h.avg)}`).join(', '),
    'PROMEDIO POR HORA POR DÍA:', ...hourlyByDay,
    'INCIDENTES (caída súbita >umbral vs mediana de los 15 min previos):',
    ...inc.map(i => `${i.day} ${hhmm(i.start)}-${hhmm(i.end)} (${i.minutes} min): de ${fmt(i.baseline)} a ${fmt(i.minV)} tiendas (-${i.dropPct.toFixed(1)}%, ${fmt(i.lost)} tiendas perdidas)`),
  ].join('\n')
}

// Mapa de calor: promedio por día×hora y desviación vs el promedio de esa hora en todos los días.
export function heatmap(all: Point[]) {
  const hours = [...new Set(all.map(p => p.hour))].sort((a, b) => a - b).filter(h => h >= 7)
  const cell = new Map<string, number[]>()
  all.forEach(p => { const k = p.day + '|' + p.hour; cell.set(k, [...(cell.get(k) ?? []), p.v]) })
  const hAvg = new Map(hours.map(h => [h, avg(all.filter(p => p.hour === h).map(p => p.v))]))
  return {
    hours,
    rows: days(all).map(day => ({ day, cells: hours.map(h => { const v = cell.get(day + '|' + h); if (!v) return null; const a = avg(v); return { avg: a, dev: ((a - hAvg.get(h)!) / hAvg.get(h)!) * 100 } }) })),
  }
}
