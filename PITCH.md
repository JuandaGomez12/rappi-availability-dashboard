# Guion de pitch (3 min)

## 1. Problema + métrica (≈45 s)
- La disponibilidad de tiendas es lo primero que ve el usuario: si una tienda no aparece, no hay pedido.
- El dataset: 67.141 lecturas cada 10 s de tiendas visibles en la app, del 1 al 11 de febrero de 2026.
- Hallazgo: el martes 10 de feb a las 15:25 las tiendas visibles cayeron de 5,73 M a 1,66 M (−71%) durante 76 minutos, en plena hora pico. El domingo 8 a las 18:32 hubo otra caída de −44%.
- Hoy eso se descubre mirando gráficos a mano. Queremos que salte solo y que cualquiera pueda preguntarle a los datos.

## 2. Demo en vivo (≈90 s)
1. Mostrar el QR y abrir el sitio en el celular: KPIs, banner rojo de caída crítica y mapa de calor día × hora (rojo = muy por debajo de lo normal).
2. Clic en **"Cargar escenario de prueba"**: filtra domingo 8 y martes 10; KPIs y bandas rojas cambian.
3. Mover el **umbral de incidente** de 15% a 10%: aparecen más incidentes y baja el "% sin incidente".
4. Chat: "¿Cuál fue el peor incidente?" y "¿Cuántas tiendas había el martes 10 a las 15?". Abrir "fichas recuperadas" para mostrar de dónde sale la respuesta.

## 3. Herramientas de AI, trade-offs y siguientes pasos (≈45 s)
- **Claude Code**: análisis del dataset (formato ancho, 201 archivos), código, despliegue.
- **RAG**: 239 fichas de hechos generadas de los datos → búsqueda BM25 en el navegador (sin descargas) → **Qwen3.8-27B en Groq** redacta en ~1 s, con un "dato calculado" exacto para que no invente cifras. Primero probamos Qwen 0.5B/1.5B dentro del navegador: el pequeño inventaba datos y el grande pesaba ~1,8 GB, inviable para un QR en celular.
- **Por qué así**: se abre desde un QR en cualquier celular, sin servidor propio (GitHub Pages). Costo: la key va en el sitio; en producción iría detrás de un proxy.
- **Siguiente paso**: datos por tienda/ciudad, alertas en tiempo real (Slack) cuando cae >15%, y un LLM más grande en servidor para preguntas abiertas.
