# Prospección · Recepción 24/7

Fase 6 del flujo de la Fábrica. Los candidatos salen de Radar Pyme (sector «Fisioterapia y kinesiología» u otro de salud).
Mensajes siempre uno a uno, enviados a mano por una persona; nunca envíos masivos ni automáticos.

## Perfil de cliente ideal

- **Negocio**: clínica o consultorio pequeño de kinesiología, fisioterapia, odontología, psicología o nutrición.
  De 1 a 6 profesionales, una sede, en una capital de Latinoamérica.
- **Señales** (las detecta Radar Pyme): reserva solo por WhatsApp o teléfono, sin reservas en línea, web inexistente o
  que es solo una red social, reseñas que mencionan «no contestan» o «difícil conseguir cita».
- **Dolor**: mensajes sin contestar por la noche, ausencias sin aviso, la recepción saturada de WhatsApp.
- **Quién decide**: el dueño o la dueña, que suele ser también profesional de la clínica.
- **Descartar**: cadenas grandes con sistema propio, clínicas que ya usan una agenda en línea con recordatorios.

## Mensaje de primer contacto (WhatsApp, uno a uno)

> Hola, [NOMBRE]. Soy Jorge, desarrollo software para clínicas pequeñas. Vi que en [NOMBRE_CLÍNICA] las citas se piden
> por WhatsApp y preparé una demo con sus servicios y horarios: una asistente que contesta a cualquier hora, mueve citas
> y, si alguien cancela, ofrece el hueco a la lista de espera.
>
> Puedes verla aquí en un minuto: [ENLACE_DEMO]
>
> Si te parece útil, te cuento cómo quedaría con tu número real. Si no te interesa, dímelo y no vuelvo a escribirte.

Reglas: un solo mensaje por clínica, personalizado con algo real de su ficha, sin adjuntos y con la frase de baja.
Si no hay respuesta en 7 días, como mucho un recordatorio breve; después, nada más.

## Guion de la demo (60 segundos)

| Tiempo | Pantalla | Voz en off |
|---|---|---|
| 0-5 s | Sala de demo: chat a la izquierda, agenda a la derecha | «Son las 23:40 y una paciente escribe a su clínica.» |
| 5-20 s | Laura toca el audio: «¿Me puedes pasar la cita del jueves a la tarde?»; la asistente ofrece tres horarios | «La asistente entiende el audio y le ofrece horarios libres reales.» |
| 20-30 s | Responde «1»: la cita se ilumina en la agenda del jueves | «Responde con un número y la cita se mueve sola.» |
| 30-42 s | «Hueco liberado, ofrecido a…»; alguien de la lista de espera lo acepta y sube el dinero recuperado | «El hueco que quedó libre se ofrece al instante a la lista de espera. Esa hora ya no se pierde.» |
| 42-55 s | Número nuevo pide una cita, elige horario y paga el anticipo en el checkout de prueba | «Los pacientes nuevos reservan y dejan un anticipo para confirmar.» |
| 55-60 s | Panel con las métricas del mes | «Recepción 24/7: tu clínica contesta siempre.» |

## Piloto de 7 días

Oferta de cierre para quien respondió y vio la demo: probarlo una semana con su negocio real antes de decidir.
Se ofrece en la segunda conversación, nunca en el primer mensaje.

**Reglas comunes**
- Día 0 (30 minutos con el dueño): se acuerdan **una sola cosa que medir**, cómo está hoy y **qué cifra decide si
  sigue**. Se apunta antes de empezar; si no hay datos de partida, se dice y se mide desde cero.
- Mensajes a clientes del negocio: siempre uno a uno, revisados y enviados a mano por una persona.
- Día 7 (20 minutos): se miran los números juntos. Si se alcanzó la cifra, se pasa al presupuesto en PDF (fase 5).
  Si no, se termina sin compromiso: se entregan sus datos exportados y se borran de la demo.
- Límite de preparación por parte de Jorge: [HORAS_MAX_PILOTO] h. Precio del piloto: [PRECIO_PILOTO]
  (gratis o descontado del presupuesto si sigue).

**Qué se prueba**: la asistente contesta las solicitudes de cita que llegan fuera de horario a través de un enlace
propio («Reserva tu cita aquí») en el perfil de Instagram, Google Maps y el mensaje automático de ausencia de su WhatsApp.
Su número principal no se toca durante el piloto.

| Qué se mide | Cifra que decide (ejemplo, se ajusta el día 0) |
|---|---|
| Citas reservadas por la asistente fuera de horario | 5 o más en la semana |
| Huecos por cancelación rellenados con la lista de espera | al menos 1 |
| Preguntas que la asistente no supo responder | menos de 3 por día (si hay más, se amplía la configuración) |

Texto para ofrecerlo:

> Si te parece, lo probamos 7 días con tus servicios y horarios reales, sin tocar tu número de WhatsApp: ponemos un
> enlace de reserva en tu perfil y vemos cuántas citas entran fuera de horario. Al final de la semana lo revisamos juntos
> y decides.

**Antes de ofrecerlo (interno)**: guardar las citas en Supabase (hoy el almacén es en memoria y se perdería con un
despliegue) y probar el flujo completo con la configuración de la clínica.
