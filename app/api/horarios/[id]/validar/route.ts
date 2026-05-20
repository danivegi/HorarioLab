import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function horasDiferencia(inicio: string, fin: string): number {
  const [hi, mi] = inicio.split(":").map(Number);
  let hf = parseInt(fin.split(":")[0]);
  const mf = parseInt(fin.split(":")[1]);
  if (hf < hi) hf += 24;
  return (hf * 60 + mf - (hi * 60 + mi)) / 60;
}

const NOMBRE_DIA = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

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
        include: {
          asignaciones: {
            include: {
              empleado: true,
            },
          },
        },
      },
    },
  });

  if (!horario) {
    return NextResponse.json({ error: "Horario no encontrado" }, { status: 404 });
  }

  const advertencias: string[] = [];

  // Agrupar por empleado
  const horasPorEmpleado: Record<number, number> = {};
  const cierresPorEmpleado: Record<number, number> = {};
  const diasPorEmpleado: Record<number, Set<number>> = {};
  const nombreEmpleado: Record<number, string> = {};
  const maxHorasEmpleado: Record<number, number> = {};

  for (const turno of horario.turnos) {
    const dia = (new Date(turno.fecha).getUTCDay() + 6) % 7;
    const horas = horasDiferencia(turno.hora_inicio, turno.hora_fin);

    for (const asig of turno.asignaciones) {
      const emp = asig.empleado;
      if (!horasPorEmpleado[emp.id_empleado]) {
        horasPorEmpleado[emp.id_empleado] = 0;
        cierresPorEmpleado[emp.id_empleado] = 0;
        diasPorEmpleado[emp.id_empleado] = new Set();
        nombreEmpleado[emp.id_empleado] = `${emp.nombre} ${emp.apellidos}`;
        maxHorasEmpleado[emp.id_empleado] = emp.horas_max_semana;
      }

      horasPorEmpleado[emp.id_empleado] += horas;
      if (turno.es_cierre) cierresPorEmpleado[emp.id_empleado] += 1;
      diasPorEmpleado[emp.id_empleado].add(dia);
    }
  }

  // Validar horas máximas
  for (const [idStr, horas] of Object.entries(horasPorEmpleado)) {
    const id_empleado = parseInt(idStr);
    if (horas > maxHorasEmpleado[id_empleado]) {
      advertencias.push(
        `${nombreEmpleado[id_empleado]} supera las horas máximas (${horas.toFixed(1)}h de ${maxHorasEmpleado[id_empleado]}h)`
      );
    }
  }

  // Validar más de 1 cierre por semana
  for (const [idStr, cierres] of Object.entries(cierresPorEmpleado)) {
    const id_empleado = parseInt(idStr);
    if (cierres > 1) {
      advertencias.push(
        `${nombreEmpleado[id_empleado]} tiene ${cierres} cierres esta semana (máximo 1)`
      );
    }
  }

  // Validar días libres mínimos
  const empleados = await prisma.empleado.findMany({
    where: { id_empresa: horario.id_empresa, activo: true },
    select: { id_empleado: true, nombre: true, apellidos: true, tipo_contrato: true },
  });

  const DIAS_LIBRES_MIN: Record<string, number> = {
    CONTRATO_50H: 2,
    CONTRATO_35H: 3,
  };

  for (const emp of empleados) {
    const diasTrabajados = diasPorEmpleado[emp.id_empleado]?.size ?? 0;
    const diasLibres = 7 - diasTrabajados;
    const minLibres = DIAS_LIBRES_MIN[emp.tipo_contrato] ?? 2;
    if (diasTrabajados > 0 && diasLibres < minLibres) {
      advertencias.push(
        `${emp.nombre} ${emp.apellidos} tiene solo ${diasLibres} días libres (mínimo ${minLibres})`
      );
    }
  }

  // Validar que cada día de noche tiene al menos 1 cierre de repartidor y 1 de auxiliar
  const cierresPorDiaYRol: Record<number, Record<string, number>> = {};
  for (const turno of horario.turnos) {
    if (!turno.es_cierre) continue;
    const dia = (new Date(turno.fecha).getUTCDay() + 6) % 7;
    if (!cierresPorDiaYRol[dia]) cierresPorDiaYRol[dia] = {};
    for (const asig of turno.asignaciones) {
      const rol = asig.empleado.rol;
      cierresPorDiaYRol[dia][rol] = (cierresPorDiaYRol[dia][rol] ?? 0) + 1;
    }
  }

  for (const [diaStr, roles] of Object.entries(cierresPorDiaYRol)) {
    const dia = parseInt(diaStr);
    if (!roles["REPARTIDOR"]) {
      advertencias.push(`${NOMBRE_DIA[dia]}: falta repartidor de cierre`);
    }
    if (!roles["AUXILIAR_COCINA"]) {
      advertencias.push(`${NOMBRE_DIA[dia]}: falta auxiliar de cierre`);
    }
  }

  // Validar finde libre
  const diasFinePorEmpleado: Record<number, Set<number>> = {};
  for (const turno of horario.turnos) {
    const dia = (new Date(turno.fecha).getUTCDay() + 6) % 7;
    if (![4, 5, 6].includes(dia)) continue;
    for (const asig of turno.asignaciones) {
      const id = asig.empleado.id_empleado;
      if (!diasFinePorEmpleado[id]) diasFinePorEmpleado[id] = new Set();
      diasFinePorEmpleado[id].add(dia);
    }
  }

  return NextResponse.json({ advertencias });
}