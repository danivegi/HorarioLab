import { prisma } from "@/lib/prisma";
import { TipoTurno, RolEmpleado } from "@prisma/client";

// ─────────────────────────────────────────
// TIPOS
// ─────────────────────────────────────────

interface ConfigDia {
  min_repartidores: number;
  min_auxiliares: number;
}

export interface ConfigSemana {
  hayTarde: boolean;
  hayBisagra: boolean;
  diasCamion: number[];
  vacaciones?: { id_empleado: number; desde: number; hasta: number }[];
  bajas?: { id_empleado: number; desde: number; hasta: number }[];
  porDia: Record<number, Record<string, ConfigDia>>;
}

interface Advertencia {
  dia: number;
  turno: TipoTurno;
  mensaje: string;
}

interface EmpleadoConDisponibilidad {
  id_empleado: number;
  nombre: string;
  apellidos: string;
  rol: RolEmpleado;
  tipo_contrato: string;
  horas_max_semana: number;
  disponibilidades: { dia_semana: number; turno: string }[];
}

interface SlotTurno {
  hora_inicio: string;
  hora_fin: string;
  es_cierre: boolean;
}

const NOMBRE_DIA = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

// ─────────────────────────────────────────
// UTILIDADES DE TIEMPO
// ─────────────────────────────────────────

