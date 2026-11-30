/**
 * Almacén en memoria para la demo (cero configuración: npm run dev y listo).
 * En producción se sustituye por Supabase/Postgres implementando las mismas
 * funciones `leerEstado` / `conEstado`; el motor no cambia.
 */
import { negocio } from "../negocio/config";
import { resolverOfertasPendientes } from "./motor";
import { crearEstadoDemo } from "./semilla";
import { ahoraMs, desfaseHasta, fijarDesfaseReloj } from "./reloj";
import { ahoraEn } from "./tiempo";
import type { Estado } from "./tipos";

const g = globalThis as unknown as { __fabricaEstado?: Estado };

export function ahoraNegocio() {
  return ahoraEn(negocio.zonaHoraria, new Date(ahoraMs()));
}

export function leerEstado(): Estado {
  if (!g.__fabricaEstado) g.__fabricaEstado = crearEstadoDemo(negocio, ahoraNegocio());
  resolverOfertasPendientes(g.__fabricaEstado, negocio);
  return g.__fabricaEstado;
}

/** Ejecuta una mutación sobre el estado (punto único para cambiar a una BD transaccional). */
export function conEstado<T>(fn: (estado: Estado) => T): T {
  return fn(leerEstado());
}

/**
 * Vuelve a los datos de demo. Con `horaSimulada` ("HH:mm") el reloj de la demo pasa a esa
 * hora de hoy en la zona del negocio (lo usa el modo presentación); sin ella, hora real.
 */
export function reiniciarDemo(horaSimulada?: string): Estado {
  fijarDesfaseReloj(horaSimulada ? desfaseHasta(horaSimulada, negocio.zonaHoraria, Date.now()) : 0);
  g.__fabricaEstado = crearEstadoDemo(negocio, ahoraNegocio());
  return g.__fabricaEstado;
}
