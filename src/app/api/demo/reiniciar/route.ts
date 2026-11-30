import { reiniciarDemo } from "@/fabrica/agenda/almacen";
import { esHoraValida } from "@/fabrica/agenda/reloj";
import { ipDe, limitar, modoDemo } from "@/fabrica/seguridad";

export async function POST(req: Request) {
  if (!modoDemo()) return new Response(null, { status: 404 });
  if (!limitar(`reinicio:${ipDe(req)}`, 5, 60_000)) return Response.json({ error: "Demasiadas peticiones" }, { status: 429 });
  // Cuerpo opcional: { horaSimulada: "HH:mm" } para el modo presentación.
  const cuerpo = (await req.json().catch(() => null)) as { horaSimulada?: unknown } | null;
  const hora = cuerpo?.horaSimulada;
  if (hora !== undefined && !esHoraValida(hora)) return Response.json({ error: "Hora no válida" }, { status: 400 });
  reiniciarDemo(hora);
  return Response.json({ ok: true });
}
