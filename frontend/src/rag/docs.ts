// Convierte la serie en "fichas" de texto para el RAG. Cada ficha = un hecho verificable.
import { type Point, type Incident, days, dayName, fmt, hhmm, detectIncidents } from '../analytics'

export type Doc = { id: string; title: string; text: string }

const avg = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0)
const pct = (a: number, b: number) => (b ? ((a - b) / b) * 100 : 0)
const sgn = (x: number) => `${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(1)}%`
const dd = (d: string) => `${dayName(d)} ${Number(d.slice(8))} de febrero de 2026 (${d})`
const weekend = (d: string) => ['sábado', 'domingo'].includes(dayName(d))
const estado = (dev: number) => (dev <= -25 ? 'CRÍTICO' : dev <= -10 ? 'BAJO' : dev >= 10 ? 'ALTO' : 'NORMAL')

export function buildDocs(all: Point[]): Doc[] {
  const docs: Doc[] = []
  const ds = days(all)
  const inc: Incident[] = detectIncidents(all, 0.1)
  const hours = [...new Set(all.map(p => p.hour))].sort((a, b) => a - b)
  const hourAvg = new Map(hours.map(h => [h, avg(all.filter(p => p.hour === h).map(p => p.v))]))
  const ops = (p: Point) => p.hour >= 9 && p.hour <= 21
  const dayStats = ds.map(d => {
    const dp = all.filter(p => p.day === d)
    const peak = dp.reduce((a, b) => (b.v > a.v ? b : a))
    const o = dp.filter(ops)
    const low = o.reduce((a, b) => (b.v < a.v ? b : a), o[0] ?? dp[0])
    return { d, peak, low, avg: avg(o.map(p => p.v)), first: dp[0], last: dp[dp.length - 1], inc: inc.filter(i => i.day === d) }
  })
  const globalAvg = avg(dayStats.map(s => s.avg))
  const gPeak = dayStats.reduce((a, b) => (b.peak.v > a.peak.v ? b : a))

  docs.push({ id: 'overview', title: 'Resumen general', text:
    `Resumen general del dataset de disponibilidad de tiendas Rappi. Métrica: tiendas visibles (online) en la app, medida cada 10 segundos y agregada por minuto. Periodo: domingo 1 a miércoles 11 de febrero de 2026, hora Bogotá. ` +
    `Cada día la plataforma reabre ~06:11 con pocas tiendas, sube en la mañana, llega al pico entre 15:00 y 17:00 y baja hasta ~00:06; no hay datos entre ~00:06 y 06:11. ` +
    `Pico máximo del periodo: ${fmt(gPeak.peak.v)} tiendas el ${dd(gPeak.d)} a las ${hhmm(gPeak.peak.t)}. Promedio diario 9-21h: ${fmt(globalAvg)} tiendas. Se detectaron ${inc.length} incidentes (caídas súbitas >10%).` })

  for (const s of dayStats) {
    docs.push({ id: `day-${s.d}`, title: `Día ${dayName(s.d)} ${Number(s.d.slice(8))} feb`, text:
      `Día ${dd(s.d)}, ${weekend(s.d) ? 'fin de semana' : 'entre semana'}. Pico: ${fmt(s.peak.v)} tiendas visibles a las ${hhmm(s.peak.t)}. ` +
      `Promedio 9-21h: ${fmt(s.avg)} tiendas (${sgn(pct(s.avg, globalAvg))} vs el promedio de todos los días). Mínimo en horario 9-21h: ${fmt(s.low.v)} a las ${hhmm(s.low.t)}. ` +
      `Primer dato ${hhmm(s.first.t)}, último dato ${hhmm(s.last.t)}. ` +
      (s.inc.length ? `Incidentes ese día: ${s.inc.map(i => `${hhmm(i.start)}-${hhmm(i.end)} caída de ${i.dropPct.toFixed(1)}%`).join('; ')}.` : 'Sin incidentes ese día.') })
    for (const h of hours) {
      const hp = all.filter(p => p.day === s.d && p.hour === h)
      if (!hp.length) continue
      const a = avg(hp.map(p => p.v)), dev = pct(a, hourAvg.get(h)!)
      docs.push({ id: `dh-${s.d}-${h}`, title: `${dayName(s.d)} ${Number(s.d.slice(8))} feb · ${h}h`, text:
        `${dd(s.d)} entre las ${h}:00 y las ${h}:59: promedio ${fmt(a)} tiendas visibles, mínimo ${fmt(Math.min(...hp.map(p => p.v)))}, máximo ${fmt(Math.max(...hp.map(p => p.v)))}. ` +
        `Frente al promedio de las ${h}h en todos los días (${fmt(hourAvg.get(h)!)}): ${sgn(dev)}. Estado: ${estado(dev)}.` })
    }
  }

  for (const h of hours) {
    const per = dayStats.map(s => ({ d: s.d, a: avg(all.filter(p => p.day === s.d && p.hour === h).map(p => p.v)) })).filter(x => x.a)
    const best = per.reduce((a, b) => (b.a > a.a ? b : a)), worst = per.reduce((a, b) => (b.a < a.a ? b : a))
    docs.push({ id: `h-${h}`, title: `Hora ${h}h (todos los días)`, text:
      `A las ${h} horas (${h}:00-${h}:59), promedio de todos los días: ${fmt(hourAvg.get(h)!)} tiendas visibles. Mejor día a esa hora: ${dd(best.d)} con ${fmt(best.a)}. Peor día: ${dd(worst.d)} con ${fmt(worst.a)}.` })
  }

  inc.forEach((i, k) => docs.push({ id: `inc-${k}`, title: `Incidente ${dayName(i.day)} ${Number(i.day.slice(8))} ${hhmm(i.start)}`, text:
    `Incidente / caída / falla detectada el ${dd(i.day)} de ${hhmm(i.start)} a ${hhmm(i.end)} (${i.minutes} minutos). Las tiendas visibles bajaron de ${fmt(i.baseline)} a ${fmt(i.minV)}: caída de ${i.dropPct.toFixed(1)}%, ${fmt(i.lost)} tiendas dejaron de verse. Severidad: ${i.dropPct > 40 ? 'CRÍTICA' : 'ALTA'}.` }))

  const rk = [...dayStats].sort((a, b) => b.peak.v - a.peak.v)
  docs.push({ id: 'rank', title: 'Ranking de días', text:
    `Ranking de días por pico de tiendas visibles (de mayor a menor): ${rk.map((s, i) => `${i + 1}. ${dayName(s.d)} ${Number(s.d.slice(8))} feb ${fmt(s.peak.v)}`).join('; ')}. Mejor día: ${dd(rk[0].d)}. Peor día: ${dd(rk[rk.length - 1].d)}.` })
  const we = dayStats.filter(s => weekend(s.d)), wd = dayStats.filter(s => !weekend(s.d))
  docs.push({ id: 'weekend', title: 'Fin de semana vs entre semana', text:
    `Comparación fin de semana vs entre semana. Fin de semana (sábado y domingo): promedio 9-21h ${fmt(avg(we.map(s => s.avg)))} tiendas, pico promedio ${fmt(avg(we.map(s => s.peak.v)))}. ` +
    `Entre semana (lunes a viernes): promedio 9-21h ${fmt(avg(wd.map(s => s.avg)))} tiendas, pico promedio ${fmt(avg(wd.map(s => s.peak.v)))}. Diferencia: ${sgn(pct(avg(we.map(s => s.avg)), avg(wd.map(s => s.avg))))} el fin de semana.` })
  docs.push({ id: 'incidents', title: 'Lista de incidentes', text:
    `Lista de todos los incidentes, caídas y fallas (${inc.length}), del más fuerte al más leve: ` +
    [...inc].sort((a, b) => b.dropPct - a.dropPct).map(i => `${dd(i.day)} ${hhmm(i.start)}-${hhmm(i.end)} −${i.dropPct.toFixed(1)}% (${i.minutes} min)`).join('; ') + '.' })
  return docs
}
