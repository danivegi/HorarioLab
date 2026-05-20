import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function calcularTipo(hora_inicio: string): "MANANA" | "TARDE" | "NOCHE" | "CAMION" {
  const hora = parseInt(hora_inicio.split(":")[0]);
  if (hora >= 11 && hora < 12) return "CAMION";
  if (hora >= 12 && hora < 17) return "MANANA";
  if (hora >= 17 && hora < 19) return "TARDE";
  return "NOCHE";
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.rol !== "ADMIN") {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { id } = await params;
  const { hora_inicio, hora_fin, es_cierre } = await req.json();

  if (!hora_inicio || !hora_fin) {
    return NextResponse.json({ error: "Faltan parámetros" }, { status: 400 });
  }

  const turno = await prisma.turno.update({
    where: { id_turno: parseInt(id) },
    data: {
      hora_inicio,
      hora_fin,
      tipo: calcularTipo(hora_inicio),
      es_cierre: es_cierre ?? false,
    },
  });

  return NextResponse.json(turno);
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.rol !== "ADMIN") {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { id } = await params;

  await prisma.asignacionTurno.deleteMany({
    where: { id_turno: parseInt(id) },
  });

  await prisma.turno.delete({
    where: { id_turno: parseInt(id) },
  });

  return NextResponse.json({ ok: true });
}