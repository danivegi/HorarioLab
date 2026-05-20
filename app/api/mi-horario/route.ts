import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const semana = searchParams.get("semana");
  const anio = searchParams.get("anio");

  // Obtener el empleado vinculado al usuario
  const empleado = await prisma.empleado.findUnique({
    where: { id_usuario: parseInt(session.user.id) },
  });

  if (!empleado) {
    return NextResponse.json({ error: "Empleado no encontrado" }, { status: 404 });
  }

  // Obtener todos los horarios publicados para navegación
  const horariosPublicados = await prisma.horario.findMany({
    where: { id_empresa: empleado.id_empresa, estado: "PUBLICADO" },
    select: { id_horario: true, semana: true, anio: true },
    orderBy: [{ anio: "desc" }, { semana: "desc" }],
  });

  if (horariosPublicados.length === 0) {
    return NextResponse.json({ horario: null, horariosPublicados: [], empleado });
  }

  // Si no se especifica semana, usar la más reciente
  let horarioSeleccionado = horariosPublicados[0];
  if (semana && anio) {
    const encontrado = horariosPublicados.find(
      h => h.semana === parseInt(semana) && h.anio === parseInt(anio)
    );
    if (encontrado) horarioSeleccionado = encontrado;
  }

  // Obtener el horario completo con todos los turnos
  const horario = await prisma.horario.findUnique({
    where: { id_horario: horarioSeleccionado.id_horario },
    include: {
      turnos: {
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
        orderBy: { fecha: "asc" },
      },
    },
  });

  return NextResponse.json({ horario, horariosPublicados, empleado });
}