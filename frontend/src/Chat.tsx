import { useEffect, useRef, useState } from 'react'
import { Bot, Send, Sparkles, Cpu, BookOpen } from 'lucide-react'
import type { Point, Incident } from './analytics'
import { answerLocal } from './localBot'

type Src = { id: string; title: string; text: string }
type Msg = { role: 'user' | 'assistant'; content: string; sources?: Src[]; engine?: string }

const SUGGESTIONS = ['¿Cuál fue el peor incidente?', '¿Qué día tuvo el pico más alto?', '¿Cómo estuvo el domingo 8 de feb a las 19?', '¿Cuántas tiendas había el martes 10 a las 15?', 'Compara fin de semana vs entre semana']

export function Chat({ all, inc }: { all: Point[]; inc: Incident[] }) {
  const [msgs, setMsgs] = useState<Msg[]>([{ role: 'assistant', content: 'Hola 👋 Soy tu analista de disponibilidad. Uso RAG sobre 239 fichas de datos y Qwen2.5 corriendo en tu navegador. Pregúntame por días, horas, picos o caídas.' }])
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<{ state: 'loading' | 'ready' | 'error'; label: string; pct: number }>({ state: 'loading', label: 'Descargando modelos…', pct: 0 })
  const worker = useRef<Worker | null>(null)
  const end = useRef<HTMLDivElement>(null)
  const reqId = useRef(0)

  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }) }, [msgs])
  useEffect(() => {
    const w = new Worker(new URL('./rag/worker.ts', import.meta.url), { type: 'module' })
    worker.current = w
    w.onmessage = e => {
      const m = e.data
      if (m.type === 'progress') setStatus({ state: 'loading', label: `Descargando ${m.name}`, pct: m.pct })
      if (m.type === 'ready') setStatus({ state: 'ready', label: `${m.model} · ${m.device} · ${m.docs} fichas`, pct: 100 })
      if (m.type === 'error' && m.id === undefined) setStatus({ state: 'error', label: 'IA no disponible, usando motor local', pct: 0 })
    }
    w.postMessage({ type: 'init', base: import.meta.env.BASE_URL })
    return () => w.terminate()
  }, [])

  const askWorker = (text: string, history: Msg[]) => new Promise<void>((resolve, reject) => {
    const id = ++reqId.current
    const w = worker.current!
    const prev = w.onmessage
    setMsgs(m => [...m, { role: 'assistant', content: '', engine: 'Qwen2.5 + RAG' }])
    const patch = (f: (m: Msg) => Msg) => setMsgs(ms => [...ms.slice(0, -1), f(ms[ms.length - 1])])
    // Respaldo: si Qwen no emite texto en 45 s o emite basura, se responde con el motor local.
    const fail = (why: string) => { w.onmessage = prev; reject(new Error(why)) }
    let got = ''
    const timer = setTimeout(() => { if (!got) fail('timeout') }, 45000)
    w.onmessage = e => {
      const m = e.data
      if (m.id !== id) return prev?.call(w, e)
      if (m.type === 'token') { got += m.t; if (/(.){8,}/.test(got)) { clearTimeout(timer); return fail('basura') } }
      if (m.type === 'done' || m.type === 'error') clearTimeout(timer)
      if (m.type === 'sources') patch(x => ({ ...x, sources: m.sources }))
      if (m.type === 'token') patch(x => ({ ...x, content: x.content + m.t }))
      if (m.type === 'done') { w.onmessage = prev; resolve() }
      if (m.type === 'error') { w.onmessage = prev; reject(new Error(m.error)) }
    }
    w.postMessage({ type: 'ask', id, q: text, history: history.filter(h => h.content).map(h => ({ role: h.role, content: h.content })), calc: answerLocal(text, all, inc) })
  })

  const send = async (text: string) => {
    if (!text.trim() || busy) return
    const hist = msgs.slice(1)
    setMsgs(m => [...m, { role: 'user', content: text }]); setQ(''); setBusy(true)
    if (status.state === 'ready') {
      try { await askWorker(text, hist) } catch {
        setMsgs(m => [...m.slice(0, -1), { role: 'assistant', content: answerLocal(text, all, inc), engine: 'Motor local (fallback)' }])
      }
    } else {
      setMsgs(m => [...m, { role: 'assistant', content: answerLocal(text, all, inc), engine: 'Motor local · la IA aún carga' }])
    }
    setBusy(false)
  }

  return (
    <aside className="flex h-[calc(100vh-110px)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white lg:sticky lg:top-[84px]">
      <div className="border-b border-slate-100 px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-orange-100 text-[#FF441F]"><Bot size={18} /></div>
          <div className="min-w-0">
            <div className="text-sm font-semibold">Asistente de datos · RAG</div>
            <div className={`flex items-center gap-1 text-[11px] ${status.state === 'ready' ? 'text-emerald-600' : status.state === 'error' ? 'text-amber-600' : 'text-slate-400'}`}>
              <Cpu size={11} />{status.label}{status.state === 'loading' && status.pct > 0 ? ` ${status.pct.toFixed(0)}%` : ''}
            </div>
          </div>
          <span className={`ml-auto h-2.5 w-2.5 rounded-full ${status.state === 'ready' ? 'bg-emerald-500' : status.state === 'error' ? 'bg-amber-500' : 'animate-pulse bg-slate-300'}`} />
        </div>
        {status.state === 'loading' && <div className="mt-2 h-1 overflow-hidden rounded bg-slate-100"><div className="h-full bg-[#FF441F] transition-all" style={{ width: `${status.pct}%` }} /></div>}
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 text-sm">
        {msgs.map((m, i) => (
          <div key={i} className={`max-w-[92%] ${m.role === 'user' ? 'ml-auto' : ''}`}>
            <div className={`rounded-2xl px-3 py-2 leading-relaxed ${m.role === 'user' ? 'bg-[#FF441F] text-white' : 'bg-slate-100'}`}>{m.content ? <Md text={m.content} /> : <span className="animate-pulse">Pensando…</span>}</div>
            {m.engine && <div className="mt-1 px-1 text-[10px] text-slate-400">{m.engine}</div>}
            {m.sources && (
              <details className="mt-1 px-1 text-[11px] text-slate-500">
                <summary className="flex cursor-pointer items-center gap-1"><BookOpen size={11} />{m.sources.length} fichas recuperadas</summary>
                <ul className="mt-1 space-y-1">{m.sources.map(s => <li key={s.id} className="rounded bg-slate-50 p-1.5"><b>{s.title}</b> · {s.text.slice(0, 160)}…</li>)}</ul>
              </details>
            )}
          </div>
        ))}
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

function Md({ text }: { text: string }) {
  return <>{text.split('\n').map((line, i) => <p key={i} className="min-h-[0.5em]">{line.split(/(\*\*[^*]+\*\*)/).map((s, j) => s.startsWith('**') ? <b key={j}>{s.slice(2, -2)}</b> : s)}</p>)}</>
}
