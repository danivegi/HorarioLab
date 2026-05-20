"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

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

interface TurnoEmpleado {
  id_turno: number;
  hora_inicio: string;
  hora_fin: string;
  tipo: string;
  es_cierre: boolean;
}

interface EmpleadoFila {
  id_empleado: number;
  nombre: string;
  apellidos: string;
  rol: string;
  turnosPorDia: Record<number, TurnoEmpleado[]>;
  totalHoras: number;
}

interface AccionHistorial {
  tipo: "mover" | "eliminar" | "editar" | "crear";
  payload: Record<string, unknown>;
}

function horasDiferencia(inicio: string, fin: string): number {
  const [hi, mi] = inicio.split(":").map(Number);
  let hf = parseInt(fin.split(":")[0]);
  const mf = parseInt(fin.split(":")[1]);
  if (hf < hi) hf += 24;
  return (hf * 60 + mf - (hi * 60 + mi)) / 60;
}

function buildEmpleadoFilas(data: Horario): EmpleadoFila[] {
  const mapaEmpleados: Record<number, EmpleadoFila> = {};

  for (const turno of data.turnos) {
    const fecha = new Date(turno.fecha);
    const diaSemana = (fecha.getUTCDay() + 6) % 7;

    for (const asig of turno.asignaciones) {
      const emp = asig.empleado;
      if (!mapaEmpleados[emp.id_empleado]) {
        mapaEmpleados[emp.id_empleado] = {
          id_empleado: emp.id_empleado,
          nombre: emp.nombre,
          apellidos: emp.apellidos,
          rol: emp.rol,
          turnosPorDia: {},
          totalHoras: 0,
        };
      }
      if (!mapaEmpleados[emp.id_empleado].turnosPorDia[diaSemana]) {
        mapaEmpleados[emp.id_empleado].turnosPorDia[diaSemana] = [];
      }
      const horas = horasDiferencia(turno.hora_inicio, turno.hora_fin);
      mapaEmpleados[emp.id_empleado].turnosPorDia[diaSemana].push({
        id_turno: turno.id_turno,
        hora_inicio: turno.hora_inicio,
        hora_fin: turno.hora_fin,
        tipo: turno.tipo,
        es_cierre: turno.es_cierre,
      });
      mapaEmpleados[emp.id_empleado].totalHoras += horas;
    }
  }

  return Object.values(mapaEmpleados).sort((a, b) => {
    if (a.rol !== b.rol) return a.rol === "REPARTIDOR" ? -1 : 1;
    return a.apellidos.localeCompare(b.apellidos);
  });
}

