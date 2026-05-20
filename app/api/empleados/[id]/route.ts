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

  const empleado = await prisma.empleado.findUnique({
    where: { id_empleado: parseInt(id) },
    include: {
      usuario: {
        select: { email: true, rol: true },
      },
      disponibilidades: true,
    },
  });

  if (!empleado) {
    return NextResponse.json({ error: "Empleado no encontrado" }, { status: 404 });
  }

  return NextResponse.json(empleado);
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
  const {
    nombre,
    apellidos,
    telefono,
    rol,
    tipo_contrato,
    horas_min_semana,
    horas_max_semana,
    activo,
  } = body;

  const empleado = await prisma.empleado.update({
    where: { id_empleado: parseInt(id) },
    data: {
      nombre,
      apellidos,
      telefono: telefono || null,
      rol,
      tipo_contrato,
      horas_min_semana,
      horas_max_semana,
      activo,
    },
    include: {
      usuario: {
        select: { email: true, rol: true },
      },
    },
  });

  return NextResponse.json(empleado);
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

  const empleado = await prisma.empleado.update({
    where: { id_empleado: parseInt(id) },
    data: { activo: false },
  });

  return NextResponse.json(empleado);
}