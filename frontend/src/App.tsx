import { useEffect, useMemo, useRef, useState } from 'react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Activity, AlertTriangle, Bot, Clock, FlaskConical, KeyRound, Send, Store, TrendingDown, TrendingUp, Sparkles, RotateCcw } from 'lucide-react'
import { type Point, loadData, days as getDays, filterPts, detectIncidents, kpis, dailySummary, hourlyProfile, downsample, buildContext, dayLabel, dayName, fmt, fmtM, hhmm } from './analytics'
import { answerLocal } from './localBot'
import { type Msg, askLLM, llmMode, getKey, setKey } from './llm'

const SUGGESTIONS = ['¿Cuál fue el peor incidente?', '¿Qué día tuvo el pico más alto?', '¿Cómo estuvo el domingo 8 de feb?', '¿Cuántas tiendas hay a las 18 en promedio?', 'Compara entre semana vs fin de semana']

export default function App() {
  const [all, setAll] = useState<Point[]>([])
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [h0, setH0] = useState(6)
  const [h1, setH1] = useState(23)
  const [th, setTh] = useState(15)
  const [scenario, setScenario] = useState(false)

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
  const ctx = useMemo(() => buildContext(all, incAll, { days: [...sel], h0, h1 }), [all, incAll, sel, h0, h1])

  const toggle = (d: string) => { const s = new Set(sel); if (s.has(d)) s.delete(d); else s.add(d); if (s.size) setSel(s) }
  const loadScenario = () => { setSel(new Set(['2026-02-08', '2026-02-10'])); setH0(8); setH1(22); setTh(15); setScenario(true) }
  const reset = () => { setSel(new Set(allDays)); setH0(6); setH1(23); setTh(15); setScenario(false) }

  if (!all.length) return <div className="grid h-screen place-items-center text-slate-500">Cargando datos…</div>

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1500px] items-center gap-3 px-6 py-3">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#FF441F] text-white"><Store size={20} /></div>
          <div>
            <h1 className="text-lg font-bold leading-tight">Store Availability <span className="text-[#FF441F]">AI</span></h1>
            <p className="text-xs text-slate-500">Tiendas visibles en la app · 1–11 feb 2026 · {fmt(all.length)} minutos</p>
          </div>
          <div className="ml-auto flex gap-2">
            <button onClick={reset} className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50"><RotateCcw size={15} />Ver todo</button>
            <button onClick={loadScenario} className="flex items-center gap-1.5 rounded-lg bg-[#FF441F] px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#e63a17]"><FlaskConical size={15} />Cargar escenario de prueba</button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1500px] gap-5 px-6 py-5 lg:grid-cols-[1fr_400px]">
        <div className="min-w-0 space-y-5">
          {scenario && <div className="rounded-xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm text-orange-900"><b>Escenario de prueba:</b> domingo 8 y martes 10 de feb, 8–22h. Dos caídas fuertes: domingo 8 a las 18:32 (−44%) y martes 10 a las 15:25 (−71% durante 76 min). Pregúntale al asistente por ellas.</div>}

          {/* Filtros */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap gap-1.5">
              {allDays.map(d => (
                <button key={d} onClick={() => toggle(d)} className={`rounded-full px-3 py-1 text-xs font-medium transition ${sel.has(d) ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>{dayLabel(d)}</button>
              ))}
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <Range label="Desde" value={h0} min={0} max={h1} onChange={setH0} suffix="h" />
              <Range label="Hasta" value={h1} min={h0} max={23} onChange={setH1} suffix="h" />
              <Range label="Umbral de incidente (caída súbita)" value={th} min={5} max={50} onChange={setTh} suffix="%" />
            </div>
          </section>

          {/* KPIs */}
          {k && (
            <section className="grid grid-cols-2 gap-3 xl:grid-cols-5">
              <Kpi icon={<TrendingUp size={16} />} label="Pico de tiendas" value={fmtM(k.peak.v)} sub={`${dayLabel(k.peak.day)} · ${hhmm(k.peak.t)}`} />
              <Kpi icon={<Activity size={16} />} label="Promedio" value={fmtM(k.avg)} sub={`${sel.size} días · ${h0}–${h1}h`} />
              <Kpi icon={<TrendingDown size={16} />} label="Mínimo (9–21h)" value={fmtM(k.low.v)} sub={`${dayLabel(k.low.day)} · ${hhmm(k.low.t)}`} />
              <Kpi icon={<AlertTriangle size={16} />} label="Incidentes" value={String(k.incidents)} sub={`${k.incMin} min · peor −${k.worst ? k.worst.dropPct.toFixed(0) : 0}%`} tone={k.incidents ? 'bad' : 'ok'} />
              <Kpi icon={<Clock size={16} />} label="Tiempo sin incidente" value={`${k.uptime.toFixed(2)}%`} sub="del horario 9–21h" tone={k.uptime < 99 ? 'bad' : 'ok'} />
            </section>
          )}

          {/* Serie temporal */}
          <Card title="Tiendas visibles en el tiempo" hint="Bandas rojas = incidentes detectados">
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={chart} margin={{ left: 0, right: 8, top: 8 }}>
                <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#FF441F" stopOpacity={0.35} /><stop offset="100%" stopColor="#FF441F" stopOpacity={0.02} /></linearGradient></defs>
                <CartesianGrid stroke="#eef0f3" vertical={false} />
                <XAxis dataKey="i" type="number" domain={['dataMin', 'dataMax']} tickFormatter={i => { const t = chart[i]?.t ?? ''; return sel.size > 2 ? dayLabel(t.slice(0, 10)) : `${dayLabel(t.slice(0, 10))} ${hhmm(t)}` }} tick={{ fontSize: 11, fill: '#94a3b8' }} minTickGap={50} />
                <YAxis tickFormatter={fmtM} tick={{ fontSize: 11, fill: '#94a3b8' }} width={56} />
                <Tooltip labelFormatter={(_, p) => p?.[0]?.payload?.label} formatter={v => [fmt(Number(v)), 'Tiendas']} />
                {inc.map(i => <ReferenceArea key={i.start} x1={Math.max(0, idx(i.start) - 1)} x2={idx(i.end) + 1} fill="#ef4444" fillOpacity={0.2} />)}
                <Area type="monotone" dataKey="v" stroke="#FF441F" strokeWidth={1.5} fill="url(#g)" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </Card>

          <div className="grid gap-5 xl:grid-cols-2">
            <Card title="Patrón promedio por hora">
              <ResponsiveContainer width="100%" height={230}>
                <BarChart data={hourly}><CartesianGrid stroke="#eef0f3" vertical={false} /><XAxis dataKey="hour" tick={{ fontSize: 10, fill: '#94a3b8' }} /><YAxis tickFormatter={fmtM} tick={{ fontSize: 11, fill: '#94a3b8' }} width={56} /><Tooltip formatter={v => [fmt(Number(v)), 'Promedio']} /><Bar dataKey="avg" fill="#FF441F" radius={[4, 4, 0, 0]} /></BarChart>
              </ResponsiveContainer>
            </Card>
            <Card title="Pico por día">
              <ResponsiveContainer width="100%" height={230}>
                <BarChart data={daily}><CartesianGrid stroke="#eef0f3" vertical={false} /><XAxis dataKey="label" tick={{ fontSize: 10, fill: '#94a3b8' }} /><YAxis tickFormatter={fmtM} tick={{ fontSize: 11, fill: '#94a3b8' }} width={56} /><Tooltip formatter={v => [fmt(Number(v)), 'Pico']} /><Bar dataKey="peak" fill="#1e293b" radius={[4, 4, 0, 0]} /></BarChart>
              </ResponsiveContainer>
            </Card>
          </div>

          <Card title={`Incidentes detectados (${inc.length})`} hint={`Caída > ${th}% vs mediana de los 15 min previos, 9–21h`}>
            {inc.length === 0 ? <p className="py-6 text-center text-sm text-slate-400">Sin incidentes con este umbral 🎉</p> : (
              <div className="max-h-72 overflow-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-white text-left text-xs uppercase text-slate-400"><tr><th className="py-2">Día</th><th>Ventana</th><th>Duración</th><th className="text-right">Antes</th><th className="text-right">Mínimo</th><th className="text-right">Caída</th></tr></thead>
                  <tbody>
                    {[...inc].sort((a, b) => b.dropPct - a.dropPct).map(i => (
                      <tr key={i.start} className="border-t border-slate-100">
                        <td className="py-2 capitalize">{dayName(i.day)} {Number(i.day.slice(8))}</td><td>{hhmm(i.start)}–{hhmm(i.end)}</td><td>{i.minutes} min</td>
                        <td className="text-right tabular-nums">{fmt(i.baseline)}</td><td className="text-right tabular-nums">{fmt(i.minV)}</td>
                        <td className="text-right"><span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${i.dropPct > 40 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>−{i.dropPct.toFixed(1)}%</span></td>
                      </tr>))}
                  </tbody>
                </table>
              </div>)}
          </Card>
        </div>

        <Chat ctx={ctx} all={all} inc={incAll} />
      </main>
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

function Kpi({ icon, label, value, sub, tone }: { icon: React.ReactNode; label: string; value: string; sub: string; tone?: 'ok' | 'bad' }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className={`flex items-center gap-1.5 text-xs font-medium ${tone === 'bad' ? 'text-red-600' : tone === 'ok' ? 'text-emerald-600' : 'text-slate-500'}`}>{icon}{label}</div>
      <div className="mt-1 text-2xl font-bold tabular-nums">{value}</div>
      <div className="text-xs text-slate-400">{sub}</div>
    </div>
  )
}

function Card({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex items-baseline justify-between gap-2"><h2 className="font-semibold">{title}</h2>{hint && <span className="text-xs text-slate-400">{hint}</span>}</div>
      {children}
    </section>
  )
}

function Md({ text }: { text: string }) {
  return <>{text.split('\n').map((line, i) => <p key={i} className="min-h-[0.5em]">{line.split(/(\*\*[^*]+\*\*)/).map((s, j) => s.startsWith('**') ? <b key={j}>{s.slice(2, -2)}</b> : s)}</p>)}</>
}

function Chat({ ctx, all, inc }: { ctx: string; all: Point[]; inc: ReturnType<typeof detectIncidents> }) {
  const [msgs, setMsgs] = useState<Msg[]>([{ role: 'assistant', content: 'Hola 👋 Soy tu analista de disponibilidad. Pregúntame por picos, caídas, días u horas específicas.' }])
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const [mode, setMode] = useState(llmMode())
  const [showKey, setShowKey] = useState(false)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }) }, [msgs])

  const send = async (text: string) => {
    if (!text.trim() || busy) return
    const hist = msgs
    setMsgs(m => [...m, { role: 'user', content: text }]); setQ(''); setBusy(true)
    let a: string
    try { a = await askLLM(text, ctx, hist.slice(1)) } catch (e) {
      a = answerLocal(text, all, inc)
      if ((e as Error).message !== 'no-llm') a += '\n_(LLM no disponible, respondí con el motor local)_'
    }
    setMsgs(m => [...m, { role: 'assistant', content: a }]); setBusy(false)
  }

  return (
    <aside className="flex h-[calc(100vh-110px)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white lg:sticky lg:top-[84px]">
      <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3">
        <div className="grid h-8 w-8 place-items-center rounded-lg bg-orange-100 text-[#FF441F]"><Bot size={18} /></div>
        <div><div className="text-sm font-semibold">Asistente de datos</div><div className="text-[11px] text-slate-400">{mode === 'local' ? 'Motor local (sin LLM)' : mode === 'gemini' ? 'Gemini 2.5 Flash · tu key' : 'LLM vía API'}</div></div>
        {mode !== 'server' && <button onClick={() => setShowKey(s => !s)} className="ml-auto rounded-lg p-2 text-slate-400 hover:bg-slate-100" title="Configurar API key"><KeyRound size={16} /></button>}
      </div>
      {showKey && <KeyBox onDone={() => { setMode(llmMode()); setShowKey(false) }} />}
      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 text-sm">
        {msgs.map((m, i) => (
          <div key={i} className={`max-w-[90%] rounded-2xl px-3 py-2 leading-relaxed ${m.role === 'user' ? 'ml-auto bg-[#FF441F] text-white' : 'bg-slate-100'}`}><Md text={m.content} /></div>
        ))}
        {busy && <div className="w-16 animate-pulse rounded-2xl bg-slate-100 px-3 py-2">…</div>}
        <div ref={end} />
      </div>
      <div className="flex flex-wrap gap-1.5 px-4 pb-2">
        {SUGGESTIONS.map(s => <button key={s} onClick={() => send(s)} className="flex items-center gap-1 rounded-full border border-slate-200 px-2.5 py-1 text-[11px] text-slate-600 hover:border-[#FF441F] hover:text-[#FF441F]"><Sparkles size={11} />{s}</button>)}
      </div>
      <form onSubmit={e => { e.preventDefault(); send(q) }} className="flex gap-2 border-t border-slate-100 p-3">
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Pregunta sobre los datos…" className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#FF441F]" />
        <button disabled={busy} className="grid w-10 place-items-center rounded-xl bg-[#FF441F] text-white disabled:opacity-50"><Send size={16} /></button>
      </form>
    </aside>
  )
}

function KeyBox({ onDone }: { onDone: () => void }) {
  const [k, setK] = useState(getKey())
  return (
    <div className="space-y-2 border-b border-slate-100 bg-slate-50 px-4 py-3 text-xs">
      <p className="text-slate-500">Pega una API key de Gemini (gratis en aistudio.google.com). Se guarda solo en este navegador.</p>
      <div className="flex gap-2">
        <input value={k} onChange={e => setK(e.target.value)} type="password" placeholder="AIza…" className="flex-1 rounded-lg border border-slate-200 px-2 py-1.5" />
        <button onClick={() => { setKey(k.trim()); onDone() }} className="rounded-lg bg-slate-900 px-3 text-white">Guardar</button>
      </div>
    </div>
  )
}
