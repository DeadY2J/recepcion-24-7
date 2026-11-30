/**
 * Reloj de la demo. En producción es la hora real; en modo demo el modo presentación
 * puede adelantarlo a una hora concreta (p. ej. las 23:40) para que el guion cuente
 * lo que pasa con la clínica cerrada. Todo el servidor lee la hora desde aquí.
 */
import { aMinutos, ahoraEn } from "./tiempo";

const g = globalThis as unknown as { __fabricaDesfaseMs?: number };

/** Milisegundos actuales según el reloj de la demo. */
export function ahoraMs(): number {
  return Date.now() + (g.__fabricaDesfaseMs ?? 0);
}

/** Desfase actual respecto a la hora real (0 = hora real). */
export function desfaseReloj(): number {
  return g.__fabricaDesfaseMs ?? 0;
}

export function fijarDesfaseReloj(ms: number): void {
  g.__fabricaDesfaseMs = ms;
}

/** "HH:mm" válido de 00:00 a 23:59. */
export function esHoraValida(hora: unknown): hora is string {
  return typeof hora === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(hora);
}

/**
 * Desfase que hay que sumar a la hora real para que en la zona del negocio sean
 * las `hora` de hoy (mismo día local). Puro: la hora real llega por parámetro.
 */
export function desfaseHasta(hora: string, zonaHoraria: string, realMs: number): number {
  if (!esHoraValida(hora)) throw new Error("Hora no válida");
  const d = new Date(realMs);
  const local = aMinutos(ahoraEn(zonaHoraria, d).hora);
  return (aMinutos(hora) - local) * 60_000 - d.getUTCSeconds() * 1000 - d.getUTCMilliseconds();
}