export default function VerHorarioPage() {
  const params = useParams();
  const id = params.id as string;

  const [horario, setHorario] = useState<Horario | null>(null);
  const [empleados, setEmpleados] = useState<EmpleadoFila[]>([]);
  const [loading, setLoading] = useState(true);
  const [publicando, setPublicando] = useState(false);
  const [advertencias, setAdvertencias] = useState<string[]>([]);
  const [dragging, setDragging] = useState<{ id_turno: number } | null>(null);
  const [dropTarget, setDropTarget] = useState<{ id_empleado: number; dia: number } | null>(null);
  const [editandoTurno, setEditandoTurno] = useState<{
    id_turno: number;
    hora_inicio: string;
    hora_fin: string;
    es_cierre: boolean;
  } | null>(null);
  const [mostrarNuevoTurno, setMostrarNuevoTurno] = useState(false);
  const [nuevoTurno, setNuevoTurno] = useState({
    id_empleado: 0,
    dia: 0,
    hora_inicio: "20:00",
    hora_fin: "23:00",
  });
  const [sobreBasura, setSobreBasura] = useState(false);
  const [historial, setHistorial] = useState<AccionHistorial[]>([]);

  const cargarHorario = useCallback(() => {
    fetch(`/api/horarios/${id}`)
      .then((res) => res.json())
      .then((data: Horario) => {
        setHorario(data);
        setEmpleados(buildEmpleadoFilas(data));
        setLoading(false);
      });

    // Revalidar advertencias tras cada cambio
    fetch(`/api/horarios/${id}/validar`)
      .then((res) => res.json())
      .then((data) => {
        if (data.advertencias) setAdvertencias(data.advertencias);
      });
  }, [id]);

  useEffect(() => {
    cargarHorario();
  }, [cargarHorario]);

  useEffect(() => {
    const advsGuardadas = sessionStorage.getItem(`advertencias_${id}`);
    if (advsGuardadas) {
      setTimeout(() => {
        setAdvertencias(JSON.parse(advsGuardadas));
        sessionStorage.removeItem(`advertencias_${id}`);
      }, 0);
    }
  }, [id]);


  async function handlePublicar() {
    if (!confirm("¿Publicar este horario? Los empleados podrán verlo.")) return;
    setPublicando(true);
    const res = await fetch(`/api/horarios/${id}`, { method: "PUT" });
    if (res.ok) {
      setHorario((prev) => prev ? { ...prev, estado: "PUBLICADO" } : prev);
    }
    setPublicando(false);
  }

  function handleDragStart(id_turno: number) {
    setDragging({ id_turno });
  }

  function handleDragOver(e: React.DragEvent, id_empleado: number, dia: number) {
    e.preventDefault();
    setDropTarget({ id_empleado, dia });
  }

  function handleDragLeave() {
    setDropTarget(null);
  }

  async function handleDrop(id_empleado_nuevo: number, dia: number) {
    if (!dragging || !horario) return;

    const turnoActual = horario.turnos.find(t => t.id_turno === dragging.id_turno);
    if (!turnoActual) return;

    setHistorial(prev => [...prev.slice(-9), {
      tipo: "mover",
      payload: {
        id_turno: dragging.id_turno,
        id_empleado_anterior: turnoActual.asignaciones[0]?.empleado.id_empleado,
        fecha_anterior: turnoActual.fecha,
      }
    }]);

    setDropTarget(null);

    const fechaLunes = new Date(horario.turnos[0]?.fecha);
    const diaActual = (new Date(horario.turnos[0].fecha).getUTCDay() + 6) % 7;
    fechaLunes.setUTCDate(fechaLunes.getUTCDate() - diaActual);

    const nuevaFecha = new Date(fechaLunes);
    nuevaFecha.setUTCDate(fechaLunes.getUTCDate() + dia);

    const res = await fetch(`/api/turnos/${dragging.id_turno}/reasignar`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id_empleado_nuevo,
        nueva_fecha: nuevaFecha.toISOString(),
      }),
    });

    if (res.ok) cargarHorario();
    setDragging(null);
  }

  async function handleDropBasura() {
    if (!dragging || !horario) return;

    const turnoActual = horario.turnos.find(t => t.id_turno === dragging.id_turno);
    if (!turnoActual) return;

    setHistorial(prev => [...prev.slice(-9), {
      tipo: "eliminar",
      payload: { turno: JSON.parse(JSON.stringify(turnoActual)) }
    }]);

    setSobreBasura(false);
    await handleEliminarTurno(dragging.id_turno);
    setDragging(null);
  }

  async function handleGuardarHoras() {
    if (!editandoTurno || !horario) return;

    const turnoActual = horario.turnos.find(t => t.id_turno === editandoTurno.id_turno);
    if (!turnoActual) return;

    setHistorial(prev => [...prev.slice(-9), {
      tipo: "editar",
      payload: {
        id_turno: editandoTurno.id_turno,
        hora_inicio_anterior: turnoActual.hora_inicio,
        hora_fin_anterior: turnoActual.hora_fin,
        es_cierre_anterior: turnoActual.es_cierre,
      }
    }]);

    const res = await fetch(`/api/turnos/${editandoTurno.id_turno}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        hora_inicio: editandoTurno.hora_inicio,
        hora_fin: editandoTurno.hora_fin,
        es_cierre: editandoTurno.es_cierre,
      }),
    });

    if (res.ok) {
      setEditandoTurno(null);
      cargarHorario();
    }
  }

  async function handleCrearTurno() {
    if (!nuevoTurno.id_empleado) return;
    // El id del turno creado lo obtenemos de la respuesta
    const res = await fetch(`/api/horarios/${id}/turnos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(nuevoTurno),
    });

    if (res.ok) {
      const data = await res.json();
      setHistorial(prev => [...prev.slice(-9), {
        tipo: "crear",
        payload: { id_turno: data.id_turno }
      }]);
      setMostrarNuevoTurno(false);
      setNuevoTurno({ id_empleado: 0, dia: 0, hora_inicio: "20:00", hora_fin: "23:00" });
      cargarHorario();
    }
  }

  async function handleDeshacer() {
    if (historial.length === 0) return;
    const accion = historial[historial.length - 1];
    setHistorial(prev => prev.slice(0, -1));

    if (accion.tipo === "mover") {
      await fetch(`/api/turnos/${accion.payload.id_turno}/reasignar`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_empleado_nuevo: accion.payload.id_empleado_anterior,
          nueva_fecha: accion.payload.fecha_anterior,
        }),
      });
    } else if (accion.tipo === "editar") {
      await fetch(`/api/turnos/${accion.payload.id_turno}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hora_inicio: accion.payload.hora_inicio_anterior,
          hora_fin: accion.payload.hora_fin_anterior,
          es_cierre: accion.payload.es_cierre_anterior,
        }),
      });
    } else if (accion.tipo === "crear") {
      await fetch(`/api/turnos/${accion.payload.id_turno}`, {
        method: "DELETE",
      });
    } else if (accion.tipo === "eliminar") {
      const turno = accion.payload.turno as Turno;
      await fetch(`/api/horarios/${id}/turnos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_empleado: turno.asignaciones[0]?.empleado.id_empleado,
          dia: (new Date(turno.fecha).getUTCDay() + 6) % 7,
          hora_inicio: turno.hora_inicio,
          hora_fin: turno.hora_fin,
        }),
      });
    }

    cargarHorario();
  }

  async function handleEliminarTurno(id_turno: number) {
    const res = await fetch(`/api/turnos/${id_turno}`, { method: "DELETE" });
    if (res.ok) cargarHorario();
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-gray-50 p-8">
        <p className="text-gray-400 text-sm">Cargando horario...</p>
      </main>
    );
  }

  if (!horario) {
    return (
      <main className="min-h-screen bg-gray-50 p-8">
        <p className="text-red-500 text-sm">Horario no encontrado.</p>
      </main>
    );
  }

  const repartidores = empleados.filter(e => e.rol === "REPARTIDOR");
  const auxiliares = empleados.filter(e => e.rol === "AUXILIAR_COCINA");

  return (
    <main className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-full mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">
              Semana {horario.semana} — {horario.anio}
            </h1>
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${horario.estado === "PUBLICADO"
              ? "bg-green-100 text-green-700"
              : "bg-yellow-100 text-yellow-700"
              }`}>
              {horario.estado === "PUBLICADO" ? "Publicado" : "Borrador"}
            </span>
          </div>
          <div className="flex gap-3">
            <Link href="/dashboard/horarios">
              <button className="text-sm text-gray-500 hover:text-gray-700 transition">
                ← Volver
              </button>
            </Link>
            {horario.estado === "BORRADOR" && (
              <button
                onClick={handlePublicar}
                disabled={publicando}
                className="bg-green-600 text-white text-sm px-4 py-2 rounded-lg hover:bg-green-700 disabled:opacity-50 transition"
              >
                {publicando ? "Publicando..." : "✅ Publicar"}
              </button>
            )}
          </div>
        </div>

        {advertencias.length > 0 && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 mb-6">
            <h3 className="text-sm font-semibold text-yellow-800 mb-2">⚠️ Advertencias</h3>
            <ul className="text-sm text-yellow-700 flex flex-col gap-1">
              {advertencias.map((adv, i) => (
                <li key={i}>• {adv}</li>
              ))}
            </ul>
          </div>
        )}

        {horario.estado === "BORRADOR" && (
          <div className="flex items-center justify-between mb-4">
            <p className="text-xs text-gray-400">
              💡 Arrastra un turno para reasignarlo o suéltalo en la papelera para eliminarlo. Doble click para editar horas.
            </p>
            <div className="flex items-center gap-3">
              {/* Papelera */}
              <div
                onDragOver={(e) => { e.preventDefault(); setSobreBasura(true); }}
                onDragLeave={() => setSobreBasura(false)}
                onDrop={handleDropBasura}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border-2 border-dashed transition text-sm ${sobreBasura
                  ? "border-red-400 bg-red-50 text-red-500"
                  : dragging
                    ? "border-gray-400 text-gray-500"
                    : "border-gray-200 text-gray-300"
                  }`}
              >
                {sobreBasura ? (
                  // Papelera abierta
                  <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 6h18" />
                    <path d="M8 6V4h8v2" />
                    <path d="M19 6l-1 14H6L5 6" />
                    <path d="M9 11v5M12 11v5M15 11v5" />
                    <path d="M3 6c0 0 1-1 3-1h12c2 0 3 1 3 1" />
                  </svg>
                ) : (
                  // Papelera cerrada
                  <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 6h18" />
                    <path d="M8 6V4h8v2" />
                    <path d="M19 6l-1 14H6L5 6" />
                  </svg>
                )}
                <span className="text-xs">Soltar para eliminar</span>
              </div>
              {/* Nuevo turno */}
              <button
                onClick={() => setMostrarNuevoTurno(true)}
                className="bg-blue-600 text-white text-sm px-4 py-2 rounded-lg hover:bg-blue-700 transition"
              >
                + Nuevo turno
              </button>
              <button
                onClick={handleDeshacer}
                disabled={historial.length === 0}
                className="border border-gray-300 text-gray-600 text-sm px-4 py-2 rounded-lg hover:bg-gray-50 disabled:opacity-30 transition"
              >
                ↩ Deshacer
              </button>
            </div>
          </div>
        )}

        <TablaEmpleados
          titulo="🛵 Repartidores"
          empleados={repartidores}
          editable={horario.estado === "BORRADOR"}
          dropTarget={dropTarget}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onDblClick={(id_turno, hora_inicio, hora_fin, es_cierre) =>
            setEditandoTurno({ id_turno, hora_inicio, hora_fin, es_cierre })
          }
        />

        <div className="mb-6" />

        <TablaEmpleados
          titulo="🍕 Auxiliares de cocina"
          empleados={auxiliares}
          editable={horario.estado === "BORRADOR"}
          dropTarget={dropTarget}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onDblClick={(id_turno, hora_inicio, hora_fin, es_cierre) =>
            setEditandoTurno({ id_turno, hora_inicio, hora_fin, es_cierre })
          }
        />
      </div>
      {editandoTurno && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl p-6 w-80">
            <h3 className="text-sm font-semibold text-gray-800 mb-4">✏️ Editar horas del turno</h3>
            <div className="flex flex-col gap-3">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Hora de entrada</label>
                <input
                  type="time"
                  value={editandoTurno.hora_inicio}
                  onChange={(e) => setEditandoTurno({ ...editandoTurno, hora_inicio: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Hora de salida</label>
                <input
                  type="time"
                  value={editandoTurno.hora_fin}
                  onChange={(e) => setEditandoTurno({ ...editandoTurno, hora_fin: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="flex items-center gap-2 mt-1">
                <input
                  type="checkbox"
                  id="es_cierre"
                  checked={editandoTurno.es_cierre}
                  onChange={(e) => setEditandoTurno({ ...editandoTurno, es_cierre: e.target.checked })}
                  className="w-4 h-4 accent-blue-600"
                />
                <label htmlFor="es_cierre" className="text-sm text-gray-700">
                  Turno de cierre 🔒
                </label>
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <button
                onClick={() => setEditandoTurno(null)}
                className="flex-1 border border-gray-300 text-gray-600 text-sm py-2 rounded-lg hover:bg-gray-50 transition"
              >
                Cancelar
              </button>
              <button
                onClick={handleGuardarHoras}
                className="flex-1 bg-blue-600 text-white text-sm py-2 rounded-lg hover:bg-blue-700 transition"
              >
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}
      {mostrarNuevoTurno && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl p-6 w-96">
            <h3 className="text-sm font-semibold text-gray-800 mb-4">➕ Nuevo turno</h3>
            <div className="flex flex-col gap-3">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Empleado</label>
                <select
                  value={nuevoTurno.id_empleado}
                  onChange={(e) => setNuevoTurno({ ...nuevoTurno, id_empleado: parseInt(e.target.value) })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value={0}>Selecciona un empleado</option>
                  {empleados.map((emp) => (
                    <option key={emp.id_empleado} value={emp.id_empleado}>
                      {emp.apellidos}, {emp.nombre.split(" ")[0]} ({emp.rol === "REPARTIDOR" ? "R" : "A"})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Día</label>
                <select
                  value={nuevoTurno.dia}
                  onChange={(e) => setNuevoTurno({ ...nuevoTurno, dia: parseInt(e.target.value) })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {DIAS.map((dia, i) => (
                    <option key={i} value={i}>{dia}</option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="block text-xs text-gray-500 mb-1">Hora entrada</label>
                  <input
                    type="time"
                    value={nuevoTurno.hora_inicio}
                    onChange={(e) => setNuevoTurno({ ...nuevoTurno, hora_inicio: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="flex-1">
                  <label className="block text-xs text-gray-500 mb-1">Hora salida</label>
                  <input
                    type="time"
                    value={nuevoTurno.hora_fin}
                    onChange={(e) => setNuevoTurno({ ...nuevoTurno, hora_fin: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <button
                onClick={() => setMostrarNuevoTurno(false)}
                className="flex-1 border border-gray-300 text-gray-600 text-sm py-2 rounded-lg hover:bg-gray-50 transition"
              >
                Cancelar
              </button>
              <button
                onClick={handleCrearTurno}
                disabled={!nuevoTurno.id_empleado}
                className="flex-1 bg-blue-600 text-white text-sm py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition"
              >
                Crear turno
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function TablaEmpleados({
  titulo,
  empleados,
  editable,
  dropTarget,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDblClick,
}: {
  titulo: string;
  empleados: EmpleadoFila[];
  editable: boolean;
  dropTarget: { id_empleado: number; dia: number } | null;
  onDragStart: (id_turno: number) => void;
  onDragOver: (e: React.DragEvent, id_empleado: number, dia: number) => void;
  onDragLeave: () => void;
  onDrop: (id_empleado: number, dia: number) => void;
  onDblClick: (id_turno: number, hora_inicio: string, hora_fin: string, es_cierre: boolean) => void;
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      <div className="bg-gray-50 border-b border-gray-200 px-4 py-3">
        <h2 className="text-sm font-semibold text-gray-700">{titulo}</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-gray-100">
              <th className="text-left px-4 py-2 text-gray-500 font-medium w-48">Empleado</th>
              {DIAS.map((dia) => (
                <th key={dia} className="text-center px-2 py-2 text-gray-500 font-medium min-w-32">
                  {dia}
                </th>
              ))}
              <th className="text-center px-4 py-2 text-gray-500 font-medium">Total</th>
            </tr>
          </thead>
          <tbody>
            {empleados.map((emp, i) => (
              <tr key={emp.id_empleado} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                <td className="px-4 py-2 font-medium text-gray-800 whitespace-nowrap">
                  {emp.apellidos}, {emp.nombre.split(" ")[0]}
                </td>
                {DIAS.map((_, diaIndex) => {
                  const turnos = emp.turnosPorDia[diaIndex] ?? [];
                  const isDropTarget =
                    dropTarget?.id_empleado === emp.id_empleado &&
                    dropTarget?.dia === diaIndex;

                  return (
                    <td
                      key={diaIndex}
                      className={`px-2 py-2 text-center align-top transition ${isDropTarget
                        ? "bg-blue-50 ring-2 ring-blue-400 ring-inset"
                        : ""
                        }`}
                      onDragOver={(e) => editable && onDragOver(e, emp.id_empleado, diaIndex)}
                      onDragLeave={onDragLeave}
                      onDrop={() => editable && onDrop(emp.id_empleado, diaIndex)}
                    >
                      {turnos.length === 0 ? (
                        <span className="text-gray-200">—</span>
                      ) : (
                        <div className="flex flex-col gap-1">
                          {turnos
                            .sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio))
                            .map((turno) => (
                              <div
                                key={turno.id_turno}
                                draggable={editable}
                                onDragStart={() => editable && onDragStart(turno.id_turno)}
                                onDoubleClick={() => editable && onDblClick(turno.id_turno, turno.hora_inicio, turno.hora_fin, turno.es_cierre)}
                                className={`px-1 py-0.5 rounded text-xs cursor-grab active:cursor-grabbing select-none ${turno.tipo === "MANANA"
                                  ? "bg-yellow-100 text-yellow-800"
                                  : turno.tipo === "TARDE"
                                    ? "bg-orange-100 text-orange-800"
                                    : turno.tipo === "CAMION"
                                      ? "bg-green-100 text-green-800"
                                      : turno.tipo === "VACACIONES"
                                        ? "bg-teal-100 text-teal-800"
                                        : turno.tipo === "BAJA"
                                          ? "bg-red-100 text-red-800"
                                          : turno.es_cierre
                                          ? "bg-purple-100 text-purple-800"
                                          : "bg-indigo-100 text-indigo-800"
                                  } ${editable ? "hover:opacity-75" : ""}`}
                              >
                                {turno.tipo === "VACACIONES"
                                  ? "🏖️ Vacaciones"
                                  : turno.tipo === "BAJA"
                                    ? "🤒 Baja"
                                    : `${turno.hora_inicio} - ${turno.hora_fin}${turno.es_cierre ? " 🔒" : ""}`}
                              </div>
                            ))}
                        </div>
                      )}
                    </td>
                  );
                })}
                <td className="px-4 py-2 text-center font-semibold text-gray-700">
                  {emp.totalHoras.toFixed(2)}h
                </td>
              </tr>
            ))}
            {empleados.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-6 text-center text-gray-300 text-sm">
                  Sin empleados asignados
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}