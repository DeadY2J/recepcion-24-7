import type { LanguageModel, ModelMessage } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it } from "vitest";
import { slotsLibres } from "@/fabrica/agenda/motor";
import { crearEstadoDemo } from "@/fabrica/agenda/semilla";
import type { Contexto } from "@/fabrica/agente/herramientas";
import { responderConLLM } from "@/fabrica/agente/llm";
import { negocio as cfg } from "@/fabrica/negocio/config";

const AHORA = { fecha: "2026-11-24", hora: "23:40" };
const MANANA = "2026-11-25";
const TELEFONO = "+54 9 11 6000-1234";

type Paso = { herramienta: string; datos: object } | string;

/** Modelo simulado: ejecuta los pasos en orden y guarda lo que recibe en cada llamada. */
function modeloSimulado(pasos: Paso[]) {
  const recibido: string[] = [];
  const usage = {
    inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
    outputTokens: { total: 1, text: 1, reasoning: 0 },
  };
  const modelo = new MockLanguageModelV4({
    doGenerate: async ({ prompt }) => {
      recibido.push(JSON.stringify(prompt));
      const paso = pasos.shift()!;
      return typeof paso === "string"
        ? { content: [{ type: "text", text: paso }], finishReason: { unified: "stop", raw: "stop" }, usage, warnings: [] }
        : {
            content: [{ type: "tool-call", toolCallId: "c1", toolName: paso.herramienta, input: JSON.stringify(paso.datos) }],
            finishReason: { unified: "tool-calls", raw: "tool_calls" },
            usage,
            warnings: [],
          };
    },
  });
  return { modelo: modelo as LanguageModel, recibido };
}

function preparar() {
  const estado = crearEstadoDemo(cfg, AHORA, Date.UTC(2026, 10, 25, 2, 40));
  estado.conversaciones[TELEFONO] = { telefono: TELEFONO, mensajes: [], memoria: {} };
  const ctx = (): Contexto => ({ estado, cfg, ahora: AHORA, telefono: TELEFONO, acciones: [] });
  return { estado, ctx };
}
const usuario = (content: string): ModelMessage[] => [{ role: "user", content }];

describe("agente con IA", () => {
  it("recuerda en el mensaje siguiente el profesional de cada horario consultado", async () => {
    const { ctx } = preparar();
    const uno = modeloSimulado([{ herramienta: "buscar_horarios", datos: { fechas: [MANANA], franja: "tarde" } }, "Tengo a las 16:00"]);
    await responderConLLM(ctx(), usuario("Kinesiología mañana a la tarde"), uno.modelo);
    const dos = modeloSimulado(["ok"]);
    await responderConLLM(ctx(), usuario("La segunda"), dos.modelo);
    expect(dos.recibido[0]).toContain(`fecha ${MANANA}, hora 16:00, profesionalId lic-iglesias`);
  });

  it("deja de mostrar un horario consultado cuando se ocupa", async () => {
    const { estado, ctx } = preparar();
    const slot = { fecha: MANANA, hora: "16:00", profesionalId: "lic-iglesias" };
    estado.conversaciones[TELEFONO].memoria.consultados = [slot];
    estado.turnos.push({ ...slot, id: "x", pacienteId: "pac_1", servicioId: "rpg", estado: "confirmado", senaPagada: true, origen: "recepcion", creadoEn: 0 });
    const m = modeloSimulado(["ok"]);
    await responderConLLM(ctx(), usuario("Hola"), m.modelo);
    expect(m.recibido[0]).toContain("siguen libres: ninguno");
  });

  it("muestra al modelo todos los profesionales libres a la misma hora", async () => {
    const { ctx } = preparar();
    const m = modeloSimulado([{ herramienta: "buscar_horarios", datos: { fechas: ["2026-11-26"], hora: "12:00" } }, "ok"]);
    await responderConLLM(ctx(), usuario("RPG el jueves a las 12"), m.modelo);
    const resultado = m.recibido[1].slice(m.recibido[1].indexOf("tool-result"));
    expect(resultado).toContain("lic-romero");
    expect(resultado).toContain("lic-iglesias");
  });

  it("si falla una reserva, devuelve los horarios que de verdad están libres ese día", async () => {
    const { estado, ctx } = preparar();
    const m = modeloSimulado([
      { herramienta: "reservar_cita", datos: { fecha: MANANA, hora: "16:00", profesionalId: "lic-romero", servicioId: "kine" } },
      "ok",
    ]);
    const antes = estado.turnos.length;
    await responderConLLM(ctx(), usuario("A las 16:00"), m.modelo);
    expect(estado.turnos).toHaveLength(antes);
    const libre = slotsLibres(estado, cfg, AHORA, { fechas: [MANANA] }).find((s) => s.hora === "16:00")!;
    const ultimo = m.recibido[1].slice(m.recibido[1].indexOf("alternativas"));
    expect(ultimo).toContain(libre.profesionalId);
  });

  it("adapta las negritas al formato de WhatsApp", async () => {
    const { ctx } = preparar();
    const m = modeloSimulado(["El **jueves** a las *10:00*"]);
    expect(await responderConLLM(ctx(), usuario("Hola"), m.modelo)).toBe("El *jueves* a las *10:00*");
  });

  it("informa al modelo del horario de atención y habla de anticipo, no de seña", async () => {
    const { ctx } = preparar();
    const m = modeloSimulado(["ok"]);
    await responderConLLM(ctx(), usuario("Hola"), m.modelo);
    expect(m.recibido[0]).toContain("domingo: cerrado");
    expect(m.recibido[0]).toContain("anticipoPorcentaje");
  });
});
