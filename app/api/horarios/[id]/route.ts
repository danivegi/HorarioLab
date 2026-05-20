import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);

  if (!session || session.user.rol !== "ADMIN") {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { id } = await params;

  const horario = await prisma.horario.findUnique({
    where: { id_horario: parseInt(id) },
    include: {
      turnos: {
        orderBy: { fecha: "asc" },
        include: {
          asignaciones: {
            include: {
              empleado: {
                select: {
                  id_empleado: true,
                  nombre: true,
                  apellidos: true,
                  rol: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!horario) {
    return NextResponse.json({ error: "Horario no encontrado" }, { status: 404 });
  }

  return NextResponse.json(horario);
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

  const horario = await prisma.horario.update({
    where: { id_horario: parseInt(id) },
    data: { estado: "PUBLICADO" },
  });

  return NextResponse.json(horario);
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
    where: { turno: { id_horario: parseInt(id) } },
  });

  await prisma.turno.deleteMany({
    where: { id_horario: parseInt(id) },
  });

  await prisma.horario.delete({
    where: { id_horario: parseInt(id) },
  });

  return NextResponse.json({ ok: true });
}