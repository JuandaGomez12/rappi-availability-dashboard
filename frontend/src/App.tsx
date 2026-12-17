import { useEffect, useMemo, useState } from 'react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Activity, AlertTriangle, Clock, FlaskConical, Store, TrendingDown, TrendingUp, RotateCcw, Siren, Info, SlidersHorizontal, CalendarDays, Clock3, ChevronDown } from 'lucide-react'
import { type Point, loadData, days as getDays, filterPts, detectIncidents, kpis, dailySummary, hourlyProfile, downsample, heatmap, dayLabel, dayName, fmt, fmtM, hhmm } from './analytics'
import { ChatWidget } from './Chat'

export default function App() {
  const [all, setAll] = useState<Point[]>([])
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [h0, setH0] = useState(6)
  const [h1, setH1] = useState(23)
  const [th, setTh] = useState(15)
  const [pie, setPie] = useState<number | null>(null)
  const [mob, setMob] = useState(() => window.innerWidth < 640)
  useEffect(() => { const f = () => setMob(window.innerWidth < 640); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f) }, [])
  const [scenario, setScenario] = useState(false)
  const [hourType, setHourType] = useState<'bar' | 'area'>('bar')
  const [dayType, setDayType] = useState<'bar' | 'line'>('bar')
  const [menu, setMenu] = useState<'days' | 'hours' | 'th' | null>(null)

  useEffect(() => { loadData().then(p => { setAll(p); setSel(new Set(getDays(p))) }) }, [])

  const allDays = useMemo(() => getDays(all), [all])
  const incAll = useMemo(() => detectIncidents(all, th / 100), [all, th])
  const view = useMemo(() => filterPts(all, sel, h0, h1), [all, sel, h0, h1])
  const inc = useMemo(() => incAll.filter(i => sel.has(i.day) && Number(i.start.slice(11, 13)) >= h0 && Number(i.start.slice(11, 13)) <= h1), [incAll, sel, h0, h1])
  const k = useMemo(() => kpis(view, inc), [view, inc])
  const daily = useMemo(() => dailySummary(view, inc), [view, inc])
  const hourly = useMemo(() => hourlyProfile(view), [view])
  const chart = useMemo(() => downsample(view), [view])
  const idx = (t: string) => { const j = chart.findIndex(c => c.t >= t); return j < 0 ? chart.length - 1 : j }
  const heat = useMemo(() => heatmap(all), [all])
  const critical = inc.filter(i => i.dropPct > 40)
  const states = useMemo(() => {
    const cells = heat.rows.filter(r => sel.has(r.day)).flatMap(r => r.cells).filter(c => c) as { dev: number }[]
    const defs = [['Crítico', '#ef4444', (d: number) => d <= -25], ['Bajo', '#fb923c', (d: number) => d > -25 && d <= -10], ['Normal', '#a7f3d0', (d: number) => d > -10 && d < 10], ['Alto', '#10b981', (d: number) => d >= 10]] as const
    return defs.map(([label, color, f]) => { const n = cells.filter(c => f(c.dev)).length; return { label, color, n, pct: cells.length ? (100 * n) / cells.length : 0 } })
  }, [heat, sel])

  const toggle = (d: string) => { const s = new Set(sel); if (s.has(d)) s.delete(d); else s.add(d); if (s.size) setSel(s) }
  const loadScenario = () => { setSel(new Set(['2026-02-08', '2026-02-10'])); setH0(8); setH1(22); setTh(15); setScenario(true) }
  const reset = () => { setSel(new Set(allDays)); setH0(6); setH1(23); setTh(15); setScenario(false) }

  if (!all.length) return <div className="grid h-screen place-items-center bg-[#EFE6D6] text-slate-500">Cargando datos…</div>

  return (
    <div className="min-h-screen bg-[#EFE6D6] text-slate-800">
      <header className="sticky top-0 z-20 border-b border-black bg-[#EFE6D6]/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1500px] items-center gap-2 px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#FF441F] text-white"><Store size={20} /></div>
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold leading-tight sm:text-lg">Store Availability <span className="text-[#FF441F]">AI</span></h1>
            <p className="hidden text-xs text-slate-500 sm:block">Tiendas visibles en la app · 1–11 feb 2026 · {fmt(all.length)} minutos</p>
          </div>
          <div className="ml-auto flex shrink-0 gap-2">
            <button onClick={reset} className="flex items-center gap-1.5 rounded-lg border border-black bg-[#FAF5EC] px-3 py-2 text-sm hover:bg-[#F3EBDD]"><RotateCcw size={15} /><span className="hidden sm:inline">Ver todo</span></button>
            <button onClick={loadScenario} className="flex items-center gap-1.5 rounded-lg bg-[#FF441F] px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#e63a17]"><FlaskConical size={15} /><span className="hidden sm:inline">Cargar escenario de prueba</span><span className="sm:hidden">Demo</span></button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1500px] grid-cols-1 gap-5 pb-24 px-3 pt-4 sm:pl-6 sm:pr-28 sm:pt-5">
        <div className="min-w-0 space-y-5">
          {scenario && <div className="rounded-xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm text-orange-900"><b>Escenario de prueba:</b> domingo 8 y martes 10 de feb, 8–22h. Dos caídas fuertes: domingo 8 a las 18:32 (−44%) y martes 10 a las 15:25 (−71% durante 76 min). Pregúntale al asistente por ellas.</div>}

          {inc.length > 0 && (
            <div className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-sm ${critical.length ? 'border-red-200 bg-red-50 text-red-800' : 'border-amber-200 bg-amber-50 text-amber-800'}`}>
              <span className="relative flex h-3 w-3"><span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${critical.length ? 'bg-red-400' : 'bg-amber-400'}`} /><span className={`relative inline-flex h-3 w-3 rounded-full ${critical.length ? 'bg-red-500' : 'bg-amber-500'}`} /></span>
              <Siren size={16} />
              <span><b>{critical.length ? `${critical.length} caída(s) crítica(s)` : `${inc.length} caída(s)`}</b> en la vista actual. Peor: {dayName(k!.worst!.day)} {Number(k!.worst!.day.slice(8))} feb {hhmm(k!.worst!.start)}, −{k!.worst!.dropPct.toFixed(0)}% ({fmt(k!.worst!.lost)} tiendas fuera de la app por {k!.worst!.minutes} min).</span>
            </div>
          )}

          {/* Filtros: en celular cada filtro es un mini menú desplegable; en escritorio todo visible */}
          <section className="rounded-2xl border border-black bg-[#FAF5EC] p-3 sm:p-4">
            <div className="flex items-center gap-1.5 sm:hidden">
              <SlidersHorizontal size={16} />
              {([['days', <CalendarDays size={13} />, sel.size === allDays.length ? 'Días' : `${sel.size} días`], ['hours', <Clock3 size={13} />, `${h0}–${h1}h`], ['th', <AlertTriangle size={13} />, `${th}%`]] as const).map(([key, icon, label]) => (
                <button key={key} onClick={() => setMenu(m => (m === key ? null : key))} className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-black px-2.5 py-1 text-xs font-medium ${menu === key ? 'bg-slate-900 text-white' : 'bg-[#FAF5EC]'}`}>
                  {icon}{label}<ChevronDown size={12} className={`transition ${menu === key ? 'rotate-180' : ''}`} />
                </button>
              ))}
            </div>
            {menu === 'days' && <MonthCal allDays={allDays} sel={sel} toggle={toggle} setAll={() => setSel(new Set(allDays))} />}
            <div className="hidden flex-wrap gap-1.5 sm:flex">
              {allDays.map(d => (
                <button key={d} onClick={() => toggle(d)} className={`rounded-full px-3 py-1 text-xs font-medium transition ${sel.has(d) ? 'bg-slate-900 text-white' : 'bg-[#EFE6D6] text-slate-500 hover:bg-[#E6DAC4]'}`}>{dayLabel(d)}</button>
              ))}
            </div>
            <div className="grid gap-4 sm:mt-4 sm:grid-cols-3">
              <div className={`grid gap-4 max-sm:mt-3 sm:contents ${menu === 'hours' ? '' : 'max-sm:hidden'}`}>
                <Range label="Desde" value={h0} min={0} max={h1} onChange={setH0} suffix="h" />
                <Range label="Hasta" value={h1} min={h0} max={23} onChange={setH1} suffix="h" />
              </div>
              <div className={`max-sm:mt-3 ${menu === 'th' ? '' : 'max-sm:hidden'}`}>
                <Range label="Umbral de incidente (caída súbita)" value={th} min={5} max={50} onChange={setTh} suffix="%" />
              </div>
            </div>
          </section>

          {/* KPIs */}
          {k && (
            <section className="grid grid-cols-2 items-start gap-3 xl:grid-cols-5">
              <Kpi info="Máximo de tiendas visibles al mismo tiempo en el periodo filtrado. Indica la capacidad real de oferta en la hora de mayor demanda: si el pico baja, hay menos opciones justo cuando más usuarios compran." icon={<TrendingUp size={16} />} label="Pico de tiendas" value={fmtM(k.peak.v)} sub={`${dayLabel(k.peak.day)} · ${hhmm(k.peak.t)}`} />
              <Kpi info="Promedio de tiendas visibles en el rango de días y horas elegido. Es la línea base para comparar días y detectar si la oferta se está deteriorando." icon={<Activity size={16} />} label="Promedio" value={fmtM(k.avg)} sub={`${sel.size} días · ${h0}–${h1}h`} />
              <Kpi info="El punto más bajo durante el horario operativo (9–21h). Un mínimo muy bajo fuera de la apertura de la mañana suele delatar una caída de la plataforma." icon={<TrendingDown size={16} />} label="Mínimo (9–21h)" value={fmtM(k.low.v)} sub={`${dayLabel(k.low.day)} · ${hhmm(k.low.t)}`} />
              <Kpi info="Caídas súbitas: momentos en que las tiendas visibles bajan más que el umbral frente a los 15 minutos previos. Cada incidente son pedidos perdidos y usuarios que ven la app vacía." icon={<AlertTriangle size={16} />} label="Incidentes" value={String(k.incidents)} sub={`${k.incMin} min · peor −${k.worst ? k.worst.dropPct.toFixed(0) : 0}%`} tone={k.incidents ? 'bad' : 'ok'} />
              <Kpi info="Porcentaje del horario operativo sin caídas. Es el indicador de confiabilidad: por debajo de 99% el problema ya es visible para los usuarios y para los aliados." icon={<Clock size={16} />} label="Tiempo sin incidente" wide value={`${k.uptime.toFixed(2)}%`} sub="del horario 9–21h" tone={k.uptime < 99 ? 'bad' : 'ok'} />
            </section>
          )}

          {/* Serie temporal */}
          <Card title="Tiendas visibles en el tiempo" hint="Bandas rojas = incidentes detectados">
            <ResponsiveContainer width="100%" height={mob ? 210 : 300}>
              <AreaChart data={chart} margin={{ left: 0, right: 8, top: 8 }}>
                <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#FF441F" stopOpacity={0.35} /><stop offset="100%" stopColor="#FF441F" stopOpacity={0.02} /></linearGradient></defs>
                <CartesianGrid stroke="#eef0f3" vertical={false} />
                <XAxis dataKey="i" type="number" domain={['dataMin', 'dataMax']} tickFormatter={i => { const t = chart[i]?.t ?? ''; return sel.size > 2 ? dayLabel(t.slice(0, 10)) : `${dayLabel(t.slice(0, 10))} ${hhmm(t)}` }} tick={{ fontSize: 11, fill: '#94a3b8' }} minTickGap={50} />
                <YAxis tickFormatter={mob ? (v: number) => `${(v / 1e6).toFixed(v % 1e6 ? 1 : 0)}M` : fmtM} tick={{ fontSize: 11, fill: '#94a3b8' }} width={mob ? 40 : 56} />
                <Tooltip labelFormatter={(_, p) => p?.[0]?.payload?.label} formatter={v => [fmt(Number(v)), 'Tiendas']} />
                {inc.map(i => <ReferenceArea key={i.start} x1={Math.max(0, idx(i.start) - 1)} x2={idx(i.end) + 1} fill="#ef4444" fillOpacity={0.2} />)}
                <Area type="monotone" dataKey="v" stroke="#FF441F" strokeWidth={1.5} fill="url(#g)" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </Card>

          <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
            <Card title="Patrón promedio por hora" action={<Toggle value={hourType} options={[['bar', 'Barras'], ['area', 'Área']]} onChange={setHourType} />}>
              <ResponsiveContainer width="100%" height={mob ? 190 : 230}>
                {hourType === 'bar'
                  ? <BarChart data={hourly}><CartesianGrid stroke="#e7dcc8" vertical={false} /><XAxis dataKey="hour" tick={{ fontSize: 10, fill: '#64748b' }} /><YAxis tickFormatter={mob ? (v: number) => `${(v / 1e6).toFixed(v % 1e6 ? 1 : 0)}M` : fmtM} tick={{ fontSize: 11, fill: '#64748b' }} width={mob ? 40 : 56} /><Tooltip formatter={v => [fmt(Number(v)), 'Promedio']} /><Bar dataKey="avg" fill="#FF441F" stroke="#000" strokeWidth={0.6} radius={[4, 4, 0, 0]} /></BarChart>
                  : <AreaChart data={hourly}><CartesianGrid stroke="#e7dcc8" vertical={false} /><XAxis dataKey="hour" tick={{ fontSize: 10, fill: '#64748b' }} /><YAxis tickFormatter={mob ? (v: number) => `${(v / 1e6).toFixed(v % 1e6 ? 1 : 0)}M` : fmtM} tick={{ fontSize: 11, fill: '#64748b' }} width={mob ? 40 : 56} /><Tooltip formatter={v => [fmt(Number(v)), 'Promedio']} /><Area type="monotone" dataKey="avg" stroke="#FF441F" strokeWidth={2} fill="#FF441F" fillOpacity={0.25} /></AreaChart>}
              </ResponsiveContainer>
            </Card>
            <Card title="Pico por día" action={<Toggle value={dayType} options={[['bar', 'Barras'], ['line', 'Línea']]} onChange={setDayType} />}>
              <ResponsiveContainer width="100%" height={mob ? 190 : 230}>
                {dayType === 'bar'
                  ? <BarChart data={daily}><CartesianGrid stroke="#e7dcc8" vertical={false} /><XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748b' }} /><YAxis tickFormatter={mob ? (v: number) => `${(v / 1e6).toFixed(v % 1e6 ? 1 : 0)}M` : fmtM} tick={{ fontSize: 11, fill: '#64748b' }} width={mob ? 40 : 56} /><Tooltip formatter={v => [fmt(Number(v)), 'Pico']} /><Bar dataKey="peak" radius={[4, 4, 0, 0]} stroke="#000" strokeWidth={0.6}>{daily.map(d => <Cell key={d.day} fill={d.incidents ? '#ef4444' : '#1e293b'} />)}</Bar></BarChart>
                  : <LineChart data={daily}><CartesianGrid stroke="#e7dcc8" vertical={false} /><XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748b' }} /><YAxis tickFormatter={mob ? (v: number) => `${(v / 1e6).toFixed(v % 1e6 ? 1 : 0)}M` : fmtM} tick={{ fontSize: 11, fill: '#64748b' }} width={mob ? 40 : 56} domain={['auto', 'auto']} /><Tooltip formatter={v => [fmt(Number(v)), 'Pico']} /><Line type="monotone" dataKey="peak" stroke="#1e293b" strokeWidth={2} dot={(p: { cx?: number; cy?: number; payload?: { incidents: number; day: string } }) => <circle key={p.payload?.day} cx={p.cx} cy={p.cy} r={5} fill={p.payload?.incidents ? '#ef4444' : '#1e293b'} stroke="#000" />} /></LineChart>}
              </ResponsiveContainer>
              <p className="mt-1 text-[11px] text-slate-500"><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-red-500 align-middle" />Días con al menos un incidente</p>
            </Card>
            <Card title="¿Cómo estuvieron las horas?" hint="Horas 7–23h por estado">
              <div className="flex items-center gap-3" onMouseLeave={() => setPie(null)}>
                <ResponsiveContainer width="55%" height={mob ? 170 : 210} className="[&_*]:outline-none">
                  <PieChart>
                    <Pie data={states} dataKey="n" innerRadius="52%" outerRadius="97%" stroke="none" isAnimationActive={false} style={{ pointerEvents: 'none' }}>{states.map((x, i) => <Cell key={x.label} fill={pie === i ? x.color : 'transparent'} stroke={pie === i ? '#000' : 'none'} />)}</Pie>
                    <Pie data={states} dataKey="n" nameKey="label" innerRadius="55%" outerRadius="90%" stroke="#000" strokeWidth={1} onMouseEnter={(_, i) => setPie(i)} onClick={(_, i) => setPie(p => (p === i ? null : i))}>{states.map((x, i) => <Cell key={x.label} fill={x.color} className="cursor-pointer outline-none" opacity={pie === null || pie === i ? 1 : 0.45} />)}</Pie>
                  </PieChart>
                </ResponsiveContainer>
                <ul className="flex-1 space-y-1 text-xs">
                  {states.map((x, i) => <li key={x.label}><button onMouseEnter={() => setPie(i)} onClick={() => setPie(p => (p === i ? null : i))} className={`flex w-full items-center gap-2 rounded-md px-1 py-0.5 text-left ${pie === i ? 'bg-[#EFE6D6] font-semibold' : ''}`}><i className="h-3 w-3 rounded" style={{ background: x.color }} /><span className="flex-1">{x.label}</span><b className="tabular-nums">{x.pct.toFixed(0)}%</b></button></li>)}
                </ul>
              </div>
              {pie !== null ? (
                <div className="mt-2 rounded-xl border border-black bg-[#F1E8D8] p-3 text-xs leading-relaxed text-slate-700">
                  <div className="mb-1 flex items-center gap-2 text-sm font-semibold text-slate-900"><i className="h-3 w-3 rounded" style={{ background: states[pie].color }} />{states[pie].label}: {states[pie].n} horas ({states[pie].pct.toFixed(0)}%)</div>
                  <p>{LEGEND[pie].what}</p>
                  <p className="mt-1">{LEGEND[pie].impact}</p>
                </div>
              ) : <p className="mt-2 text-[11px] text-slate-500">Pasa el cursor o toca un color para ver qué significa.</p>}
            </Card>
          </div>

          <HeatMap heat={heat} sel={sel} h0={h0} h1={h1} inc={incAll} />

          <Card title={`Incidentes detectados (${inc.length})`} hint={`Caída > ${th}% vs mediana de los 15 min previos, 9–21h`}>
            {inc.length === 0 ? <p className="py-6 text-center text-sm text-slate-400">Sin incidentes con este umbral 🎉</p> : (
              <>
              <ul className="space-y-2 sm:hidden">
                {[...inc].sort((a, b) => b.dropPct - a.dropPct).map(i => (
                  <li key={i.start} className="rounded-xl border border-black/15 bg-[#F1E8D8] p-3 text-sm">
                    <div className="flex items-center justify-between"><b><span className="capitalize">{dayName(i.day)}</span> {Number(i.day.slice(8))} feb</b><span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${i.dropPct > 40 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>−{i.dropPct.toFixed(1)}%</span></div>
                    <div className="mt-1 text-xs text-slate-600">{hhmm(i.start)}–{hhmm(i.end)} · {i.minutes} min · de {fmt(i.baseline)} a {fmt(i.minV)} tiendas</div>
                    {(() => { const m = impactOf(i); return <p className="mt-2 border-t border-black/10 pt-2 text-xs leading-relaxed text-slate-700"><span className={`mr-1 rounded px-1.5 py-0.5 font-semibold ${m.tone}`}>Impacto {m.level.toLowerCase()}</span>{m.text}</p> })()}
                  </li>))}
              </ul>
              <div className="hidden max-h-96 overflow-auto sm:block">
                <table className="w-full text-sm [&_td]:whitespace-nowrap [&_td]:pr-4 [&_th]:whitespace-nowrap [&_th]:pr-4">
                  <thead className="sticky top-0 bg-[#FAF5EC] text-left text-xs uppercase text-slate-400"><tr><th className="py-2">Día</th><th>Ventana</th><th>Duración</th><th className="text-right">Antes</th><th className="text-right">Mínimo</th><th className="text-right">Caída</th><th className="pl-4">Impacto</th></tr></thead>
                  <tbody>
                    {[...inc].sort((a, b) => b.dropPct - a.dropPct).map(i => (
                      <tr key={i.start} className="border-t border-black/10">
                        <td className="py-2 capitalize">{dayName(i.day)} {Number(i.day.slice(8))}</td><td>{hhmm(i.start)}–{hhmm(i.end)}</td><td>{i.minutes} min</td>
                        <td className="text-right tabular-nums">{fmt(i.baseline)}</td><td className="text-right tabular-nums">{fmt(i.minV)}</td>
                        <td className="text-right"><span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${i.dropPct > 40 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>−{i.dropPct.toFixed(1)}%</span></td>
                        {(() => { const m = impactOf(i); return <td className="min-w-[320px] py-2 pl-4 text-xs leading-relaxed text-slate-600 !whitespace-normal"><span className={`mr-1 rounded px-1.5 py-0.5 font-semibold ${m.tone}`}>{m.level}</span>{m.text}</td> })()}
                      </tr>))}
                  </tbody>
                </table>
              </div>
              </>)}
          </Card>
        </div>

      </main>
      <ChatWidget all={all} inc={incAll} />
    </div>
  )
}

// Calendario de febrero 2026 (solo celular): verde = días con datos
function MonthCal({ allDays, sel, toggle, setAll }: { allDays: string[]; sel: Set<string>; toggle: (d: string) => void; setAll: () => void }) {
  const first = new Date(2026, 1, 1).getDay(), n = 28
  const cells = [...Array(first).fill(null), ...Array.from({ length: n }, (_, i) => `2026-02-${String(i + 1).padStart(2, '0')}`)]
  return (
    <div className="mt-3 rounded-xl border border-black bg-[#F1E8D8] p-3 sm:hidden">
      <div className="mb-2 flex items-center justify-between"><b className="text-sm">Febrero 2026</b><button onClick={setAll} className="text-xs font-semibold text-[#FF441F]">Todos los días</button></div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px]">
        {['D', 'L', 'M', 'M', 'J', 'V', 'S'].map((d, i) => <div key={i} className="pb-1 font-semibold text-slate-500">{d}</div>)}
        {cells.map((d, i) => {
          if (!d) return <div key={i} />
          const has = allDays.includes(d), on = sel.has(d)
          return <button key={d} disabled={!has} onClick={() => toggle(d)}
            className={`aspect-square rounded-lg text-sm font-medium ${!has ? 'text-slate-300' : on ? 'border-2 border-black bg-emerald-500 text-white' : 'border-2 border-emerald-500 bg-emerald-50 text-emerald-700'}`}>{Number(d.slice(8))}</button>
        })}
      </div>
      <div className="mt-2 flex gap-3 text-[11px] text-slate-600"><span className="flex items-center gap-1"><i className="h-3 w-3 rounded bg-emerald-500" />Seleccionado</span><span className="flex items-center gap-1"><i className="h-3 w-3 rounded border-2 border-emerald-500 bg-emerald-50" />Con datos</span><span className="text-slate-400">Gris: sin datos</span></div>
    </div>
  )
}

function Range({ label, value, min, max, onChange, suffix }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void; suffix: string }) {
  return (
    <label className="text-xs text-slate-500">
      <div className="mb-1 flex justify-between"><span>{label}</span><b className="text-slate-800">{value}{suffix}</b></div>
      <input type="range" min={min} max={max} value={value} onChange={e => onChange(Number(e.target.value))} className="w-full accent-[#FF441F]" />
    </label>
  )
}

function Kpi({ icon, label, value, sub, tone, info, wide }: { icon: React.ReactNode; label: string; value: string; sub: string; tone?: 'ok' | 'bad'; info: string; wide?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <button onClick={() => setOpen(o => !o)} className={`${wide ? 'col-span-2 xl:col-span-1 ' : ''}rounded-2xl border border-black bg-[#FAF5EC] p-3 text-left transition sm:p-4 hover:-translate-y-0.5 hover:shadow-[3px_3px_0_#000] ${open ? 'shadow-[3px_3px_0_#000]' : ''}`}>
      <div className={`flex items-center gap-1.5 text-xs font-medium ${tone === 'bad' ? 'text-red-600' : tone === 'ok' ? 'text-emerald-600' : 'text-slate-500'}`}>{icon}{label}<Info size={12} className="ml-auto text-slate-400" /></div>
      <div className="mt-0.5 text-xl font-bold tabular-nums sm:text-2xl">{value}</div>
      <div className="text-xs text-slate-500">{sub}</div>
      {open && <p className="mt-2 border-t border-black/15 pt-2 text-xs leading-relaxed text-slate-700">{info}</p>}
    </button>
  )
}

function Card({ title, hint, action, children }: { title: string; hint?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-black bg-[#FAF5EC] p-3 sm:p-4">
      <div className={`mb-3 flex justify-between gap-x-2 gap-y-0.5 ${action ? 'items-center' : 'flex-col sm:flex-row sm:items-center'}`}><h2 className="font-semibold leading-snug">{title}</h2>{action ?? (hint && <span className="text-xs text-slate-500">{hint}</span>)}</div>
      {children}
    </section>
  )
}

function heatColor(dev?: number) {
  if (dev === undefined) return 'bg-slate-200'
  if (dev <= -25) return 'bg-red-500'
  if (dev <= -10) return 'bg-orange-400'
  if (dev >= 10) return 'bg-emerald-500'
  return 'bg-emerald-200'
}

function impactOf(i: ReturnType<typeof detectIncidents>[number]) {
  const h = Number(i.start.slice(11, 13))
  const franja = h >= 11 && h <= 14 ? 'en hora de almuerzo' : h >= 18 && h <= 21 ? 'en hora de cena' : h >= 15 && h <= 17 ? 'en plena tarde' : 'fuera de las horas pico'
  const peak = (h >= 11 && h <= 14) || (h >= 18 && h <= 21)
  const level = i.dropPct >= 50 || (i.dropPct >= 30 && i.minutes >= 30) ? 'Alto' : i.dropPct >= 30 || peak ? 'Medio' : 'Bajo'
  const tone = level === 'Alto' ? 'bg-red-100 text-red-700' : level === 'Medio' ? 'bg-amber-100 text-amber-700' : 'bg-slate-200 text-slate-700'
  const text = `Hasta ${fmt(i.lost)} tiendas dejaron de verse durante ${i.minutes} min ${franja}. ` +
    (level === 'Alto' ? 'Muchos usuarios encuentran la app casi vacía: pedidos perdidos, aliados sin vender y más quejas. Requiere revisión de causa y aviso a aliados.'
      : level === 'Medio' ? 'Menos opciones para los usuarios y algunos pedidos perdidos. Conviene revisar si se repite a la misma hora.'
      : 'Efecto limitado y corto. Basta con vigilar que no se repita.')
  return { level, tone, text }
}

const LEGEND = [
  { key: 'crit', cls: 'bg-red-500', label: 'Crítico ≤ −25%', what: 'En esa hora hubo al menos 25% menos tiendas visibles que lo normal para esa misma hora.', impact: 'Impacto alto: muchos usuarios abren la app y no encuentran sus tiendas; se pierden pedidos y los aliados dejan de vender. Requiere revisión inmediata.' },
  { key: 'low', cls: 'bg-orange-400', label: 'Bajo −10 a −25%', what: 'La oferta estuvo entre 10% y 25% por debajo de lo normal para esa hora.', impact: 'Impacto medio: menos opciones y tiempos de entrega más largos. Conviene vigilar si se repite o si empeora.' },
  { key: 'norm', cls: 'bg-emerald-200', label: 'Normal', what: 'Las tiendas visibles estuvieron dentro de ±10% de lo normal para esa hora.', impact: 'Sin impacto: la operación se comportó como se espera.' },
  { key: 'high', cls: 'bg-emerald-500', label: 'Alto ≥ +10%', what: 'Hubo al menos 10% más tiendas visibles que lo normal para esa hora.', impact: 'Impacto positivo: más oferta para los usuarios. Sirve de referencia de un buen día.' },
  { key: 'none', cls: 'bg-slate-200', label: 'Sin datos', what: 'No hay mediciones en esa hora (la plataforma cierra de ~00:06 a 06:11 o el día no estaba completo).', impact: 'No se puede evaluar; no indica una falla.' },
]
const legendOf = (dev?: number) => LEGEND[dev === undefined ? 4 : dev <= -25 ? 0 : dev <= -10 ? 1 : dev >= 10 ? 3 : 2]

function HeatMap({ heat, sel, h0, h1, inc }: { heat: ReturnType<typeof heatmap>; sel: Set<string>; h0: number; h1: number; inc: ReturnType<typeof detectIncidents> }) {
  const [cell, setCell] = useState<{ day: string; j: number } | null>(null)
  const [leg, setLeg] = useState<string | null>(null)
  const c = cell ? heat.rows.find(r => r.day === cell.day)!.cells[cell.j] : null
  const hour = cell ? heat.hours[cell.j] : 0
  const cols = heat.hours.map((h, j) => [h, j] as const).filter(([h]) => h >= h0 && h <= h1)
  const rows = heat.rows.filter(r => sel.has(r.day))
  const [more, setMore] = useState(false)
  const mob = window.innerWidth < 640
  const shown = mob && !more ? rows.slice(0, 3) : rows
  useEffect(() => { if (cell && (!sel.has(cell.day) || hour < h0 || hour > h1)) setCell(null) }, [sel, h0, h1])
  const L = cell ? legendOf(c?.dev) : LEGEND.find(l => l.key === leg)
  const cellInc = cell ? inc.filter(i => i.day === cell.day && Number(i.start.slice(11, 13)) <= hour && Number(i.end.slice(11, 13)) >= hour) : []
  return (
    <Card title="Mapa de calor: día × hora" hint="Toca un cuadro o un color de la leyenda">
      <div className="overflow-x-auto">
        <table className="w-full table-fixed border-separate border-spacing-0.5 text-[10px]">
          <thead><tr><th className="w-11 sm:w-16" />{cols.map(([h]) => <th key={h} className="font-normal text-slate-400">{h}</th>)}</tr></thead>
          <tbody>{shown.map(r => (
            <tr key={r.day}>
              <td className="w-px whitespace-nowrap pr-1.5 text-left text-slate-500 sm:pr-2">{dayLabel(r.day).replace(/ feb$/, '')}</td>
              {cols.map(([, j]) => [r.cells[j], j] as const).map(([x, j]) => (
                <td key={j} onClick={() => { setLeg(null); setCell(cell?.day === r.day && cell.j === j ? null : { day: r.day, j }) }}
                  className={`h-8 cursor-pointer rounded sm:h-6 sm:min-w-6 ${heatColor(x?.dev)} ${cell?.day === r.day && cell.j === j ? 'outline-2 outline-black' : 'hover:outline hover:outline-1 hover:outline-black'}`} />
              ))}
            </tr>))}
          </tbody>
        </table>
        {mob && rows.length > 3 && (
          <button onClick={() => setMore(m => !m)} className="mt-2 flex w-full items-center justify-center gap-1 rounded-lg border border-black bg-[#EFE6D6] py-1.5 text-xs font-semibold">
            {more ? 'Ver menos' : `Ver los ${rows.length} días`}<ChevronDown size={14} className={more ? 'rotate-180' : ''} />
          </button>
        )}
        {rows.length === 0 && <p className="py-6 text-center text-sm text-slate-400">Selecciona al menos un día en los filtros</p>}
      </div>
      <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-slate-600">
        {LEGEND.map(l => (
          <button key={l.key} onClick={() => { setCell(null); setLeg(leg === l.key ? null : l.key) }} className={`flex items-center gap-1 rounded-full border px-2 py-0.5 ${leg === l.key ? 'border-black bg-[#EFE6D6]' : 'border-transparent hover:border-black/30'}`}>
            <i className={`h-3 w-3 rounded ${l.cls}`} />{l.label}
          </button>
        ))}
      </div>
      {L && (
        <div className="mt-3 rounded-xl border border-black bg-[#F1E8D8] p-3 text-sm">
          <div className="flex items-center gap-2 font-semibold"><i className={`h-3.5 w-3.5 rounded ${L.cls}`} />
            {cell ? <span>{dayName(cell.day)[0].toUpperCase() + dayName(cell.day).slice(1)} {Number(cell.day.slice(8))} feb · {hour}:00–{hour}:59 — {L.label.split(' ')[0]}</span> : L.label}
          </div>
          {cell && c && (
            <ul className="mt-2 space-y-0.5 text-slate-700">
              <li>• Tiendas visibles en promedio: <b>{fmt(c.avg)}</b></li>
              <li>• Lo normal a esa hora: <b>{fmt(c.avg / (1 + c.dev / 100))}</b> ({c.dev >= 0 ? '+' : ''}{c.dev.toFixed(1)}%)</li>
              {cellInc.length > 0 && cellInc.map(i => <li key={i.start} className="text-red-700">• Incidente {hhmm(i.start)}–{hhmm(i.end)}: caída de {i.dropPct.toFixed(1)}% ({fmt(i.lost)} tiendas fuera de la app)</li>)}
            </ul>
          )}
          <p className="mt-2 text-slate-700"><b>Qué significa:</b> {L.what}</p>
          <p className="mt-1 text-slate-700"><b>Impacto:</b> {L.impact}</p>
        </div>
      )}
    </Card>
  )
}

function Toggle<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="flex overflow-hidden rounded-lg border border-black text-[11px]">
      {options.map(([v, l]) => <button key={v} onClick={() => onChange(v)} className={`px-2 py-0.5 ${value === v ? 'bg-slate-900 text-white' : 'hover:bg-[#EFE6D6]'}`}>{l}</button>)}
    </div>
  )
}
