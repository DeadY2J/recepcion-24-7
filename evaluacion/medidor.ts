/** Mide lo que consume cada llamada al modelo, sin tocar el código de la aplicación. */
import { wrapLanguageModel, type LanguageModel } from "ai";

export type Consumo = { llamadas: number; entrada: number; cache: number; salida: number };
export type Precio = { entrada: number; cache: number; salida: number };

/** USD por millón de tokens, nivel de pago. Fuente: https://aistudio.google.com/docs/pricing (24/12/2026). */
const PRECIOS: Record<string, (fecha: Date) => Precio> = {
  // Sube al doble el 01/01/2027.
  "gemini-3.8-flash": (f) =>
    f < new Date("2027-01-01") ? { entrada: 0.75, cache: 0.075, salida: 3.75 } : { entrada: 1.5, cache: 0.15, salida: 7.5 },
  "gemini-3.5-flash-lite": () => ({ entrada: 0.3, cache: 0.03, salida: 2.5 }),
  "gemini-3.1-flash-lite": () => ({ entrada: 0.25, cache: 0.025, salida: 1.5 }),
};

export function precioDe(modelo: string, fecha: Date): Precio {
  const p = PRECIOS[modelo.replace(/^models\//, "")];
  if (!p) throw new Error(`No hay precio para «${modelo}». Añádelo en evaluacion/medidor.ts para poder medir y limitar el gasto.`);
  return p(fecha);
}

export const consumoCero = (): Consumo => ({ llamadas: 0, entrada: 0, cache: 0, salida: 0 });

export function costeUSD(c: Consumo, p: Precio): number {
  return ((c.entrada - c.cache) * p.entrada + c.cache * p.cache + c.salida * p.salida) / 1e6;
}

export function conMedidor(modelo: LanguageModel, consumo: Consumo): LanguageModel {
  if (typeof modelo === "string") throw new Error("Se esperaba un modelo, no un identificador");
  return wrapLanguageModel({
    model: modelo as Parameters<typeof wrapLanguageModel>[0]["model"],
    middleware: {
      wrapGenerate: async ({ doGenerate }) => {
        const r = await doGenerate();
        const entrada = r.usage.inputTokens.total;
        const salida = r.usage.outputTokens.total;
        if (entrada == null || salida == null) throw new Error("El servicio no informó del consumo: no se puede medir el coste.");
        consumo.llamadas += 1;
        consumo.entrada += entrada;
        consumo.cache += r.usage.inputTokens.cacheRead ?? 0;
        // Algunas pasarelas informan del razonamiento solo en el total: se toma lo que sea mayor.
        const crudo = r.usage.raw as { prompt_tokens?: number; total_tokens?: number } | undefined;
        const segunTotal = crudo?.total_tokens != null && crudo.prompt_tokens != null ? crudo.total_tokens - crudo.prompt_tokens : 0;
        consumo.salida += Math.max(salida, segunTotal);
        return r;
      },
    },
  });
}
