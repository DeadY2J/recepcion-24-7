# Estado · Recepción 24/7

Revisión del 27/11/2026.

## Gemini como IA real (30/12/2026)
- Medido en local con `npm run evaluar` (conversaciones ficticias, razonamiento «low», 3 vueltas por pasada):

| | 3.5 Flash-Lite | 3.8 Flash |
|---|---|---|
| Pasada 1 (15 casos) | 40/45 | 42/45 |
| Pasada 2, app corregida (16 casos) | 46/48 | 48/48 |
| Pasada 3, últimos ajustes | 46/48 | 45/48 |
| Coste por conversación | 0,0018 USD | 0,0040 USD (el doble desde el 01/01/2027) |
| Respuesta mediana / p95 | 1,1 s / 1,8 s | 3,7 s / 7,6 s |

- Los 3 fallos de 3.8 Flash y 1 de los 2 de Flash-Lite en la pasada 3 son del paciente simulado: contestaba «sí» cuando le
  pedían elegir profesional. Ya elige la primera opción; ese cambio no se ha vuelto a pasar con Gemini.
- Flash-Lite reservó 3 veces una hora que el paciente no había aceptado (2 en la pasada 2 y 1 en la 3). 3.8 Flash, ninguna.
- Corregido en la app: el agente perdía el profesional entre mensajes, no conocía el horario de atención, decía «seña»
  y usaba negritas con doble asterisco. Producción sigue con el agente por reglas.
- Antes de activarlo en producción: límite de peticiones compartido (la demo es pública y gasta saldo) y revisar el respaldo:
  si la IA falla después de reservar, el agente por reglas responde sin saberlo.

## WhatsApp real (01/12/2026)
- Probado con una cuenta real de WhatsApp Cloud API (número de prueba de Meta): un mensaje desde un móvil verificado
  recibe respuesta de la recepcionista desde producción (`recepcion-24-7.vercel.app`). Sin cambios de código.
- Webhook `/api/whatsapp/webhook` verificado desde el panel de Meta. Comprobado en producción: verify token incorrecto → 403,
  POST sin firma `X-Hub-Signature-256` → 401. La firma con el App Secret real queda probada al responder.
- Token permanente de un usuario del sistema (no caduca). La cuenta de WhatsApp debe estar suscrita a la app
  (`POST /{WABA_ID}/subscribed_apps`): sin eso Meta no envía los mensajes al webhook.
- `DEMO_PUBLICA=1` en producción para que la demo web siga abierta con WhatsApp activo (el simulador nunca envía WhatsApp).
- Responde el agente por reglas (sin clave de IA). Solo contesta a números verificados mientras la app de Meta no esté publicada.

## Modo presentación (28/11/2026)
- Botón «Ver la demo de 60 s»: reinicia los datos y ejecuta el guion de `PROSPECCION.md` (≈55 s) con subtítulos de la
  voz en off y una barra de seis escenas: audio de Laura, cambio de cita, hueco liberado que acepta la lista de espera,
  número nuevo que reserva y paga el anticipo de prueba, y cierre con las métricas.
- Usa la misma API que una persona (chat, estado, checkout de prueba); el motor no tiene atajos. «Detener» corta el
  guion y «Reiniciar demo» vuelve a los datos iniciales. En móvil cambia solo entre la conversación y la clínica.
- Comprobado con Playwright: 0 errores de consola, la oferta queda asignada y el anticipo aprobado al terminar.

## Rediseño visual del 28/11/2026
- Identidad propia: azul noche y menta, tono sereno. Newsreader (serif, la voz de Sofi) y Hanken Grotesk (interfaz),
  ambas OFL y alojadas en el proyecto (sin Google Fonts; la CSP no cambia).
- La conversación es la protagonista: ocupa la columna izquierda, fija al desplazarse en escritorio. Sofi habla en serif
  sobre la noche; el paciente, en burbujas claras.
- Elemento memorable: dial de 24 h con una luz por cada cita atendida por la IA (menta si la clínica estaba cerrada).
  La última cita atendida se enciende en su hora. Regla en el motor: `atencionesPorHora` y `abiertaEn` (con tests).
- La semilla reparte el historial en horas creíbles (consultas nocturnas de verdad nocturnas).
- Se quitó el voseo que quedaba en la interfaz y el checkout («Escribile», «mirá», «Escribí», «Pedile», «Revisá») y el
  test de español neutro ahora detecta formas acabadas en vocal con tilde.
- Accesibilidad: foco visible en menta, dial con descripción textual, `prefers-reduced-motion` respetado; sin desbordamiento a 390 px.

## Revisión del 28/11/2026 (auditoría fase 4)
- CSP completa con nonce por petición (`src/proxy.ts`), verificada en navegador sin errores.
- Webhook de Mercado Pago con firma `x-signature` obligatoria y comprobación del importe del anticipo.
- `verify_token` de WhatsApp comparado en tiempo constante.
- Nuevo test de español neutro sobre todos los textos de `src/`.
- Typecheck, 58 tests, build y `npm audit` (0 vulnerabilidades) en verde; axe sin incidencias en la vista inicial; sin desbordamiento a 375 px.
- Pendiente con cuentas reales (no se da por bueno): WhatsApp Cloud API y Mercado Pago con cuentas de prueba reales (firma del webhook incluida: solo está probada con firmas generadas en los tests), IA real con clave, Supabase con RLS y autenticación del panel de la clínica.
- Detalle en `AUDITORIA.md`. No desplegado.

## Hecho
- Recepcionista de WhatsApp para una clínica ficticia (Kinesio Palermo): reserva, mueve y cancela citas, cobra anticipo
  (checkout de prueba) y ofrece los huecos liberados a la lista de espera.
- Agente por reglas que funciona sin claves; agente con IA (Claude o gateway compatible con OpenAI) si hay clave.
- Textos en español neutro con tuteo. En esta revisión se cambiaron las herramientas del agente con IA de «turno» a «cita», y se quitó el voseo del README («Probala», «Abrí», «Copiá»).
- Comprobado hoy: 18 tests, typecheck, build y `npm audit` (0 vulnerabilidades) en local; CI en verde en `main`.
- `AUDITORIA.md` al día: sin críticos ni altos abiertos.

## Pendiente
- Probar con una cuenta de prueba de Mercado Pago. WhatsApp ya está probado (01/12).
- WhatsApp: audios entrantes (transcripción) y publicar la app de Meta con un número propio.
- Supabase con RLS en lugar del almacén en memoria; autenticación del panel de la clínica.
- Límite de peticiones compartido (ver AUDITORIA.md).
- Lighthouse en Vercel y prueba en móviles físicos (axe y emulación móvil ya hechos).

## Cómo probarlo
```bash
npm ci
npm run dev        # http://localhost:3000, modo demo sin claves
npm test && npm run typecheck && npm run build
```
