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

  const disponibilidades = await prisma.disponibilidad.findMany({
    where: { id_empleado: parseInt(id) },
    orderBy: { dia_semana: "asc" },
  });

  return NextResponse.json(disponibilidades);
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
  const body = await req.json();
  const { disponibilidades } = body;

  const id_empleado = parseInt(id);

  const result = await prisma.$transaction(async (tx) => {
    await tx.disponibilidad.deleteMany({
      where: { id_empleado },
    });

    if (disponibilidades.length === 0) return [];

    return tx.disponibilidad.createMany({
      data: disponibilidades.map((d: {
        dia_semana: number;
        turno: string;
      }) => ({
        dia_semana: d.dia_semana,
        turno: d.turno,
        id_empleado,
      })),
    });
  });

  return NextResponse.json(result);
}