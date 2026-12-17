import { useEffect, useMemo, useRef, useState } from 'react'
import { Send, Sparkles, Zap, BookOpen, X } from 'lucide-react'
import type { Point, Incident } from './analytics'
import { answerLocal } from './localBot'
import { buildDocs } from './rag/docs'
import { makeIndex } from './rag/search'
import { askLLM, hasLLM, SYSTEM } from './llm'

type Src = { id: string; title: string; text: string }
type Msg = { role: 'user' | 'assistant'; content: string; sources?: Src[]; engine?: string }

const SUGGESTIONS = ['¿Cuál fue el peor incidente?', '¿Qué día tuvo el pico más alto?', '¿Cómo estuvo el domingo 8 de feb a las 19?', '¿Cuántas tiendas había el martes 10 a las 15?', 'Compara fin de semana vs entre semana']

// Cara del asistente (SVG propio)
export function BotFace({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <line x1="32" y1="4" x2="32" y2="12" stroke="#000" strokeWidth="2.5" /><circle cx="32" cy="4" r="3.5" fill="#FF441F" stroke="#000" strokeWidth="2" />
      <rect x="8" y="12" width="48" height="42" rx="16" fill="#FF441F" stroke="#000" strokeWidth="2.5" />
      <rect x="15" y="21" width="34" height="22" rx="10" fill="#FAF5EC" stroke="#000" strokeWidth="2" />
      <circle cx="25" cy="30" r="3.5" fill="#000" /><circle cx="39" cy="30" r="3.5" fill="#000" />
      <path d="M26 36 q6 5 12 0" stroke="#000" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </svg>
  )
}

export function Chat({ all, inc, onClose }: { all: Point[]; inc: Incident[]; onClose: () => void }) {
  const docs = useMemo(() => buildDocs(all), [all])
  const search = useMemo(() => makeIndex(docs), [docs])
  const [msgs, setMsgs] = useState<Msg[]>([{ role: 'assistant', content: 'Hola 👋 Soy tu asistente de disponibilidad de tiendas. Pregúntame por un día, una hora, los picos o las caídas.' }])
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }) }, [msgs])

  const send = async (text: string) => {
    if (!text.trim() || busy) return
    const history = msgs.slice(1).filter(m => m.content).slice(-4).map(m => ({ role: m.role, content: m.content }))
    const sources = search(text)
    const calc = answerLocal(text, all, inc)
    setMsgs(m => [...m, { role: 'user', content: text }, { role: 'assistant', content: '', sources, engine: '' }])
    setQ(''); setBusy(true)
    const patch = (content: string, engine?: string) => setMsgs(ms => [...ms.slice(0, -1), { ...ms[ms.length - 1], content, ...(engine ? { engine } : {}) }])
    if (!hasLLM()) patch(calc)
    else {
      try {
        await askLLM([
          { role: 'system', content: SYSTEM },
          ...history,
          { role: 'user', content: `DATO CALCULADO (exacto, priorízalo): ${calc}\n\nFICHAS:\n${sources.map((d, i) => `[${i + 1}] ${d.text}`).join('\n')}\n\nPREGUNTA: ${text}` },
        ], t => patch(t))
      } catch { patch(calc, 'Motor exacto (LLM no disponible)') }
    }
    setBusy(false)
  }

  return (
    <aside id="chat" className="flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-black bg-[#FAF5EC] shadow-[4px_4px_0_#000]">
      <div className="flex items-center gap-2 border-b border-black/15 px-4 py-3">
        <BotFace size={34} />
        <div className="min-w-0">
          <div className="text-sm font-semibold">Asistente de disponibilidad</div>
          <div className="flex items-center gap-1 text-[11px] text-emerald-600"><Zap size={11} />En línea · datos 1–11 feb</div>
        </div>
        <button onClick={onClose} aria-label="Cerrar chat" className="ml-auto grid h-8 w-8 place-items-center rounded-lg border border-black/20 hover:bg-[#F1E8D8]"><X size={16} /></button>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 text-sm">
        {msgs.map((m, i) => (
          <div key={i} className={`max-w-[92%] ${m.role === 'user' ? 'ml-auto' : ''}`}>
            <div className={`rounded-2xl px-3 py-2 leading-relaxed ${m.role === 'user' ? 'bg-[#FF441F] text-white' : 'border border-black/10 bg-[#F1E8D8]'}`}>{m.content ? <Md text={m.content} /> : <span className="animate-pulse">Pensando…</span>}</div>
                        {m.sources && (
              <details className="mt-1 px-1 text-[11px] text-slate-500">
                <summary className="flex cursor-pointer items-center gap-1"><BookOpen size={11} />Ver datos usados</summary>
                <ul className="mt-1 space-y-1">{m.sources.map(s => <li key={s.id} className="rounded bg-[#F1E8D8] p-1.5"><b>{s.title}</b> · {s.text.slice(0, 160)}…</li>)}</ul>
              </details>
            )}
          </div>
        ))}
        <div ref={end} />
      </div>
      <div className="flex gap-1.5 overflow-x-auto px-4 pb-2 lg:flex-wrap">
        {SUGGESTIONS.map(s => <button key={s} onClick={() => send(s)} className="flex shrink-0 items-center gap-1 rounded-full border border-black/40 bg-[#FAF5EC] px-2.5 py-1 text-[11px] text-slate-600 hover:border-[#FF441F] hover:text-[#FF441F]"><Sparkles size={11} />{s}</button>)}
      </div>
      <form onSubmit={e => { e.preventDefault(); send(q) }} className="flex gap-2 border-t border-black/15 p-3">
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Pregunta sobre los datos…" className="flex-1 rounded-xl border border-black bg-white/60 px-3 py-2 text-base outline-none focus:border-[#FF441F] sm:text-sm" />
        <button disabled={busy} className="grid w-10 place-items-center rounded-xl bg-[#FF441F] text-white disabled:opacity-50"><Send size={16} /></button>
      </form>
    </aside>
  )
}