function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function minutesToTime(minutes: number): string {
  const totalMinutes = ((minutes % 1440) + 1440) % 1440;
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function horasDiferencia(inicio: string, fin: string): number {
  const inicioMin = timeToMinutes(inicio);
  let finMin = timeToMinutes(fin);
  if (finMin <= inicioMin) finMin += 1440;
  return (finMin - inicioMin) / 60;
}

// ─────────────────────────────────────────
// GENERADOR DE SLOTS
// ─────────────────────────────────────────

function generarSlotsMañana(
  cantidad: number,
  rol: RolEmpleado,
  esFinde: boolean
): SlotTurno[] {
  if (!esFinde) {
    if (rol === "REPARTIDOR") {
      return [{ hora_inicio: "13:30", hora_fin: "16:00", es_cierre: false }];
    } else {
      return [{ hora_inicio: "12:30", hora_fin: "15:30", es_cierre: false }];
    }
  }

  const slots: SlotTurno[] = [];
  const horaBase = rol === "REPARTIDOR" ? timeToMinutes("13:00") : timeToMinutes("12:30");
  const duracionBase = 150;

  for (let i = 0; i < cantidad; i++) {
    const inicio = horaBase + i * 30;
    const fin = inicio + duracionBase;
    slots.push({
      hora_inicio: minutesToTime(inicio),
      hora_fin: minutesToTime(fin),
      es_cierre: false,
    });
  }
  return slots;
}

function generarSlotsNoche(
  cantidad: number,
  rol: RolEmpleado,
  esFinde: boolean,
  hayBisagra: boolean
): SlotTurno[] {
  if (cantidad === 0) return [];

  const slots: SlotTurno[] = [];
  const horaApertura = rol === "REPARTIDOR"
    ? (hayBisagra ? timeToMinutes("20:00") : timeToMinutes("19:30"))
    : timeToMinutes("20:30");

  const horaCierre = esFinde ? "00:30" : "00:00";
  const horaPenultimo = esFinde ? "00:00" : "23:30";

  if (cantidad === 1) {
    slots.push({
      hora_inicio: minutesToTime(horaApertura),
      hora_fin: horaCierre,
      es_cierre: true,
    });
    return slots;
  }

  if (cantidad === 2) {
    slots.push({
      hora_inicio: minutesToTime(horaApertura),
      hora_fin: horaPenultimo,
      es_cierre: false,
    });
    slots.push({
      hora_inicio: minutesToTime(horaApertura + 30),
      hora_fin: horaCierre,
      es_cierre: true,
    });
    return slots;
  }

  for (let i = 0; i < cantidad; i++) {
    const inicio = horaApertura + i * 30;
    const esPenultimo = i === cantidad - 2;
    const esUltimo = i === cantidad - 1;

    if (esUltimo) {
      slots.push({
        hora_inicio: minutesToTime(inicio),
        hora_fin: horaCierre,
        es_cierre: true,
      });
    } else if (esPenultimo) {
      slots.push({
        hora_inicio: minutesToTime(inicio),
        hora_fin: horaPenultimo,
        es_cierre: false,
      });
    } else {
      slots.push({
        hora_inicio: minutesToTime(inicio),
        hora_fin: minutesToTime(inicio + 150),
        es_cierre: false,
      });
    }
  }

  return slots;
}

// ─────────────────────────────────────────
// GENERADOR PRINCIPAL
// ─────────────────────────────────────────

export async function generarHorario(
  semana: number,
  anio: number,
  id_empresa: number,
  config: ConfigSemana
): Promise<{ id_horario: number; advertencias: Advertencia[] }> {

  const advertencias: Advertencia[] = [];

  const empleados = await prisma.empleado.findMany({
    where: { id_empresa, activo: true, rol: { in: ["REPARTIDOR", "AUXILIAR_COCINA"] } },
    include: { disponibilidades: true },
  }) as unknown as EmpleadoConDisponibilidad[];

  // ── CARGAR EMPLEADOS QUE TRABAJARON V+S+D LA SEMANA ANTERIOR ──
  const semanaAnterior = semana === 1 ? 52 : semana - 1;
  const anioAnterior = semana === 1 ? anio - 1 : anio;

  const horarioAnterior = await prisma.horario.findUnique({
    where: { semana_anio_id_empresa: { semana: semanaAnterior, anio: anioAnterior, id_empresa } },
    include: {
      turnos: {
        include: { asignaciones: { select: { id_empleado: true } } },
      },
    },
  });

  const trabajaronFindeCompleto = new Set<number>();
  if (horarioAnterior) {
    const findeAnterior: Record<number, Set<number>> = {};
    for (const turno of horarioAnterior.turnos) {
      const dia = (new Date(turno.fecha).getUTCDay() + 6) % 7;
      if (![4, 5, 6].includes(dia)) continue;
      for (const asig of turno.asignaciones) {
        if (!findeAnterior[asig.id_empleado]) findeAnterior[asig.id_empleado] = new Set();
        findeAnterior[asig.id_empleado].add(dia);
      }
    }
    for (const [idStr, dias] of Object.entries(findeAnterior)) {
      if (dias.size >= 3) trabajaronFindeCompleto.add(parseInt(idStr));
    }
  }

  const horasAsignadas: Record<number, number> = {};
  const cierresAsignados: Record<number, number> = {};
  const diasTrabajados: Record<number, Set<number>> = {};
  const doblesTurnos: Record<number, number> = {};

  for (const emp of empleados) {
    horasAsignadas[emp.id_empleado] = 0;
    cierresAsignados[emp.id_empleado] = 0;
    diasTrabajados[emp.id_empleado] = new Set();
    doblesTurnos[emp.id_empleado] = 0;
  }

  // ── VACACIONES ──
  const diasVacaciones: Record<number, Set<number>> = {};
  for (const vac of config.vacaciones ?? []) {
    if (!vac.id_empleado) continue;
    diasVacaciones[vac.id_empleado] = new Set();
    for (let d = vac.desde; d <= vac.hasta; d++) {
      diasVacaciones[vac.id_empleado].add(d);
    }
  }

  // ── BAJAS ──
  const diasBaja: Record<number, Set<number>> = {};
  for (const baja of config.bajas ?? []) {
    if (!baja.id_empleado) continue;
    diasBaja[baja.id_empleado] = new Set();
    for (let d = baja.desde; d <= baja.hasta; d++) {
      diasBaja[baja.id_empleado].add(d);
    }
  }

  const horario = await prisma.horario.create({
    data: { semana, anio, id_empresa, estado: "BORRADOR" },
  });

  const fechaLunes = getLunes(semana, anio);

  for (let dia = 0; dia < 7; dia++) {
    const asignadosEnDia = new Set<number>();
    const asignadosEnTarde = new Set<number>();
    const fecha = new Date(fechaLunes);
    fecha.setUTCDate(fechaLunes.getUTCDate() + dia);

    const esFindeMañana = dia === 5 || dia === 6;
    const esNocheFinde = dia === 4 || dia === 5;

    // ── CAMIÓN ──
    if (config.diasCamion.includes(dia)) {
      await asignarSlots({
        asignadosEnDia,
        asignadosEnTarde,
        empleados,
        rol: "REPARTIDOR",
        dia,
        tipoTurno: "CAMION",
        slots: [
          { hora_inicio: "11:00", hora_fin: "13:00", es_cierre: false },
          { hora_inicio: "11:00", hora_fin: "13:00", es_cierre: false },
        ],
        fecha,
        id_horario: horario.id_horario,
        horasAsignadas,
        cierresAsignados,
        diasTrabajados,
        doblesTurnos,
        advertencias,
        trabajaronFindeCompleto,
        diasVacaciones,
        diasBaja,
      });
    }

    // ── MAÑANA ──
    const configManana = config.porDia[dia]?.MANANA;
    if (configManana) {
      if (configManana.min_repartidores > 0) {
        await asignarSlots({
          asignadosEnDia,
          asignadosEnTarde,
          empleados,
          rol: "REPARTIDOR",
          dia,
          tipoTurno: "MANANA",
          slots: generarSlotsMañana(configManana.min_repartidores, "REPARTIDOR", esFindeMañana),
          fecha,
          id_horario: horario.id_horario,
          horasAsignadas,
          cierresAsignados,
          diasTrabajados,
          doblesTurnos,
          advertencias,
          trabajaronFindeCompleto,
          diasVacaciones,
          diasBaja,
        });
      }

      if (configManana.min_auxiliares > 0) {
        await asignarSlots({
          asignadosEnDia,
          asignadosEnTarde,
          empleados,
          rol: "AUXILIAR_COCINA",
          dia,
          tipoTurno: "MANANA",
          slots: generarSlotsMañana(configManana.min_auxiliares, "AUXILIAR_COCINA", esFindeMañana),
          fecha,
          id_horario: horario.id_horario,
          horasAsignadas,
          cierresAsignados,
          diasTrabajados,
          doblesTurnos,
          advertencias,
          trabajaronFindeCompleto,
          diasVacaciones,
          diasBaja,
        });
      }
    }

    // ── TARDE (BISAGRA) ──
    if (config.hayTarde) {
      await asignarSlots({
        asignadosEnDia,
        asignadosEnTarde,
        empleados,
        rol: "REPARTIDOR",
        dia,
        tipoTurno: "TARDE",
        slots: [{ hora_inicio: "17:00", hora_fin: "20:00", es_cierre: false }],
        fecha,
        id_horario: horario.id_horario,
        horasAsignadas,
        cierresAsignados,
        diasTrabajados,
        doblesTurnos,
        advertencias,
        trabajaronFindeCompleto,
        diasVacaciones,
        diasBaja,
      });
    }

    // ── NOCHE ──
    const configNoche = config.porDia[dia]?.NOCHE;

    if (configNoche) {
      if (configNoche.min_repartidores > 0) {
        await asignarSlots({
          asignadosEnDia,
          asignadosEnTarde,
          empleados,
          rol: "REPARTIDOR",
          dia,
          tipoTurno: "NOCHE",
          slots: generarSlotsNoche(
            configNoche.min_repartidores,
            "REPARTIDOR",
            esNocheFinde,
            config.hayBisagra
          ),
          fecha,
          id_horario: horario.id_horario,
          horasAsignadas,
          cierresAsignados,
          diasTrabajados,
          doblesTurnos,
          advertencias,
          trabajaronFindeCompleto,
          diasVacaciones,
          diasBaja,
        });
      }

      if (configNoche.min_auxiliares > 0) {
        await asignarSlots({
          asignadosEnDia,
          asignadosEnTarde,
          empleados,
          rol: "AUXILIAR_COCINA",
          dia,
          tipoTurno: "NOCHE",
          slots: generarSlotsNoche(
            configNoche.min_auxiliares,
            "AUXILIAR_COCINA",
            esNocheFinde,
            config.hayBisagra
          ),
          fecha,
          id_horario: horario.id_horario,
          horasAsignadas,
          cierresAsignados,
          diasTrabajados,
          doblesTurnos,
          advertencias,
          trabajaronFindeCompleto,
          diasVacaciones,
          diasBaja,
        });
      }
    }
  }

  // ── VALIDAR DÍAS LIBRES ──
  const DIAS_LIBRES_MIN: Record<string, number> = {
    CONTRATO_50H: 2,
    CONTRATO_35H: 3,
  };

  for (const emp of empleados) {
    const diasLibres = 7 - diasTrabajados[emp.id_empleado].size;
    const minLibres = DIAS_LIBRES_MIN[emp.tipo_contrato] ?? 2;
    if (diasLibres < minLibres) {
      advertencias.push({
        dia: -1,
        turno: "MANANA",
        mensaje: `${emp.nombre} ${emp.apellidos} tiene solo ${diasLibres} días libres (mínimo ${minLibres})`,
      });
    }
  }

  // ── CREAR TURNOS DE VACACIONES ──
for (const vac of config.vacaciones ?? []) {
  if (!vac.id_empleado) continue;
  for (let d = vac.desde; d <= vac.hasta; d++) {
    const fecha = new Date(fechaLunes);
    fecha.setUTCDate(fechaLunes.getUTCDate() + d);

    const turno = await prisma.turno.create({
      data: {
        fecha,
        hora_inicio: "00:00",
        hora_fin: "00:00",
        tipo: "VACACIONES" as TipoTurno,
        es_cierre: false,
        id_horario: horario.id_horario,
      },
    });

    await prisma.asignacionTurno.create({
      data: { id_turno: turno.id_turno, id_empleado: vac.id_empleado },
    });
  }
}

  // ── CREAR TURNOS DE BAJA ──
for (const baja of config.bajas ?? []) {
  if (!baja.id_empleado) continue;
  for (let d = baja.desde; d <= baja.hasta; d++) {
    const fecha = new Date(fechaLunes);
    fecha.setUTCDate(fechaLunes.getUTCDate() + d);

    const turno = await prisma.turno.create({
      data: {
        fecha,
        hora_inicio: "00:00",
        hora_fin: "00:00",
        tipo: "BAJA" as TipoTurno,
        es_cierre: false,
        id_horario: horario.id_horario,
      },
    });

    await prisma.asignacionTurno.create({
      data: { id_turno: turno.id_turno, id_empleado: baja.id_empleado },
    });
  }
}

  return { id_horario: horario.id_horario, advertencias };
}

// ─────────────────────────────────────────
// ASIGNACIÓN DE SLOTS
// ─────────────────────────────────────────

async function asignarSlots({
  asignadosEnDia,
  asignadosEnTarde,
  empleados,
  rol,
  dia,
  tipoTurno,
  slots,
  fecha,
  id_horario,
  horasAsignadas,
  cierresAsignados,
  diasTrabajados,
  doblesTurnos,
  advertencias,
  trabajaronFindeCompleto,
  diasVacaciones,
  diasBaja,
}: {
  asignadosEnDia: Set<number>;
  asignadosEnTarde: Set<number>;
  empleados: EmpleadoConDisponibilidad[];
  rol: RolEmpleado;
  dia: number;
  tipoTurno: TipoTurno;
  slots: SlotTurno[];
  fecha: Date;
  id_horario: number;
  horasAsignadas: Record<number, number>;
  cierresAsignados: Record<number, number>;
  diasTrabajados: Record<number, Set<number>>;
  doblesTurnos: Record<number, number>;
  advertencias: Advertencia[];
  trabajaronFindeCompleto: Set<number>;
  diasVacaciones: Record<number, Set<number>>;
  diasBaja: Record<number, Set<number>>;
}) {
  const turnoDisp = tipoTurno === "CAMION" ? "MANANA" : tipoTurno;
  const asignadosEnEsteTurno = new Set<number>();

  for (const slot of slots) {
    const duracion = horasDiferencia(slot.hora_inicio, slot.hora_fin);

    const candidatos = empleados
      .filter((emp) => {
        if (emp.rol !== rol) return false;

        const disponible = emp.disponibilidades.some(
          (d) => d.dia_semana === dia && d.turno === turnoDisp
        );
        if (!disponible) return false;

        if (horasAsignadas[emp.id_empleado] + duracion > emp.horas_max_semana) return false;
        if (slot.es_cierre && cierresAsignados[emp.id_empleado] >= 1) return false;

        // No repetir dentro del mismo bloque de turno
        if (asignadosEnEsteTurno.has(emp.id_empleado)) return false;

        // Si tiene turno de tarde hoy, no puede hacer mañana ni noche
        if (tipoTurno !== "TARDE" && asignadosEnTarde.has(emp.id_empleado)) return false;

        // Si es turno de tarde, no puede tenerlo alguien que ya tiene mañana o noche
        if (tipoTurno === "TARDE" && asignadosEnDia.has(emp.id_empleado)) return false;

        // Si ya trabajó hoy en otro turno, verificar límite de dobles
        if (asignadosEnDia.has(emp.id_empleado)) {
          if (doblesTurnos[emp.id_empleado] >= 2) return false;
        }

        // Si trabajó V+S+D la semana pasada, asegurar que tiene al menos 1 finde libre esta semana
        if (trabajaronFindeCompleto.has(emp.id_empleado) && [4, 5, 6].includes(dia)) {
          const diasFindeTrabajados = [4, 5, 6].filter(d => diasTrabajados[emp.id_empleado].has(d));
          if (diasFindeTrabajados.length >= 2) {
            const otrosFindesLibres = [4, 5, 6].filter(d => d !== dia && !diasTrabajados[emp.id_empleado].has(d));
            if (otrosFindesLibres.length === 0) return false;
          }
        }

        // No permitir doble turno en sábado (5) ni domingo (6)
        if ([5, 6].includes(dia) && asignadosEnDia.has(emp.id_empleado)) return false;

        // Excluir empleados de vacaciones ese día
        if (diasVacaciones[emp.id_empleado]?.has(dia)) return false;
        // Excluir empleados de baja ese día
        if (diasBaja[emp.id_empleado]?.has(dia)) return false;

        return true;
      })
      .sort((a, b) => {
        const horasA = horasAsignadas[a.id_empleado];
        const horasB = horasAsignadas[b.id_empleado];
        const diff = horasA - horasB;
        if (Math.abs(diff) < 3) return Math.random() - 0.5;
        return diff;
      });

    let candidatoFinal = candidatos[0];

    // Intento 1: relajar restricción de finde (solo para no-cierres)
    if (!candidatoFinal && !slot.es_cierre) {
      const candidatosSinRestriccionFinde = empleados
        .filter((emp) => {
          if (emp.rol !== rol) return false;
          const disponible = emp.disponibilidades.some(
            (d) => d.dia_semana === dia && d.turno === turnoDisp
          );
          if (!disponible) return false;
          if (horasAsignadas[emp.id_empleado] + duracion > emp.horas_max_semana) return false;
          if (asignadosEnEsteTurno.has(emp.id_empleado)) return false;
          if (tipoTurno !== "TARDE" && asignadosEnTarde.has(emp.id_empleado)) return false;
          if (tipoTurno === "TARDE" && asignadosEnDia.has(emp.id_empleado)) return false;
          if (asignadosEnDia.has(emp.id_empleado)) {
            if (doblesTurnos[emp.id_empleado] >= 2) return false;
          }
          // No permitir doble turno en sábado ni domingo
          if ([5, 6].includes(dia) && asignadosEnDia.has(emp.id_empleado)) return false;
          // Excluir empleados de vacaciones ese día
          if (diasVacaciones[emp.id_empleado]?.has(dia)) return false;
          // Excluir empleados de baja ese día
          if (diasBaja[emp.id_empleado]?.has(dia)) return false;
          return true;
        })
        .sort((a, b) => {
          const diff = horasAsignadas[a.id_empleado] - horasAsignadas[b.id_empleado];
          if (Math.abs(diff) < 3) return Math.random() - 0.5;
          return diff;
        });

      candidatoFinal = candidatosSinRestriccionFinde[0];

      if (candidatoFinal) {
        advertencias.push({
          dia,
          turno: tipoTurno,
          mensaje: `${candidatoFinal.nombre} ${candidatoFinal.apellidos} asignado sin finde libre por falta de candidatos (${NOMBRE_DIA[dia] ?? "General"})`,
        });
      }
    }

    // Intento 2: relajar también doble turno en finde (solo para no-cierres)
    if (!candidatoFinal && !slot.es_cierre) {
      const candidatosSinRestriccionDoble = empleados
        .filter((emp) => {
          if (emp.rol !== rol) return false;
          const disponible = emp.disponibilidades.some(
            (d) => d.dia_semana === dia && d.turno === turnoDisp
          );
          if (!disponible) return false;
          if (horasAsignadas[emp.id_empleado] + duracion > emp.horas_max_semana) return false;
          if (asignadosEnEsteTurno.has(emp.id_empleado)) return false;
          if (tipoTurno !== "TARDE" && asignadosEnTarde.has(emp.id_empleado)) return false;
          if (tipoTurno === "TARDE" && asignadosEnDia.has(emp.id_empleado)) return false;
          if (asignadosEnDia.has(emp.id_empleado)) {
            if (doblesTurnos[emp.id_empleado] >= 2) return false;
          }
          // Excluir empleados de vacaciones ese día
          if (diasVacaciones[emp.id_empleado]?.has(dia)) return false;
          // Excluir empleados de baja ese día
          if (diasBaja[emp.id_empleado]?.has(dia)) return false;
          return true;
        })
        .sort((a, b) => {
          const diff = horasAsignadas[a.id_empleado] - horasAsignadas[b.id_empleado];
          if (Math.abs(diff) < 3) return Math.random() - 0.5;
          return diff;
        });

      candidatoFinal = candidatosSinRestriccionDoble[0];

      if (candidatoFinal) {
        advertencias.push({
          dia,
          turno: tipoTurno,
          mensaje: `${candidatoFinal.nombre} ${candidatoFinal.apellidos} con doble turno en finde por falta de candidatos (${NOMBRE_DIA[dia] ?? "General"})`,
        });
      }
    }

    // Intento 3: para cierres - relajar horas máximas pero respetar límite de cierres
    if (!candidatoFinal && slot.es_cierre) {
      const candidatosForzados = empleados
        .filter((emp) => {
          if (emp.rol !== rol) return false;
          const disponible = emp.disponibilidades.some(
            (d) => d.dia_semana === dia && d.turno === turnoDisp
          );
          if (!disponible) return false;
          if (asignadosEnEsteTurno.has(emp.id_empleado)) return false;
          if (asignadosEnTarde.has(emp.id_empleado)) return false;
          if (cierresAsignados[emp.id_empleado] >= 1) return false;
          // Excluir empleados de vacaciones ese día
          if (diasVacaciones[emp.id_empleado]?.has(dia)) return false;
          // Excluir empleados de baja ese día
          if (diasBaja[emp.id_empleado]?.has(dia)) return false;
          return true;
        })
        .sort((a, b) => {
          const diff = horasAsignadas[a.id_empleado] - horasAsignadas[b.id_empleado];
          if (Math.abs(diff) < 3) return Math.random() - 0.5;
          return diff;
        });

      candidatoFinal = candidatosForzados[0];

      if (candidatoFinal) {
        advertencias.push({
          dia,
          turno: tipoTurno,
          mensaje: `${candidatoFinal.nombre} ${candidatoFinal.apellidos} asignado al cierre superando horas máximas (${NOMBRE_DIA[dia] ?? "General"})`,
        });
      }
    }

    // Intento 4: para cierres - ignorar límite de cierres también
    if (!candidatoFinal && slot.es_cierre) {
      const candidatosForzados2 = empleados
        .filter((emp) => {
          if (emp.rol !== rol) return false;
          const disponible = emp.disponibilidades.some(
            (d) => d.dia_semana === dia && d.turno === turnoDisp
          );
          if (!disponible) return false;
          if (asignadosEnEsteTurno.has(emp.id_empleado)) return false;
          if (asignadosEnTarde.has(emp.id_empleado)) return false;
          // Excluir empleados de vacaciones ese día
          if (diasVacaciones[emp.id_empleado]?.has(dia)) return false;
          // Excluir empleados de baja ese día
          if (diasBaja[emp.id_empleado]?.has(dia)) return false;
          return true;
        })
        .sort((a, b) => {
          const diff = horasAsignadas[a.id_empleado] - horasAsignadas[b.id_empleado];
          if (Math.abs(diff) < 3) return Math.random() - 0.5;
          return diff;
        });

      candidatoFinal = candidatosForzados2[0];

      if (candidatoFinal) {
        advertencias.push({
          dia,
          turno: tipoTurno,
          mensaje: `${candidatoFinal.nombre} ${candidatoFinal.apellidos} asignado al cierre con segundo cierre semanal (${NOMBRE_DIA[dia] ?? "General"})`,
        });
      }
    }

    if (!candidatoFinal) {
      advertencias.push({
        dia,
        turno: tipoTurno,
        mensaje: `Sin ${rol === "REPARTIDOR" ? "repartidores" : "auxiliares"} para slot ${slot.hora_inicio}-${slot.hora_fin} (${NOMBRE_DIA[dia] ?? "General"})`,
      });
      continue;
    }

    const emp = candidatoFinal;

    const turno = await prisma.turno.create({
      data: {
        fecha,
        hora_inicio: slot.hora_inicio,
        hora_fin: slot.hora_fin,
        tipo: tipoTurno,
        es_cierre: slot.es_cierre,
        id_horario,
      },
    });

    await prisma.asignacionTurno.create({
      data: { id_turno: turno.id_turno, id_empleado: emp.id_empleado },
    });

    horasAsignadas[emp.id_empleado] += duracion;
    if (slot.es_cierre) cierresAsignados[emp.id_empleado] += 1;

    if (asignadosEnDia.has(emp.id_empleado)) {
      doblesTurnos[emp.id_empleado] += 1;
    }

    if (tipoTurno === "TARDE") {
      asignadosEnTarde.add(emp.id_empleado);
    }

    diasTrabajados[emp.id_empleado].add(dia);
    asignadosEnDia.add(emp.id_empleado);
    asignadosEnEsteTurno.add(emp.id_empleado);
  }
}

// ─────────────────────────────────────────
// UTILIDAD: LUNES DE UNA SEMANA ISO
// ─────────────────────────────────────────

function getLunes(semana: number, anio: number): Date {
  const fecha = new Date(Date.UTC(anio, 0, 4));
  const diaSemana = fecha.getUTCDay() || 7;
  fecha.setUTCDate(fecha.getUTCDate() - diaSemana + 1 + (semana - 1) * 7);
  return fecha;
}