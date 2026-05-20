import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { generarHorario } from "@/lib/algoritmo/generador";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);

  if (!session || session.user.rol !== "ADMIN") {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const body = await req.json();
  const { semana, anio, id_empresa, config } = body;

  if (!semana || !anio || !id_empresa || !config) {
    return NextResponse.json(
      { error: "Faltan parámetros" },
      { status: 400 }
    );
  }

  try {
    const resultado = await generarHorario(semana, anio, id_empresa, config);
    return NextResponse.json(resultado, { status: 201 });
  } catch (error) {
    console.error("Error generando horario:", error);
    return NextResponse.json(
      { error: "Error al generar el horario" },
      { status: 500 }
    );
  }
}