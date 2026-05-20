"use client";

import { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";

const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const DIAS_CORTO = ["L", "M", "X", "J", "V", "S", "D"];

interface Empleado {
  id_empleado: number;
  nombre: string;
  apellidos: string;
  rol: string;
}

interface Turno {
  id_turno: number;
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
  tipo: string;
  es_cierre: boolean;
  asignaciones: { empleado: Empleado }[];
}

interface Horario {
  id_horario: number;
  semana: number;
  anio: number;
  estado: string;
  turnos: Turno[];
}

interface HorarioResumen {
  id_horario: number;
  semana: number;
  anio: number;
}

interface EmpleadoInfo {
  id_empleado: number;
  nombre: string;
  apellidos: string;
  rol: string;
}

interface TurnoEmpleado {
  id_turno: number;
  hora_inicio: string;
  hora_fin: string;
  tipo: string;
  es_cierre: boolean;
}

function horasDiferencia(inicio: string, fin: string): number {
  const [hi, mi] = inicio.split(":").map(Number);
  let hf = parseInt(fin.split(":")[0]);
  const mf = parseInt(fin.split(":")[1]);
  if (hf < hi) hf += 24;
  return (hf * 60 + mf - (hi * 60 + mi)) / 60;
}

export default function MiHorarioPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [horario, setHorario] = useState<Horario | null>(null);
  const [horariosPublicados, setHorariosPublicados] = useState<HorarioResumen[]>([]);
  const [empleado, setEmpleado] = useState<EmpleadoInfo | null>(null);
  const [semanaActual, setSemanaActual] = useState<HorarioResumen | null>(null);
  const [vista, setVista] = useState<"mis-turnos" | "horario-completo">("mis-turnos");
  const [loading, setLoading] = useState(true);
  const cargar = useCallback(async (semana?: number, anio?: number) => {
  setLoading(true);
  const params = semana && anio ? `?semana=${semana}&anio=${anio}` : "";
  const res = await fetch(`/api/mi-horario${params}`);
  const data = await res.json();
  setHorario(data.horario);
  setHorariosPublicados(data.horariosPublicados);
  setEmpleado(data.empleado);
  setSemanaActual(data.horario ? { id_horario: data.horario.id_horario, semana: data.horario.semana, anio: data.horario.anio } : null);
  setLoading(false);
}, []);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  useEffect(() => {
    if (status !== "authenticated") return;
    cargar();
  }, [status, cargar]);

  function navegarSemana(direccion: "anterior" | "siguiente") {
    if (!semanaActual || horariosPublicados.length === 0) return;
    const idx = horariosPublicados.findIndex(h => h.id_horario === semanaActual.id_horario);
    const nuevoIdx = direccion === "anterior" ? idx + 1 : idx - 1;
    if (nuevoIdx < 0 || nuevoIdx >= horariosPublicados.length) return;
    const nuevo = horariosPublicados[nuevoIdx];
    cargar(nuevo.semana, nuevo.anio);
  }

  if (status === "loading" || loading) {
    return (
      <main className="min-h-screen bg-gray-50 p-8">
        <p className="text-gray-400 text-sm">Cargando...</p>
      </main>
    );
  }

  if (!horario || !empleado) {
    return (
      <main className="min-h-screen bg-gray-50 p-8 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-400 text-sm">No hay horarios publicados todavía.</p>
        </div>
      </main>
    );
  }

  // Mis turnos de esta semana
  const misTurnos: { dia: number; turno: TurnoEmpleado }[] = [];
  for (const turno of horario.turnos) {
    for (const asig of turno.asignaciones) {
      if (asig.empleado.id_empleado === empleado.id_empleado) {
        const dia = (new Date(turno.fecha).getUTCDay() + 6) % 7;
        misTurnos.push({
          dia,
          turno: {
            id_turno: turno.id_turno,
            hora_inicio: turno.hora_inicio,
            hora_fin: turno.hora_fin,
            tipo: turno.tipo,
            es_cierre: turno.es_cierre,
          },
        });
      }
    }
  }
  misTurnos.sort((a, b) => a.dia - b.dia);

  const totalHoras = misTurnos.reduce(
    (acc, { turno }) => acc + horasDiferencia(turno.hora_inicio, turno.hora_fin),
    0
  );

  // Horario completo agrupado por empleado y día
  const mapaEmpleados: Record<number, {
    empleado: Empleado;
    turnosPorDia: Record<number, TurnoEmpleado[]>;
  }> = {};

  for (const turno of horario.turnos) {
    const dia = (new Date(turno.fecha).getUTCDay() + 6) % 7;
    for (const asig of turno.asignaciones) {
      const emp = asig.empleado;
      if (!mapaEmpleados[emp.id_empleado]) {
        mapaEmpleados[emp.id_empleado] = { empleado: emp, turnosPorDia: {} };
      }
      if (!mapaEmpleados[emp.id_empleado].turnosPorDia[dia]) {
        mapaEmpleados[emp.id_empleado].turnosPorDia[dia] = [];
      }
      mapaEmpleados[emp.id_empleado].turnosPorDia[dia].push({
        id_turno: turno.id_turno,
        hora_inicio: turno.hora_inicio,
        hora_fin: turno.hora_fin,
        tipo: turno.tipo,
        es_cierre: turno.es_cierre,
      });
    }
  }

  const filas = Object.values(mapaEmpleados).sort((a, b) => {
    if (a.empleado.rol !== b.empleado.rol) return a.empleado.rol === "REPARTIDOR" ? -1 : 1;
    return a.empleado.apellidos.localeCompare(b.empleado.apellidos);
  });

  const idx = horariosPublicados.findIndex(h => h.id_horario === semanaActual?.id_horario);
  const hayAnterior = idx < horariosPublicados.length - 1;
  const haySiguiente = idx > 0;

  return (
    <main className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-5xl mx-auto">

        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-800">
            Hola, {empleado.nombre.split(" ")[0]} 👋
          </h1>
          <p className="text-gray-500 text-sm mt-1">
            {empleado.rol === "REPARTIDOR" ? "Repartidor" : "Auxiliar de cocina"}
          </p>
        </div>

        {/* Navegación de semanas */}
        <div className="flex items-center justify-between bg-white rounded-xl border border-gray-200 px-4 py-3 mb-6">
          <button
            onClick={() => navegarSemana("anterior")}
            disabled={!hayAnterior}
            className="text-gray-400 hover:text-gray-700 disabled:opacity-30 transition text-sm"
          >
            ← Anterior
          </button>
          <span className="text-sm font-semibold text-gray-700">
            Semana {horario.semana} — {horario.anio}
          </span>
          <button
            onClick={() => navegarSemana("siguiente")}
            disabled={!haySiguiente}
            className="text-gray-400 hover:text-gray-700 disabled:opacity-30 transition text-sm"
          >
            Siguiente →
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6">
          <button
            onClick={() => setVista("mis-turnos")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              vista === "mis-turnos"
                ? "bg-blue-600 text-white"
                : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
            }`}
          >
            Mis turnos
          </button>
          <button
            onClick={() => setVista("horario-completo")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              vista === "horario-completo"
                ? "bg-blue-600 text-white"
                : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
            }`}
          >
            Horario completo
          </button>
        </div>

        {/* Vista: Mis turnos */}
        {vista === "mis-turnos" && (
          <div className="flex flex-col gap-3">
            {misTurnos.length === 0 ? (
              <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
                <p className="text-gray-400 text-sm">No tienes turnos esta semana.</p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-7 gap-2 mb-2">
                  {DIAS_CORTO.map((d, i) => {
                    const tieneTurno = misTurnos.some(t => t.dia === i);
                    return (
                      <div
                        key={i}
                        className={`text-center py-2 rounded-lg text-xs font-medium ${
                          tieneTurno
                            ? "bg-blue-600 text-white"
                            : "bg-white border border-gray-200 text-gray-300"
                        }`}
                      >
                        {d}
                      </div>
                    );
                  })}
                </div>
                {misTurnos.map(({ dia, turno }) => (
                  <div
                    key={turno.id_turno}
                    className="bg-white rounded-xl border border-gray-200 px-4 py-3 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-2 h-2 rounded-full ${
                        turno.tipo === "MANANA"
                          ? "bg-yellow-400"
                          : turno.tipo === "TARDE"
                          ? "bg-orange-400"
                          : turno.tipo === "CAMION"
                          ? "bg-green-400"
                          : "bg-indigo-400"
                      }`} />
                      <span className="text-sm font-medium text-gray-700">{DIAS[dia]}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-gray-600">
                        {turno.hora_inicio} — {turno.hora_fin}
                      </span>
                      {turno.es_cierre && (
                        <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full">
                          Cierre 🔒
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-gray-400">
                      {horasDiferencia(turno.hora_inicio, turno.hora_fin).toFixed(1)}h
                    </span>
                  </div>
                ))}
                <div className="bg-gray-50 rounded-xl border border-gray-200 px-4 py-3 flex justify-between items-center mt-2">
                  <span className="text-sm text-gray-500">Total semana</span>
                  <span className="text-sm font-semibold text-gray-800">{totalHoras.toFixed(1)}h</span>
                </div>
              </>
            )}
          </div>
        )}

        {/* Vista: Horario completo */}
        {vista === "horario-completo" && (
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50">
                    <th className="text-left px-4 py-2 text-gray-500 font-medium w-40">Empleado</th>
                    {DIAS.map((dia) => (
                      <th key={dia} className="text-center px-2 py-2 text-gray-500 font-medium min-w-24">
                        {dia}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filas.map((fila, i) => {
                    const esMiFila = fila.empleado.id_empleado === empleado.id_empleado;
                    return (
                      <tr
                        key={fila.empleado.id_empleado}
                        className={`${esMiFila ? "bg-blue-50" : i % 2 === 0 ? "bg-white" : "bg-gray-50"}`}
                      >
                        <td className={`px-4 py-2 font-medium whitespace-nowrap ${esMiFila ? "text-blue-700" : "text-gray-800"}`}>
                          {fila.empleado.apellidos.split(" ")[0]}, {fila.empleado.nombre.split(" ")[0]}
                          {esMiFila && <span className="ml-1 text-xs text-blue-400">(tú)</span>}
                        </td>
                        {DIAS.map((_, diaIndex) => {
                          const turnos = fila.turnosPorDia[diaIndex] ?? [];
                          return (
                            <td key={diaIndex} className="px-2 py-2 text-center align-top">
                              {turnos.length === 0 ? (
                                <span className="text-gray-200">—</span>
                              ) : (
                                <div className="flex flex-col gap-1">
                                  {turnos
                                    .sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio))
                                    .map((turno) => (
                                      <div
                                        key={turno.id_turno}
                                        className={`px-1 py-0.5 rounded text-xs ${
                                          turno.tipo === "MANANA"
                                            ? "bg-yellow-100 text-yellow-800"
                                            : turno.tipo === "TARDE"
                                            ? "bg-orange-100 text-orange-800"
                                            : turno.tipo === "CAMION"
                                            ? "bg-green-100 text-green-800"
                                            : turno.es_cierre
                                            ? "bg-purple-100 text-purple-800"
                                            : "bg-indigo-100 text-indigo-800"
                                        }`}
                                      >
                                        {turno.hora_inicio} - {turno.hora_fin}
                                        {turno.es_cierre && " 🔒"}
                                      </div>
                                    ))}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}