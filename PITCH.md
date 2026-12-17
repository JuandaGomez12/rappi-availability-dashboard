# Guion de pitch (3 min)

## 1. Problema + métrica (≈45 s)
- La disponibilidad de tiendas es lo primero que ve el usuario: si una tienda no aparece, no hay pedido.
- El dataset: 67.141 lecturas cada 10 s de tiendas visibles en la app, del 1 al 11 de febrero de 2026.
- Hallazgo: el martes 10 de feb a las 15:25 las tiendas visibles cayeron de 5,73 M a 1,66 M (−71%) durante 76 minutos, en plena hora pico. El domingo 8 a las 18:32 hubo otra caída de −44%.
- Hoy eso se descubre mirando gráficos a mano. Queremos que salte solo y que cualquiera pueda preguntarle a los datos.

## 2. Demo en vivo (≈90 s)
1. Abrir el sitio: KPIs, banner rojo de caída crítica y mapa de calor día × hora (rojo = muy por debajo de lo normal).
2. Clic en **"Cargar escenario de prueba"**: filtra domingo 8 y martes 10; KPIs y bandas rojas cambian.
3. Mover el **umbral de incidente** de 15% a 10%: aparecen más incidentes y baja el "% sin incidente".
4. Chat: "¿Cuál fue el peor incidente?" y "¿Cuántas tiendas había el martes 10 a las 15?". Abrir "fichas recuperadas" para mostrar de dónde sale la respuesta.

## 3. Herramientas de AI, trade-offs y siguientes pasos (≈45 s)
- **Claude Code**: análisis del dataset (formato ancho, 201 archivos), código, despliegue.
- **RAG en el navegador**: 239 fichas de hechos → embeddings `multilingual-e5-small` → top-6 → **Qwen2.5** (1.5B en WebGPU, 0.5B en CPU) redacta. Se le pasa además un "dato calculado" exacto, porque un modelo pequeño sin eso inventa cifras (lo probamos: el 0.5B solo daba respuestas erradas).
- **Por qué así**: cero servidor y cero API key → gratis en GitHub Pages y los datos no salen del navegador. Costo: primera carga de ~1,3 GB de modelos (luego en caché).
- **Siguiente paso**: datos por tienda/ciudad, alertas en tiempo real (Slack) cuando cae >15%, y un LLM más grande en servidor para preguntas abiertas.
