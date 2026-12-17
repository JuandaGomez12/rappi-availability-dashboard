# Rappi Hackathon — reglas obligatorias

Hackatón de 2 horas. Objetivo: un flujo end-to-end funcional y demostrable, no arquitectura bonita.

## 1. Modo velocidad
- Respuestas cortas y directas, estilo caveman (skill `caveman`). Cero relleno.
- Cero sobreingeniería: un flujo end-to-end que funcione le gana a cualquier arquitectura compleja.
- Nada de capas, abstracciones ni archivos extra si no hacen falta para la demo.

## 2. Regla de inicio (Grill Me)
- Al recibir el caso de negocio: máximo **5 preguntas cortas** (skill `grill-me`, una sola ronda, cada una con respuesta recomendada) para cerrar el alcance mínimo (MVP).
- Con las respuestas (o si el usuario dice "dale"), pasar directo a código.

## 3. Backend (FastAPI) — `backend/`
- Python + FastAPI + Pydantic + datos en memoria. SQLite simple solo si de verdad hace falta.
- Cero Docker, cero configuraciones pesadas, cero auth salvo que el caso lo exija.
- Siempre incluir endpoints con **datos semilla (seed data) realistas** (nombres, zonas de Bogotá/CDMX, montos en moneda local, tiempos de entrega creíbles).
- Endpoint `POST /seed` o `GET /scenario` para cargar el escenario de prueba de la demo.
- Mantener `GET /health`. CORS abierto (`*`).
- Usar la skill `fastapi-expert` como referencia, ignorando lo que sobre para un MVP (JWT, SQLAlchemy async, etc.).

## 4. Frontend (UI/UX) — `frontend/`
- Vite + React + TypeScript + Tailwind + `lucide-react`.
- Estilo producto real moderno (delivery/fintech): limpio, buen espaciado, colores de marca coherentes (naranja/coral tipo Rappi como acento).
- Siempre incluir un botón **"Cargar escenario de prueba"** para la demo en vivo.
- Siempre incluir una vista **"Impacto / KPIs de negocio"** que reaccione a la lógica del caso (los números cambian cuando cambian los datos).
- Usar la skill `ui-ux-pro-max` para decisiones visuales cuando haga falta.

## 5. Preparación del pitch
Al terminar el código, ayudar a redactar un guion de **3 minutos**:
1. **Problema + métrica** (≈45 s): qué duele y cuánto cuesta.
2. **Demo en vivo** (≈90 s): cargar escenario de prueba → flujo principal → KPIs moviéndose.
3. **Trade-offs técnicos y siguientes pasos** (≈45 s): qué se simplificó y qué sigue para producción.

## Cómo arrancar
- Backend: `cd backend; .\.venv\Scripts\python -m uvicorn main:app --reload --port 8000`
- Frontend: `cd frontend; npm run dev`
