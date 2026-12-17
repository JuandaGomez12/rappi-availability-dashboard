<p align="center"><img src="docs/logo.svg" width="110" alt="Asistente de disponibilidad"></p>

<h1 align="center">Store Availability AI · Rappi</h1>
<p align="center">Dashboard de disponibilidad de tiendas + asistente que responde preguntas sobre los datos.</p>

<p align="center">
  <a href="https://rappi-availability-dashboard-zeta.vercel.app/"><b>Demo en Vercel</b></a> ·
  <a href="https://juandagomez12.github.io/rappi-availability-dashboard/"><b>Demo en GitHub Pages</b></a>
</p>

---

## El problema
Si una tienda no aparece en la app, no hay pedido. El dataset trae **67.141 lecturas** (cada 10 s) de tiendas visibles en Rappi del **1 al 11 de febrero de 2026**. Revisarlo a mano no escala: las caídas tienen que saltar solas y cualquiera debería poder preguntarle a los datos.

## Hallazgos clave
| Día | Ventana | Caída | Impacto |
|---|---|---|---|
| Martes 10 feb | 15:25–16:40 (76 min) | **−71%** (5,73 M → 1,66 M) | ~4 M tiendas fuera de la app en plena tarde |
| Domingo 8 feb | 18:32–18:39 | −44% | En hora de cena |
| Jueves 5 feb | 21:08–21:15 | −38% | En hora de cena |

Pico más alto: viernes 6 feb, 6,19 M tiendas a las 16:01.

## Qué hace
- **KPIs** (pico, promedio, mínimo, incidentes, % sin incidente). Al tocarlos explican qué son y por qué importan.
- **Alertas visuales**: banner rojo de caída crítica, bandas rojas en la serie de tiempo, semáforo por impacto.
- **Gráficas**: serie temporal, patrón por hora (barras/área), pico por día (barras/línea), dona de estados y **mapa de calor día × hora** que explica cada cuadro y su impacto.
- **Incidentes detectados automáticamente** con nivel de impacto (alto/medio/bajo) y qué significa para el negocio.
- **Filtros** por días (calendario en celular), horas y umbral de incidente. Todo se recalcula al instante.
- **Botón "Cargar escenario de prueba"** para la demo (domingo 8 y martes 10).
- **Asistente** en la burbuja de la esquina: preguntas en lenguaje natural ("¿cuántas tiendas había el martes 10 a las 15?").
- **Pensado para celular**: se abre desde un QR, liviano, sin descargas.

## Herramientas de IA: cómo y por qué
| Herramienta | Uso | Por qué |
|---|---|---|
| **Claude Code** | Copiloto: análisis del dataset (201 CSV en formato ancho), código, despliegue. Configurado con `CLAUDE.md` y skills (velocidad, preguntas de alcance antes de programar, UI/UX). | Yo decidía qué construir; Claude aceleraba la ejecución. |
| **RAG en el navegador** | 239 "fichas" de texto generadas de los datos (por día, hora, día×hora, incidentes, ranking). Búsqueda BM25 sin descargas. | Permite preguntas específicas respondidas **solo** con datos reales. |
| **Dato calculado** | Un motor local calcula la cifra exacta de cada pregunta y se la pasa al modelo. | El LLM redacta, pero no inventa números. También es el respaldo si el LLM falla. |
| **Qwen3.8‑27B en Groq** | Redacta la respuesta en ~1 s, en streaming. | Primero probé Qwen 0.5B/1.5B dentro del navegador: el pequeño inventaba cifras y el grande pesaba ~1,8 GB (inviable en un celular desde un QR). Groq da calidad y velocidad sin servidor propio. |

## Detección de incidentes
Un punto es incidente si cae más del **umbral (15% por defecto)** frente a la mediana de los 15 minutos previos del mismo día, dentro del horario operativo **9–21 h** (fuera de ese horario las subidas y bajadas son la apertura y el cierre normales).

## Stack
Vite + React + TypeScript + Tailwind + Recharts + lucide-react. Todo el análisis corre en el navegador; los datos van en `frontend/public/data.json`.

## Correr en local
```bash
cd frontend
npm install
echo "VITE_GROQ_KEY=tu_key_de_groq" > .env   # opcional: sin key responde el motor exacto
npm run dev
```

## Agregar datos nuevos
1. Poner los CSV en `data_raw/`.
2. `python scripts/build_data.py` → regenera `frontend/public/data.json`.
3. `git push`: GitHub Actions publica en Pages (Vercel: `npx vercel deploy --prod` sobre `frontend/dist`).

## Trade-offs y siguientes pasos
- La key de Groq va dentro del sitio (prueba). En producción iría detrás de un proxy.
- Siguiente: datos por tienda y ciudad, carga automática en tiempo real y alertas (Slack) cuando la caída supere el umbral.
