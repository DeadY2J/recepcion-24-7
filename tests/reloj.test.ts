import { afterEach, describe, expect, it } from "vitest";
import { ahoraNegocio, leerEstado, reiniciarDemo } from "@/fabrica/agenda/almacen";
import { ahoraMs, desfaseHasta, desfaseReloj, esHoraValida, fijarDesfaseReloj } from "@/fabrica/agenda/reloj";
import { ahoraEn } from "@/fabrica/agenda/tiempo";
import { procesarMensaje } from "@/fabrica/agente";
import { negocio } from "@/fabrica/negocio/config";

afterEach(() => fijarDesfaseReloj(0));

describe("reloj de la demo", () => {
  it("valida horas HH:mm", () => {
    expect(esHoraValida("23:40")).toBe(true);
    expect(esHoraValida("00:00")).toBe(true);
    for (const h of ["24:00", "7:30", "23:60", "", null, 2340]) expect(esHoraValida(h)).toBe(false);
  });

  it("calcula el desfase hasta una hora del mismo día en la zona del negocio", () => {
    const real = Date.UTC(2026, 10, 30, 12, 0, 17, 250); // 09:00:17 en Buenos Aires (UTC-3)
    const d = desfaseHasta("23:40", "America/Argentina/Buenos_Aires", real);
    expect(ahoraEn("America/Argentina/Buenos_Aires", new Date(real + d))).toEqual({ fecha: "2026-11-30", hora: "23:40" });
    expect(() => desfaseHasta("25:00", "America/Argentina/Buenos_Aires", real)).toThrow();
  });

  it("el modo presentación pone la clínica a las 23:40 y reiniciar vuelve a la hora real", () => {
    reiniciarDemo("23:40");
    expect(ahoraNegocio().hora).toBe("23:40");
    expect(desfaseReloj()).not.toBe(0);
    reiniciarDemo();
    expect(desfaseReloj()).toBe(0);
    expect(Math.abs(ahoraMs() - Date.now())).toBeLessThan(50);
  });

  it("a las 23:40 los mensajes llevan la hora simulada y cuentan como fuera de horario", async () => {
    reiniciarDemo("23:40");
    await procesarMensaje("+54 9 11 5555-0101", "Hola");
    const e = leerEstado();
    const conv = Object.values(e.conversaciones)[0];
    expect(ahoraEn(negocio.zonaHoraria, new Date(conv.mensajes[0].ts)).hora).toBe("23:40");
    expect(e.eventos.some((ev) => ev.tipo === "mensaje_fuera_de_horario" && ev.texto.includes("23:40"))).toBe(true);
  });
});
