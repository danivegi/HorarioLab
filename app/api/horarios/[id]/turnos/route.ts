import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.rol !== "ADMIN") {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { id } = await params;
  const { id_empleado, dia, hora_inicio, hora_fin } = await req.json();

  if (!id_empleado || dia === undefined || !hora_inicio || !hora_fin) {
    return NextResponse.json({ error: "Faltan parámetros" }, { status: 400 });
  }

  // Obtener el horario para saber la semana y año
  const horario = await prisma.horario.findUnique({
    where: { id_horario: parseInt(id) },
  });

  if (!horario) {
    return NextResponse.json({ error: "Horario no encontrado" }, { status: 404 });
  }

  // Calcular la fecha del día
  const fechaLunes = getLunes(horario.semana, horario.anio);
  const fecha = new Date(fechaLunes);
  fecha.setUTCDate(fechaLunes.getUTCDate() + dia);

  // Determinar tipo de turno según las horas
  const hora = parseInt(hora_inicio.split(":")[0]);
  let tipo = "NOCHE";
  if (hora >= 11 && hora < 13) tipo = "CAMION";
  else if (hora >= 12 && hora < 17) tipo = "MANANA";
  else if (hora >= 17 && hora < 19) tipo = "TARDE";

  const turno = await prisma.turno.create({
    data: {
      fecha,
      hora_inicio,
      hora_fin,
      tipo: tipo as "MANANA" | "TARDE" | "NOCHE" | "CAMION",
      es_cierre: false,
      id_horario: parseInt(id),
    },
  });

  await prisma.asignacionTurno.create({
    data: { id_turno: turno.id_turno, id_empleado },
  });

  return NextResponse.json(turno, { status: 201 });
}

function getLunes(semana: number, anio: number): Date {
  const fecha = new Date(Date.UTC(anio, 0, 4));
  const diaSemana = fecha.getUTCDay() || 7;
  fecha.setUTCDate(fecha.getUTCDate() - diaSemana + 1 + (semana - 1) * 7);
  return fecha;
}