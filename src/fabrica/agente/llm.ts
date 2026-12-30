/**
 * Agente con LLM real. Proveedores, por orden de preferencia:
 *  1. ANTHROPIC_API_KEY            → Claude (ANTHROPIC_MODEL, por defecto claude-haiku-5-5)
 *  2. OPENAI_COMPATIBLE_BASE_URL   → cualquier gateway compatible con OpenAI
 *                                    (Gemini, OmniRoute, OpenRouter, Ollama, LM Studio…)
 * Si no hay ninguno configurado, se usa el agente demo sin conexión.
 */
import { anthropic } from "@ai-sdk/anthropic";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { defaultSettingsMiddleware, generateText, stepCountIs, tool, wrapLanguageModel, type LanguageModel, type ModelMessage } from "ai";
import { z } from "zod";
import { fechaLarga, nombreDia, sumarDias } from "../agenda/tiempo";
import type { Slot } from "../agenda/tipos";
import type { Contexto } from "./herramientas";
import { buscarHorarios, cancelarTurno, consultadosLibres, describirSlot, describirTurno, infoNegocio, misTurnos, moverTurno, recordarConsultados, reservarTurno } from "./herramientas";

export function modeloConfigurado(): { modelo: LanguageModel; nombre: string } | null {
  if (process.env.ANTHROPIC_API_KEY) {
    const id = process.env.ANTHROPIC_MODEL ?? "claude-haiku-5-5";
    return { modelo: anthropic(id), nombre: id };
  }
  if (process.env.OPENAI_COMPATIBLE_BASE_URL) {
    const proveedor = createOpenAICompatible({
      name: "gateway",
      baseURL: process.env.OPENAI_COMPATIBLE_BASE_URL,
      apiKey: process.env.OPENAI_COMPATIBLE_API_KEY,
    });
    const id = process.env.OPENAI_COMPATIBLE_MODEL ?? "gpt-4o-mini";
    // Los modelos que razonan (p. ej. Gemini) cobran ese razonamiento como salida: aquí se puede limitar.
    const razonamiento = process.env.OPENAI_COMPATIBLE_REASONING_EFFORT;
    const modelo = razonamiento
      ? wrapLanguageModel({
          model: proveedor(id),
          middleware: defaultSettingsMiddleware({ settings: { providerOptions: { gateway: { reasoningEffort: razonamiento } } } }),
        })
      : proveedor(id);
    return { modelo, nombre: id };
  }
  return null;
}

function instrucciones(ctx: Contexto): string {
  const { cfg, ahora } = ctx;
  const { paciente, turnos } = misTurnos(ctx);
  const proximos = Array.from({ length: 8 }, (_, i) => {
    const f = sumarDias(ahora.fecha, i);
    return `${nombreDia(f)} = ${f}`;
  }).join(", ");
  const consultados = consultadosLibres(ctx);
  return `Eres ${cfg.nombreAsistente}, la asistente de WhatsApp de ${cfg.nombre} (${cfg.rubro}, ${cfg.ciudad}).
Hablas en español latinoamericano neutro con tuteo ("tú", "tienes", "quieres"): sin voseo ni modismos regionales, con palabras que se entiendan en todos los países (por ejemplo "cita" en vez de "turno", "anticipo" en vez de "seña", aunque el paciente las use). Entiendes cualquier acento y modismo regional que use el paciente (voseo, "che", "pana", "güey"…), pero siempre respondes en neutro. Eres cálida, breve y resolutiva, como una recepcionista excelente. Usa *negritas* de WhatsApp (un solo asterisco a cada lado) para fechas y horas y algún emoji, sin exagerar.

Ahora es ${fechaLarga(ahora.fecha)} (${ahora.fecha}), ${ahora.hora} h en ${cfg.ciudad}. Próximos días: ${proximos}.

Quien escribe: ${paciente ? `${paciente.nombre} (paciente registrado)` : "un número nuevo; pídele el nombre antes de reservar"}.
Sus citas futuras: ${turnos.length ? turnos.map((t) => `[${t.id}] ${describirTurno(cfg, t)}`).join("; ") : "ninguna"}.
Horarios que ya consultaste en esta conversación y siguen libres: ${consultados.length ? consultados.map((s) => `${describirSlot(cfg, s)} [fecha ${s.fecha}, hora ${s.hora}, profesionalId ${s.profesionalId}]`).join("; ") : "ninguno"}.

Datos del negocio: ${JSON.stringify(infoNegocio(cfg))}

Reglas:
- Nunca inventes horarios: consulta siempre buscar_horarios antes de ofrecer o reservar.
- Di siempre el profesional junto a cada horario y resérvalo con ese mismo profesionalId.
- Reserva o mueve solo al horario exacto que el paciente pidió o eligió. Si no está libre, ofrece alternativas y espera su respuesta: nunca elijas otro horario por él.
- Si una herramienta devuelve un error, ofrece las alternativas que incluye; no digas que un horario se ocupó si sigue apareciendo libre.
- Ofrece como máximo 3 opciones numeradas (1️⃣ 2️⃣ 3️⃣). Si el paciente ya fue claro (día y hora libres), hazlo directamente.
- Al reservar se genera un link de anticipo de Mercado Pago (${cfg.senaPorcentaje}%); avisa que se descuenta del total. El link se adjunta solo, no lo escribas.
- Al mover una cita el anticipo se conserva. Al cancelar, cuenta que el lugar se ofrece a la lista de espera.
- Si piden algo médico (diagnósticos, medicación), no opines: ofrece una cita con el profesional.
- Respuestas de máximo 5 líneas.`;
}

