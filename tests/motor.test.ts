import { describe, expect, it } from "vitest";
import * as motor from "@/fabrica/agenda/motor";
import { crearEstadoDemo, proximoJueves } from "@/fabrica/agenda/semilla";
import { sumarDias } from "@/fabrica/agenda/tiempo";
import { negocio as cfg } from "@/fabrica/negocio/config";
import type { Evento } from "@/fabrica/agenda/tipos";

const AHORA = { fecha: "2026-11-24", hora: "11:30" }; // martes
const T0 = Date.UTC(2026, 10, 24, 14, 30);
const nuevoEstado = () => crearEstadoDemo(cfg, AHORA, T0);

describe("agenda", () => {
  it("no ofrece horarios pasados ni ocupados", () => {
    const e = nuevoEstado();
    const libres = motor.slotsLibres(e, cfg, AHORA, { dias: 3, limite: 500 });
    expect(libres.length).toBeGreaterThan(0);
    for (const s of libres) {
      expect(motor.esFuturo(s, AHORA)).toBe(true);
      expect(motor.slotOcupado(e, s)).toBe(false);
    }
  });

  it("respeta el horario de atención (domingo cerrado, sábado hasta las 13)", () => {
    const e = nuevoEstado();
    const domingo = sumarDias(AHORA.fecha, 5); // 29/11 es domingo
    const sabado = sumarDias(AHORA.fecha, 4);
    expect(motor.slotsLibres(e, cfg, AHORA, { fechas: [domingo] })).toHaveLength(0);
    expect(motor.horasDelDia(cfg, sabado)).toEqual(["09:00", "10:00", "11:00", "12:00"]);
  });

  it("reservar genera una seña del 30% y no permite doble reserva", () => {
    const e = nuevoEstado();
    const [slot] = motor.slotsLibres(e, cfg, AHORA, { limite: 1 });
    const { turno, pago } = motor.reservar(e, cfg, AHORA, { pacienteId: "pac_3", slot, servicioId: "kine" });
    expect(turno.estado).toBe("pendiente_sena");
    expect(pago?.monto).toBe(8400);
    expect(() => motor.reservar(e, cfg, AHORA, { pacienteId: "pac_4", slot, servicioId: "kine" })).toThrow(/ocupado/);
    motor.aprobarPago(e, cfg, pago!.id);
    expect(turno.estado).toBe("confirmado");
    expect(turno.senaPagada).toBe(true);
  });

  it("al cancelar ofrece el hueco a la lista de espera y lo recupera", () => {
    const e = nuevoEstado();
    const turno = e.turnos.find((t) => t.id === "tur_laura")!;
    const antes = motor.metricas(e, cfg, AHORA);
    motor.cancelar(e, cfg, AHORA, turno.id);
    const ofrecido = e.espera.find((x) => x.estado === "ofrecido");
    expect(ofrecido?.oferta).toMatchObject({ fecha: turno.fecha, hora: "10:00" });
    // Mientras está ofrecido, nadie más puede reservarlo.
    expect(motor.slotOcupado(e, turno)).toBe(true);
    const nuevos = motor.resolverOfertasPendientes(e, cfg, T0 + 60_000 + Date.now());
    expect(nuevos).toHaveLength(1);
    expect(nuevos[0].origen).toBe("lista_espera");
    const despues = motor.metricas(e, cfg, AHORA);
    expect(despues.huecosRecuperados).toBe(antes.huecosRecuperados + 1);
    expect(despues.dineroRecuperado).toBeGreaterThan(antes.dineroRecuperado);
  });

  it("la semilla deja libre el jueves a la tarde para el guion", () => {
    const e = nuevoEstado();
    const jueves = proximoJueves(AHORA.fecha);
    const tarde = motor.slotsLibres(e, cfg, AHORA, { fechas: [jueves], franja: "tarde" });
    expect(tarde.map((s) => s.hora)).toContain("16:00");
  });
});

