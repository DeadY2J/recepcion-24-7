/** Evaluación con un modelo real. Gasta dinero: se lanza a mano con `npm run evaluar`. Ver README.md. */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import type { ModelMessage } from "ai";
import { expect, it } from "vitest";
import { crearEstadoDemo } from "@/fabrica/agenda/semilla";
import type { Contexto } from "@/fabrica/agente/herramientas";
import { modeloConfigurado, responderConLLM } from "@/fabrica/agente/llm";
import { negocio as cfg } from "@/fabrica/negocio/config";
import { PROHIBIDAS } from "../tests/prohibidas";
import { AHORA, CASOS, TS_AHORA, type Caso } from "./casos";
import { conMedidor, consumoCero, costeUSD, precioDe } from "./medidor";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const REPETICIONES = Number(process.env.EVAL_REPETICIONES ?? 3);
const MAX_USD = Number(process.env.EVAL_MAX_USD ?? 0.5);
const SOLO = process.env.EVAL_CASOS?.split(",");
/** Conversaciones a la vez; cada una tiene su propia agenda, así que no se mezclan. */
const PARALELO = Number(process.env.EVAL_PARALELO ?? 4);
const PAUSA_MS = Number(process.env.EVAL_PAUSA_MS ?? 0);

async function ejecutar(caso: Caso) {
  const { modelo, nombre } = modeloConfigurado()!;
  const consumo = consumoCero();
  const medido = conMedidor(modelo, consumo);
  const estado = crearEstadoDemo(cfg, AHORA, TS_AHORA);
  estado.conversaciones[caso.telefono] = { telefono: caso.telefono, mensajes: [], memoria: {} };
  const antes = structuredClone(estado);
  const historial: ModelMessage[] = [];
  const respuestas: string[] = [];
  const acciones: string[] = [];
  const latencias: number[] = [];
  let error: string | undefined;

  const decir = async (texto: string) => {
    historial.push({ role: "user", content: texto });
    const ctx: Contexto = { estado, cfg, ahora: AHORA, telefono: caso.telefono, acciones: [] };
    const t0 = performance.now();
    try {
      const r = await responderConLLM(ctx, historial.slice(-12), medido);
      respuestas.push(r);
      historial.push({ role: "assistant", content: r });
    } finally {
      latencias.push(performance.now() - t0);
      acciones.push(...ctx.acciones);
    }
  };

  const comprobar = () => caso.comprobar({ antes, despues: estado, respuestas, acciones });
  let fallos: string[] = [];
  try {
    for (const m of caso.mensajes(antes)) await decir(m);
    fallos = comprobar();
    for (let i = 0; caso.confirma && acciones.length === 0 && i < 2; i++) {
      await decir("Sí, confirmo. Si hay varias opciones, la primera");
      fallos = comprobar();
    }
  } catch (e) {
    error = (e as Error).message;
  }
  const noNeutro = respuestas.flatMap((r) => PROHIBIDAS.map((re) => r.match(re)?.[0]).filter((x): x is string => Boolean(x)));
  const usd = costeUSD(consumo, precioDe(nombre, new Date()));
  return { caso: caso.id, grupo: caso.grupo, ok: !error && fallos.length === 0, fallos, error, noNeutro, acciones, latencias, consumo, usd, historial };
}

it("evalúa el modelo configurado", async () => {
  const conf = modeloConfigurado();
  if (!conf) throw new Error("No hay modelo configurado: rellena OPENAI_COMPATIBLE_* en .env.local (ver evaluacion/README.md).");
  precioDe(conf.nombre, new Date());
  const casos = CASOS.filter((c) => !SOLO || SOLO.includes(c.id));
  const resultados: Awaited<ReturnType<typeof ejecutar>>[] = [];
  let gastado = 0;
  let cortado = false;

  const pendientes = Array.from({ length: REPETICIONES }, () => casos).flat();
  const trabajador = async () => {
    while (pendientes.length) {
      if (gastado >= MAX_USD) {
        cortado = true;
        return;
      }
      const r = await ejecutar(pendientes.shift()!);
      gastado += r.usd;
      resultados.push(r);
      console.log(`${r.ok ? "✓" : r.error ? "!" : "✗"} ${r.caso} · ${r.usd.toFixed(5)} USD${r.error ? ` · ${r.error}` : r.fallos.length ? ` · ${r.fallos.join("; ")}` : ""}`);
      if (PAUSA_MS) await new Promise((ok) => setTimeout(ok, PAUSA_MS));
    }
  };
  await Promise.all(Array.from({ length: PARALELO }, trabajador));

  const validos = resultados.filter((r) => !r.error);
  const lat = validos.flatMap((r) => r.latencias).sort((a, b) => a - b);
  const pct = (p: number) => (lat.length ? Math.round(lat[Math.min(lat.length - 1, Math.floor(lat.length * p))]) : null);
  const resumen = {
    modelo: conf.nombre,
    razonamiento: process.env.OPENAI_COMPATIBLE_REASONING_EFFORT || "por defecto",
    fecha: new Date().toISOString(),
    conversaciones: resultados.length,
    aciertos: resultados.filter((r) => r.ok).length,
    erroresTecnicos: resultados.length - validos.length,
    conPalabrasNoNeutras: resultados.filter((r) => r.noNeutro.length).length,
    usdTotal: gastado,
    usdPorConversacion: validos.length ? validos.reduce((s, r) => s + r.usd, 0) / validos.length : null,
    latenciaMedianaMs: pct(0.5),
    latenciaP95Ms: pct(0.95),
    cortadoPorTope: cortado,
  };
  mkdirSync("evaluacion/resultados", { recursive: true });
  const archivo = `evaluacion/resultados/${conf.nombre.replace(/[^\w.-]/g, "_")}-${resumen.fecha.replace(/[:.]/g, "-")}.json`;
  writeFileSync(archivo, JSON.stringify({ resumen, resultados }, null, 2));
  console.log(resumen, `\nConversaciones completas en ${archivo}`);
  expect(resultados.length).toBeGreaterThan(0);
  expect(resumen.erroresTecnicos, "hubo errores técnicos: la medida no es completa").toBe(0);
});
