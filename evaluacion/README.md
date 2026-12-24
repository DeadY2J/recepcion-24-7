# Evaluación con un modelo real

Pasa 15 conversaciones ficticias por el agente con IA y comprueba en la agenda si reservó, movió o canceló lo correcto.
Mide también coste, tiempo de respuesta y español neutro. No envía WhatsApp ni toca los datos de la demo.

En `.env.local` (nunca en el repositorio):

```
OPENAI_COMPATIBLE_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/
OPENAI_COMPATIBLE_API_KEY=
OPENAI_COMPATIBLE_MODEL=gemini-3.5-flash-lite
OPENAI_COMPATIBLE_REASONING_EFFORT=low
```

`npm run evaluar` lanza 3 vueltas y deja de empezar conversaciones al llegar a 0,50 USD. Se ajusta con `EVAL_REPETICIONES`,
`EVAL_MAX_USD`, `EVAL_CASOS` (ids separados por comas), `EVAL_PARALELO` (4 a la vez) y `EVAL_PAUSA_MS` (si la clave tiene un
límite bajo de peticiones). Las conversaciones ya empezadas al llegar al tope se terminan.
Las conversaciones completas quedan en `evaluacion/resultados/` (fuera de git): conviene leerlas, porque las
comprobaciones automáticas no detectan todo. Si `ANTHROPIC_API_KEY` está rellena, tiene prioridad sobre Gemini.
El coste es una estimación con los tokens que informa la API y los precios de `medidor.ts`.
