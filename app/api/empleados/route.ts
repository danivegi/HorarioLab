import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET /api/empleados — Listar todos los empleados de la empresa
export async function GET() {
  const session = await getServerSession(authOptions);

  if (!session || session.user.rol !== "ADMIN") {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const empleados = await prisma.empleado.findMany({
    where: { activo: true },
    include: {
      usuario: {
        select: { email: true, rol: true },
      },
    },
    orderBy: { nombre: "asc" },
  });

  return NextResponse.json(empleados);
}

// POST /api/empleados — Crear nuevo empleado
export async function POST(req: Request) {
  const session = await getServerSession(authOptions);

  if (!session || session.user.rol !== "ADMIN") {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const body = await req.json();
  const {
    nombre,
    apellidos,
    telefono,
    rol,
    tipo_contrato,
    horas_min_semana,
    horas_max_semana,
    email,
    password,
    id_empresa,
  } = body;

  // Verificar que el email no existe ya
  const usuarioExistente = await prisma.usuario.findUnique({
    where: { email },
  });

  if (usuarioExistente) {
    return NextResponse.json(
      { error: "Ya existe un usuario con ese email" },
      { status: 400 }
    );
  }

  const bcrypt = await import("bcryptjs");
  const passwordHash = await bcrypt.hash(password, 10);

  // Crear usuario y empleado en una transacción
  const empleado = await prisma.$transaction(async (tx) => {
    const usuario = await tx.usuario.create({
      data: {
        email,
        password: passwordHash,
        rol: "EMPLEADO",
      },
    });

    return tx.empleado.create({
      data: {
        nombre,
        apellidos,
        telefono: telefono || null,
        rol,
        tipo_contrato,
        horas_min_semana,
        horas_max_semana,
        id_empresa,
        id_usuario: usuario.id_usuario,
      },
      include: {
        usuario: {
          select: { email: true, rol: true },
        },
      },
    });
  });

  return NextResponse.json(empleado, { status: 201 });
}