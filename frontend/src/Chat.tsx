import { useEffect, useMemo, useRef, useState } from 'react'
import { Bot, Send, Sparkles, Zap, BookOpen } from 'lucide-react'
import type { Point, Incident } from './analytics'
import { answerLocal } from './localBot'
import { buildDocs } from './rag/docs'
import { makeIndex } from './rag/search'
import { askLLM, hasLLM, LLM_LABEL, SYSTEM } from './llm'

type Src = { id: string; title: string; text: string }
type Msg = { role: 'user' | 'assistant'; content: string; sources?: Src[]; engine?: string }

const SUGGESTIONS = ['¿Cuál fue el peor incidente?', '¿Qué día tuvo el pico más alto?', '¿Cómo estuvo el domingo 8 de feb a las 19?', '¿Cuántas tiendas había el martes 10 a las 15?', 'Compara fin de semana vs entre semana']

export function Chat({ all, inc }: { all: Point[]; inc: Incident[] }) {
  const docs = useMemo(() => buildDocs(all), [all])
  const search = useMemo(() => makeIndex(docs), [docs])
  const [msgs, setMsgs] = useState<Msg[]>([{ role: 'assistant', content: `Hola 👋 Soy tu analista de disponibilidad. Busco en ${docs.length} fichas de datos (RAG) y redacto con ${hasLLM() ? 'Qwen3-32B' : 'el motor exacto'}. Pregúntame por días, horas, picos o caídas.` }])
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }) }, [msgs])

  const send = async (text: string) => {
    if (!text.trim() || busy) return
    const history = msgs.slice(1).filter(m => m.content).slice(-4).map(m => ({ role: m.role, content: m.content }))
    const sources = search(text)
    const calc = answerLocal(text, all, inc)
    setMsgs(m => [...m, { role: 'user', content: text }, { role: 'assistant', content: '', sources, engine: hasLLM() ? `${LLM_LABEL} + RAG` : 'Motor exacto + RAG' }])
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
    <aside id="chat" className="flex min-w-0 h-[78vh] scroll-mt-20 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white lg:sticky lg:top-[84px] lg:h-[calc(100vh-110px)]">
      <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3">
        <div className="grid h-8 w-8 place-items-center rounded-lg bg-orange-100 text-[#FF441F]"><Bot size={18} /></div>
        <div className="min-w-0">
          <div className="text-sm font-semibold">Asistente de datos · RAG</div>
          <div className="flex items-center gap-1 text-[11px] text-emerald-600"><Zap size={11} />{hasLLM() ? LLM_LABEL : 'Motor exacto'} · {docs.length} fichas</div>
        </div>
        <span className="ml-auto h-2.5 w-2.5 rounded-full bg-emerald-500" />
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
      <div className="flex gap-1.5 overflow-x-auto px-4 pb-2 lg:flex-wrap">
        {SUGGESTIONS.map(s => <button key={s} onClick={() => send(s)} className="flex shrink-0 items-center gap-1 rounded-full border border-slate-200 px-2.5 py-1 text-[11px] text-slate-600 hover:border-[#FF441F] hover:text-[#FF441F]"><Sparkles size={11} />{s}</button>)}
      </div>
      <form onSubmit={e => { e.preventDefault(); send(q) }} className="flex gap-2 border-t border-slate-100 p-3">
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Pregunta sobre los datos…" className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-base outline-none focus:border-[#FF441F] sm:text-sm" />
        <button disabled={busy} className="grid w-10 place-items-center rounded-xl bg-[#FF441F] text-white disabled:opacity-50"><Send size={16} /></button>
      </form>
    </aside>
  )
}

function Md({ text }: { text: string }) {
  return <>{text.split('\n').map((line, i) => <p key={i} className="min-h-[0.5em]">{line.split(/(\*\*[^*]+\*\*)/).map((s, j) => s.startsWith('**') ? <b key={j}>{s.slice(2, -2)}</b> : s)}</p>)}</>
}