function Md({ text }: { text: string }) {
  return <>{text.split('\n').map((line, i) => <p key={i} className="min-h-[0.5em]">{line.split(/(\*\*[^*]+\*\*)/).map((s, j) => s.startsWith('**') ? <b key={j}>{s.slice(2, -2)}</b> : s)}</p>)}</>
}

// Burbuja flotante + saludo de bienvenida + panel del chat
export function ChatWidget({ all, inc }: { all: Point[]; inc: Incident[] }) {
  const [open, setOpen] = useState(false)
  const [greet, setGreet] = useState(false)
  useEffect(() => { const a = setTimeout(() => setGreet(true), 1200), b = setTimeout(() => setGreet(false), 9000); return () => { clearTimeout(a); clearTimeout(b) } }, [])
  return (
    <>
      <div className={`fixed inset-0 z-40 bg-black/30 p-2 sm:inset-auto sm:bottom-24 sm:right-4 sm:h-[620px] sm:max-h-[calc(100vh-120px)] sm:w-[400px] sm:bg-transparent sm:p-0 ${open ? 'block' : 'hidden'}`}>
        <Chat all={all} inc={inc} onClose={() => setOpen(false)} />
      </div>
      {greet && !open && (
        <div className="fixed bottom-[5.5rem] right-2 z-40 w-56 sm:right-4 rounded-xl rounded-br-sm border border-black bg-[#FAF5EC] p-2.5 text-xs leading-snug shadow-[2px_2px_0_#000]">
          <button onClick={() => setGreet(false)} aria-label="Cerrar saludo" className="absolute right-2 top-2 text-slate-400 hover:text-slate-700"><X size={14} /></button>
          <p className="pr-4"><b>¡Hola! 👋</b> Aquí ves la disponibilidad de tiendas Rappi: picos y caídas.</p>
          <button onClick={() => setOpen(true)} className="mt-1.5 font-semibold text-[#FF441F]">Pregúntame lo que quieras →</button>
        </div>
      )}
      <button onClick={() => { setOpen(o => !o); setGreet(false) }} aria-label="Abrir asistente" className={`fixed bottom-3 right-2 z-50 grid h-16 w-16 sm:bottom-4 sm:right-4 place-items-center rounded-full border-2 border-black bg-[#FAF5EC] shadow-[2px_2px_0_#000] transition hover:-translate-y-0.5 ${open ? 'max-sm:hidden' : ''}`}>
        <BotFace size={44} />
        {!open && <span className="absolute right-0.5 top-0.5 h-3.5 w-3.5 rounded-full border-2 border-[#FAF5EC] bg-emerald-500" />}
      </button>
    </>
  )
}
