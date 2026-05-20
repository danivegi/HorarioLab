import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.rol !== "ADMIN") {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { id } = await params;
  const { id_empleado_nuevo, nueva_fecha } = await req.json();

  if (!id_empleado_nuevo || !nueva_fecha) {
    return NextResponse.json({ error: "Faltan parámetros" }, { status: 400 });
  }

  try {
    // Eliminar asignación actual
    await prisma.asignacionTurno.deleteMany({
      where: { id_turno: parseInt(id) },
    });

    // Actualizar fecha del turno
    await prisma.turno.update({
      where: { id_turno: parseInt(id) },
      data: { fecha: new Date(nueva_fecha) },
    });

    // Crear nueva asignación
    await prisma.asignacionTurno.create({
      data: {
        id_turno: parseInt(id),
        id_empleado: id_empleado_nuevo,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Error al reasignar turno" }, { status: 500 });
  }
}