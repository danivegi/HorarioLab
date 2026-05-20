import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getServerSession(authOptions);

  if (!session || session.user.rol !== "ADMIN") {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const horarios = await prisma.horario.findMany({
    orderBy: [{ anio: "desc" }, { semana: "desc" }],
  });

  return NextResponse.json(horarios);
}