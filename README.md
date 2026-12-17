# Store Availability AI · Rappi

Dashboard de disponibilidad de tiendas + chatbot semántico (RAG) que corre **100% en el navegador**.

**Demo:** https://juandagomez12.github.io/rappi-availability-dashboard/

## Qué hace
- **Dashboard:** KPIs (pico, promedio, mínimo, incidentes, % sin incidente), serie temporal con bandas rojas en caídas, mapa de calor día × hora con semáforo, patrón por hora, pico por día y tabla de incidentes. Filtros por día, rango horario y umbral de caída.
- **Detección de incidentes:** caída súbita > umbral frente a la mediana de los 15 min previos (horario 9–21h).
- **Chatbot RAG:** 239 fichas de texto generadas en el navegador a partir de los datos (por día, día×hora, hora, incidentes, rankings, fin de semana) → búsqueda BM25 + boosts por día/hora (instantánea, sin descargas, apta para celular vía QR) → **Qwen3.8-27B en Groq** redacta la respuesta solo con esas fichas y un "dato calculado" exacto. El chat muestra las fichas usadas. Sin key o si falla la API, responde el motor exacto.

## Datos
201 CSV en formato ancho (`synthetic_monitoring_visible_stores`, lectura cada 10 s, 1–11 feb 2026) → 67.141 lecturas → 11.209 minutos (`frontend/public/data.json`).

## Correr local
```bash
python scripts/build_data.py data_raw   # CSV -> frontend/public/data.json
cd frontend && npm install
echo VITE_GROQ_KEY=tu_key > .env        # opcional: sin key responde el motor exacto
npm run dev
```
En GitHub Pages la key se inyecta en el build desde el secreto `GROQ_API_KEY`.

## Herramientas de AI
- **Claude Code:** análisis del dataset, código y despliegue.
- **Qwen3.8-27B (Groq):** LLM que redacta las respuestas; ~1 s por respuesta.
- **Evolución:** primero probamos Qwen corriendo 100% en el navegador (transformers.js + WebGPU). El 0.5B inventaba cifras y el 1.5B pesaba ~1,8 GB y fallaba en GPUs Intel: inviable para alguien que escanea un QR. Por eso: búsqueda local liviana + Qwen alojado.

## Trade-offs
- Sin backend propio: gratis en GitHub Pages; la key de Groq va dentro del sitio (aceptable para una prueba; en producción iría en un backend/proxy).
- BM25 en vez de embeddings: cero descarga en el celular; con fichas bien redactadas y boosts por fecha/hora la recuperación es precisa para este dataset.
- Siguiente paso: datos por tienda/ciudad, alertas en tiempo real cuando cae >15%, y proxy con rate limit para la key.
