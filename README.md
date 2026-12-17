# Store Availability AI · Rappi

Dashboard de disponibilidad de tiendas + chatbot semántico (RAG) que corre **100% en el navegador**.

**Demo:** https://juandagomez12.github.io/rappi-availability-dashboard/

## Qué hace
- **Dashboard:** KPIs (pico, promedio, mínimo, incidentes, % sin incidente), serie temporal con bandas rojas en caídas, mapa de calor día × hora con semáforo, patrón por hora, pico por día y tabla de incidentes. Filtros por día, rango horario y umbral de caída.
- **Detección de incidentes:** caída súbita > umbral frente a la mediana de los 15 min previos (horario 9–21h).
- **Chatbot RAG:** 239 fichas de texto generadas de los datos (por día, día×hora, hora, incidentes, rankings) → embeddings `multilingual-e5-small` precalculados → recuperación top-6 por similitud coseno (+ boost por día/hora mencionados) → `Qwen2.5-1.5B-Instruct` (ONNX q4, WebGPU vía transformers.js) redacta la respuesta solo con esas fichas. El chat muestra las fichas usadas. Mientras el modelo descarga, responde un motor local por reglas.

## Datos
201 CSV en formato ancho (`synthetic_monitoring_visible_stores`, lectura cada 10 s, 1–11 feb 2026) → 67.141 lecturas → 11.209 minutos (`frontend/public/data.json`).

## Correr local
```bash
python scripts/build_data.py data_raw          # CSV -> frontend/public/data.json
cd frontend && npm install
npx esbuild scripts/embed.ts --bundle --platform=node --format=esm --packages=external --outfile=scripts/.embed.mjs && node scripts/.embed.mjs   # fichas RAG + embeddings
npm run dev
```

## Herramientas de AI
- **Claude Code:** análisis del dataset, código y despliegue.
- **Qwen2.5-1.5B-Instruct (ONNX q4):** LLM generativo en el navegador (WebGPU), sin API key ni servidor. El Qwen2.5-0.5B base inventaba cifras en las pruebas, y el ajuste propio `juandaGomez/shielddefence-explicador` (Qwen2.5-0.5B) se descartó por estar entrenado para ciberdefensa. Sin GPU, el chat responde con RAG + dato exacto calculado.
- **multilingual-e5-small:** embeddings para la búsqueda semántica.
- **transformers.js:** ejecuta ambos modelos en el cliente.

## Trade-offs
- Sin backend: gratis y desplegable en GitHub Pages, pero el primer uso descarga ~1,9 GB de modelos (luego quedan en caché).
- Un LLM de 1.5B es pequeño: por eso el RAG le entrega hechos ya calculados y se muestran las fuentes.
- Siguiente paso: un LLM más grande en servidor, datos por tienda/ciudad y alertas en tiempo real.