describe("dial de 24 horas", () => {
  it("reparte las citas atendidas por hora y separa las que llegan con la clínica cerrada", () => {
    const estado = crearEstadoDemo(cfg, { fecha: "2026-11-25", hora: "10:00" }, Date.parse("2026-11-25T13:00:00Z"));
    estado.eventos = [];
    // Miércoles 25/11 en Buenos Aires (UTC-3): 23:14 cerrada, 10:30 abierta.
    motor.registrarEvento(estado, "turno_reservado", "noche", { ts: Date.parse("2026-11-26T02:14:00Z") });
    motor.registrarEvento(estado, "turno_movido", "mañana", { ts: Date.parse("2026-11-25T13:30:00Z") });
    // No cuentan: un cobro y un evento hecho a mano por la clínica.
    motor.registrarEvento(estado, "sena_cobrada", "cobro", { ts: Date.parse("2026-11-25T13:40:00Z") });
    motor.registrarEvento(estado, "turno_reservado", "a mano", { ts: Date.parse("2026-11-25T14:00:00Z"), porIA: false });
    const dial = motor.atencionesPorHora(estado, cfg);
    expect(dial).toHaveLength(24);
    expect(dial[23]).toEqual({ hora: 23, abierta: 0, cerrada: 1 });
    expect(dial[10]).toEqual({ hora: 10, abierta: 1, cerrada: 0 });
    expect(dial.reduce((s, f) => s + f.abierta + f.cerrada, 0)).toBe(2);
  });

  it("el domingo la clínica está cerrada todo el día", () => {
    expect(motor.abiertaEn(cfg, "2026-11-29", 11 * 60)).toBe(false);
    expect(motor.abiertaEn(cfg, "2026-11-30", 11 * 60)).toBe(true);
    expect(motor.abiertaEn(cfg, "2026-11-30", 20 * 60)).toBe(false);
  });

  it("la demo trae citas atendidas con la clínica cerrada", () => {
    const dial = motor.atencionesPorHora(crearEstadoDemo(cfg, { fecha: "2026-11-25", hora: "10:00" }), cfg);
    expect(dial.reduce((s, f) => s + f.cerrada, 0)).toBeGreaterThan(3);
  });
});

describe("informe semanal para el dueño", () => {
  it("cuenta solo los eventos de los últimos 7 días y los que llegaron con la clínica cerrada", () => {
    const e = nuevoEstado();
    const inf = motor.informeSemanal(e, cfg, T0);
    const desde = sumarDias(AHORA.fecha, -6);
    const local = (ts: number) => new Date(ts - 3 * 3_600_000).toISOString().slice(0, 10); // Buenos Aires, UTC-3
    const semana = e.eventos.filter((x) => x.ts <= T0 && local(x.ts) >= desde);
    expect(inf.citasPorIA).toBe(semana.filter((x) => x.porIA && (x.tipo === "turno_reservado" || x.tipo === "turno_movido")).length);
    expect(inf.huecosRecuperados).toBe(semana.filter((x) => x.tipo === "hueco_recuperado").length);
    expect(inf.dineroAnticipos).toBe(semana.filter((x) => x.tipo === "sena_cobrada").reduce((s, x) => s + (x.monto ?? 0), 0));
    expect(inf.conClinicaCerrada).toBeLessThanOrEqual(semana.length);
    expect(inf.hasta).toBe(AHORA.fecha);
    expect(inf.desde).toBe(desde);
  });

  it("sin actividad sale todo a cero y sin día destacado: no estima nada", () => {
    const e = { ...nuevoEstado(), eventos: [] as Evento[] };
    const inf = motor.informeSemanal(e, cfg, T0);
    expect(inf).toMatchObject({ citasPorIA: 0, conClinicaCerrada: 0, huecosRecuperados: 0, dineroRecuperado: 0, anticiposCobrados: 0, diaMasActivo: null });
    expect(motor.textoInforme(inf, cfg)).not.toContain("día con más movimiento");
  });

  it("una cita a las 23:40 cuenta como atendida con la clínica cerrada", () => {
    const e = { ...nuevoEstado(), eventos: [] as Evento[] };
    const ts = Date.UTC(2026, 10, 24, 2, 40); // 23:40 del 23/11 en Buenos Aires
    e.eventos.push({ id: "x", ts, tipo: "turno_reservado", texto: "Reserva nocturna", porIA: true });
    const inf = motor.informeSemanal(e, cfg, T0);
    expect(inf.citasPorIA).toBe(1);
    expect(inf.conClinicaCerrada).toBe(1);
    expect(inf.diaMasActivo).toEqual({ fecha: "2026-11-23", citas: 1 });
  });
});