const slotSchema = {
  fecha: z.string().describe("YYYY-MM-DD"),
  hora: z.string().describe("HH:mm"),
  profesionalId: z.string(),
};

export async function responderConLLM(ctx: Contexto, historial: ModelMessage[], modelo: LanguageModel): Promise<string> {
  const { cfg } = ctx;
  const conTexto = (slots: Slot[]) => {
    recordarConsultados(ctx, slots);
    return slots.map((s) => ({ ...s, texto: describirSlot(cfg, s) }));
  };
  const fallo = (e: unknown, fecha: string) => ({
    ok: false,
    error: (e as Error).message,
    alternativas: conTexto(buscarHorarios(ctx, { fechas: [fecha], limite: 12, todosLosProfesionales: true })),
  });
  const herramientas = {
    buscar_horarios: tool({
      description: "Busca horarios libres. Sin fechas busca en los próximos 10 días.",
      inputSchema: z.object({
        fechas: z.array(z.string()).optional().describe("Fechas YYYY-MM-DD"),
        franja: z.enum(["mañana", "tarde"]).optional(),
        hora: z.string().optional().describe("HH:mm preferida"),
        profesionalId: z.string().optional(),
      }),
      execute: async (f) => conTexto(buscarHorarios(ctx, { ...f, limite: 12, todosLosProfesionales: true })),
    }),
    reservar_cita: tool({
      description: "Reserva una cita nueva para quien escribe y genera el link de anticipo.",
      inputSchema: z.object({ ...slotSchema, servicioId: z.string(), nombre: z.string().optional() }),
      execute: async ({ fecha, hora, profesionalId, servicioId, nombre }) => {
        try {
          const { turno, pago } = reservarTurno(ctx, { slot: { fecha, hora, profesionalId }, servicioId, nombre });
          return { ok: true, cita: describirTurno(cfg, turno), anticipo: pago?.monto };
        } catch (e) {
          return fallo(e, fecha);
        }
      },
    }),
    mover_cita: tool({
      description: "Mueve una cita existente del paciente a otro horario libre.",
      inputSchema: z.object({ turnoId: z.string(), ...slotSchema }),
      execute: async ({ turnoId, fecha, hora, profesionalId }) => {
        try {
          return { ok: true, cita: describirTurno(cfg, moverTurno(ctx, turnoId, { fecha, hora, profesionalId })) };
        } catch (e) {
          return fallo(e, fecha);
        }
      },
    }),
    cancelar_cita: tool({
      description: "Cancela una cita del paciente.",
      inputSchema: z.object({ turnoId: z.string() }),
      execute: async ({ turnoId }) => {
        try {
          return { ok: true, cita: describirTurno(cfg, cancelarTurno(ctx, turnoId)) };
        } catch (e) {
          return { ok: false, error: (e as Error).message };
        }
      },
    }),
  };

  const r = await generateText({
    model: modelo,
    system: instrucciones(ctx),
    messages: historial,
    tools: herramientas,
    stopWhen: stepCountIs(6),
    maxRetries: 1,
  });
  // WhatsApp marca la negrita con un solo asterisco; con dos se verían los asteriscos.
  return r.text.trim().replace(/\*\*(.+?)\*\*/g, "*$1*") || "¡Listo! ¿Te ayudo con algo más?";
}

