"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const TURNOS = ["MANANA", "NOCHE"] as const;
const TURNO_LABEL: Record<string, string> = {
  MANANA: "Mañana",
  NOCHE: "Noche",
};

interface ConfigDia {
  min_repartidores: number;
  min_auxiliares: number;
}

interface Empleado {
  id_empleado: number;
  nombre: string;
  apellidos: string;
  rol: string;
}

interface VacacionesEmpleado {
  id_empleado: number;
  desde: number; // 0=Lunes ... 6=Domingo
  hasta: number;
}

interface BajaEmpleado {
  id_empleado: number;
  desde: number; // 0=Lunes ... 6=Domingo
  hasta: number;
}

const CONFIG_DEFAULT: Record<number, Record<string, ConfigDia>> = {
  0: { MANANA: { min_repartidores: 1, min_auxiliares: 0 }, NOCHE: { min_repartidores: 3, min_auxiliares: 1 } },
  1: { MANANA: { min_repartidores: 1, min_auxiliares: 1 }, NOCHE: { min_repartidores: 3, min_auxiliares: 4 } },
  2: { MANANA: { min_repartidores: 1, min_auxiliares: 0 }, NOCHE: { min_repartidores: 3, min_auxiliares: 1 } },
  3: { MANANA: { min_repartidores: 1, min_auxiliares: 1 }, NOCHE: { min_repartidores: 3, min_auxiliares: 4 } },
  4: { MANANA: { min_repartidores: 1, min_auxiliares: 1 }, NOCHE: { min_repartidores: 5, min_auxiliares: 5 } },
  5: { MANANA: { min_repartidores: 2, min_auxiliares: 2 }, NOCHE: { min_repartidores: 5, min_auxiliares: 5 } },
  6: { MANANA: { min_repartidores: 3, min_auxiliares: 3 }, NOCHE: { min_repartidores: 5, min_auxiliares: 5 } },
};

function getSemanaActual(): number {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 1);
  return Math.ceil(((now.getTime() - start.getTime()) / 86400000 + start.getDay() + 1) / 7);
}

export default function ConfigurarHorarioPage() {
  const router = useRouter();
  const [semana, setSemana] = useState(getSemanaActual() + 1);
  const [anio, setAnio] = useState(new Date().getFullYear());
  const [hayTarde, setHayTarde] = useState(false);
  const [diasCamion, setDiasCamion] = useState<number[]>([]);
  const [porDia, setPorDia] = useState(CONFIG_DEFAULT);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [empleados, setEmpleados] = useState<Empleado[]>([]);
  const [vacaciones, setVacaciones] = useState<VacacionesEmpleado[]>([]);
  const [bajas, setBajas] = useState<BajaEmpleado[]>([]);

  useEffect(() => {
    fetch("/api/empleados")
      .then((res) => res.json())
      .then((data) => setEmpleados(data));
  }, []);

  function toggleCamion(dia: number) {
    if (diasCamion.includes(dia)) {
      setDiasCamion(diasCamion.filter((d) => d !== dia));
    } else if (diasCamion.length < 2) {
      setDiasCamion([...diasCamion, dia]);
    }
  }

  function updateConfig(dia: number, turno: string, campo: keyof ConfigDia, valor: number) {
    setPorDia((prev) => ({
      ...prev,
      [dia]: {
        ...prev[dia],
        [turno]: {
          ...prev[dia][turno],
          [campo]: valor,
        },
      },
    }));
  }

  function añadirVacaciones() {
    setVacaciones((prev) => [...prev, { id_empleado: 0, desde: 0, hasta: 6 }]);
  }

  function eliminarVacaciones(index: number) {
    setVacaciones((prev) => prev.filter((_, i) => i !== index));
  }

  function updateVacaciones(index: number, campo: keyof VacacionesEmpleado, valor: number) {
    setVacaciones((prev) =>
      prev.map((v, i) => {
        if (i !== index) return v;
        const updated = { ...v, [campo]: valor };
        // Asegurar que hasta >= desde
        if (campo === "desde" && updated.hasta < updated.desde) {
          updated.hasta = updated.desde;
        }
        if (campo === "hasta" && updated.hasta < updated.desde) {
          updated.desde = updated.hasta;
        }
        return updated;
      })
    );
  }

  function añadirBaja() {
    setBajas((prev) => [...prev, { id_empleado: 0, desde: 0, hasta: 6 }]);
  }

  function eliminarBaja(index: number) {
    setBajas((prev) => prev.filter((_, i) => i !== index));
  }

  function updateBaja(index: number, campo: keyof BajaEmpleado, valor: number) {
    setBajas((prev) =>
      prev.map((v, i) => {
        if (i !== index) return v;
        const updated = { ...v, [campo]: valor };
        if (campo === "desde" && updated.hasta < updated.desde) {
          updated.hasta = updated.desde;
        }
        if (campo === "hasta" && updated.hasta < updated.desde) {
          updated.desde = updated.hasta;
        }
        return updated;
      })
    );
  }

  async function handleGenerar() {
    setLoading(true);
    setError("");

    const config = {
      hayTarde,
      hayBisagra: hayTarde,
      diasCamion,
      vacaciones,
      bajas,
      porDia: hayTarde
        ? Object.fromEntries(
          Object.entries(porDia).map(([dia, turnos]) => [
            dia,
            { ...turnos, TARDE: { min_repartidores: 1, min_auxiliares: 0 } },
          ])
        )
        : porDia,
    };

    const res = await fetch("/api/horarios/generar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ semana, anio, id_empresa: 1, config }),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Error al generar el horario");
      setLoading(false);
      return;
    }

    const data = await res.json();

    if (data.advertencias && data.advertencias.length > 0) {
      sessionStorage.setItem(
        `advertencias_${data.id_horario}`,
        JSON.stringify(data.advertencias.map((a: { mensaje: string }) => a.mensaje))
      );
    }

    router.push(`/dashboard/horarios/${data.id_horario}`);
  }

  const empleadosConVacaciones = new Set(vacaciones.map((v) => v.id_empleado));
  const empleadosConBaja = new Set(bajas.map((b) => b.id_empleado));

  return (
    <main className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">Configurar horario</h1>
            <p className="text-gray-500 text-sm mt-1">Ajusta los parámetros antes de generar</p>
          </div>
          <Link href="/dashboard/horarios">
            <button className="text-sm text-gray-500 hover:text-gray-700 transition">
              ← Volver
            </button>
          </Link>
        </div>

        {/* Semana y año */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 mb-4">
          <h2 className="text-sm font-semibold text-gray-700 mb-4">📅 Semana a generar</h2>
          <div className="flex gap-4">
            <div>
              <label className="block text-xs text-gray-500 mb-1">Semana</label>
              <input
                type="number"
                value={semana}
                onChange={(e) => setSemana(parseInt(e.target.value))}
                min={1}
                max={53}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-24 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Año</label>
              <input
                type="number"
                value={anio}
                onChange={(e) => setAnio(parseInt(e.target.value))}
                min={2024}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-28 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        {/* Opciones generales */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 mb-4">
          <h2 className="text-sm font-semibold text-gray-700 mb-4">⚙️ Opciones de la semana</h2>
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setHayTarde(!hayTarde)}
                className={`w-10 h-6 rounded-full transition ${hayTarde ? "bg-blue-600" : "bg-gray-200"} relative`}
              >
                <span className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-all ${hayTarde ? "left-5" : "left-1"}`} />
              </button>
              <span className="text-sm text-gray-700">Hay turno de tarde esta semana (bisagra)</span>
            </div>

            <div>
              <p className="text-sm text-gray-700 mb-2">
                Días con camión <span className="text-gray-400 text-xs">(máx. 2)</span>
              </p>
              <div className="flex gap-2">
                {DIAS.map((dia, index) => (
                  <button
                    key={index}
                    onClick={() => toggleCamion(index)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                      diasCamion.includes(index)
                        ? "bg-blue-600 text-white"
                        : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                    } ${!diasCamion.includes(index) && diasCamion.length >= 2 ? "opacity-40 cursor-not-allowed" : ""}`}
                  >
                    {dia.slice(0, 3)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Vacaciones */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 mb-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-gray-700">🏖️ Vacaciones esta semana</h2>
            <button
              onClick={añadirVacaciones}
              className="text-xs bg-blue-600 text-white px-3 py-1.5 rounded-lg hover:bg-blue-700 transition"
            >
              + Añadir empleado
            </button>
          </div>

          {vacaciones.length === 0 ? (
            <p className="text-xs text-gray-400">No hay empleados de vacaciones esta semana.</p>
          ) : (
            <div className="flex flex-col gap-3">
              {vacaciones.map((vac, index) => (
                <div key={index} className="flex items-center gap-3 bg-gray-50 rounded-lg px-3 py-2">
                  <select
                    value={vac.id_empleado}
                    onChange={(e) => updateVacaciones(index, "id_empleado", parseInt(e.target.value))}
                    className="border border-gray-300 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 flex-1"
                  >
                    <option value={0}>Selecciona empleado</option>
                    {empleados
                      .filter((emp) => emp.id_empleado === vac.id_empleado || !empleadosConVacaciones.has(emp.id_empleado))
                      .sort((a, b) => a.apellidos.localeCompare(b.apellidos))
                      .map((emp) => (
                        <option key={emp.id_empleado} value={emp.id_empleado}>
                          {emp.apellidos}, {emp.nombre.split(" ")[0]} ({emp.rol === "REPARTIDOR" ? "R" : "A"})
                        </option>
                      ))}
                  </select>

                  <span className="text-xs text-gray-500">Desde</span>
                  <select
                    value={vac.desde}
                    onChange={(e) => updateVacaciones(index, "desde", parseInt(e.target.value))}
                    className="border border-gray-300 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {DIAS.map((dia, i) => (
                      <option key={i} value={i}>{dia}</option>
                    ))}
                  </select>

                  <span className="text-xs text-gray-500">hasta</span>
                  <select
                    value={vac.hasta}
                    onChange={(e) => updateVacaciones(index, "hasta", parseInt(e.target.value))}
                    className="border border-gray-300 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {DIAS.map((dia, i) => (
                      <option key={i} value={i} disabled={i < vac.desde}>{dia}</option>
                    ))}
                  </select>

                  <button
                    onClick={() => eliminarVacaciones(index)}
                    className="text-red-400 hover:text-red-600 text-xs transition ml-1"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Bajas */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 mb-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-gray-700">🤒 Bajas esta semana</h2>
            <button
              onClick={añadirBaja}
              className="text-xs bg-blue-600 text-white px-3 py-1.5 rounded-lg hover:bg-blue-700 transition"
            >
              + Añadir empleado
            </button>
          </div>

          {bajas.length === 0 ? (
            <p className="text-xs text-gray-400">No hay empleados de baja esta semana.</p>
          ) : (
            <div className="flex flex-col gap-3">
              {bajas.map((baja, index) => (
                <div key={index} className="flex items-center gap-3 bg-gray-50 rounded-lg px-3 py-2">
                  <select
                    value={baja.id_empleado}
                    onChange={(e) => updateBaja(index, "id_empleado", parseInt(e.target.value))}
                    className="border border-gray-300 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 flex-1"
                  >
                    <option value={0}>Selecciona empleado</option>
                    {empleados
                      .filter((emp) => emp.id_empleado === baja.id_empleado || !empleadosConBaja.has(emp.id_empleado))
                      .sort((a, b) => a.apellidos.localeCompare(b.apellidos))
                      .map((emp) => (
                        <option key={emp.id_empleado} value={emp.id_empleado}>
                          {emp.apellidos}, {emp.nombre.split(" ")[0]} ({emp.rol === "REPARTIDOR" ? "R" : "A"})
                        </option>
                      ))}
                  </select>

                  <span className="text-xs text-gray-500">Desde</span>
                  <select
                    value={baja.desde}
                    onChange={(e) => updateBaja(index, "desde", parseInt(e.target.value))}
                    className="border border-gray-300 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {DIAS.map((dia, i) => (
                      <option key={i} value={i}>{dia}</option>
                    ))}
                  </select>

                  <span className="text-xs text-gray-500">hasta</span>
                  <select
                    value={baja.hasta}
                    onChange={(e) => updateBaja(index, "hasta", parseInt(e.target.value))}
                    className="border border-gray-300 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {DIAS.map((dia, i) => (
                      <option key={i} value={i} disabled={i < baja.desde}>{dia}</option>
                    ))}
                  </select>

                  <button
                    onClick={() => eliminarBaja(index)}
                    className="text-red-400 hover:text-red-600 text-xs transition ml-1"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Configuración por día */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
          <h2 className="text-sm font-semibold text-gray-700 mb-4">👥 Empleados por turno y día</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-gray-500 text-xs">
                  <th className="text-left py-2 pr-4">Día</th>
                  <th className="text-left py-2 pr-4">Turno</th>
                  <th className="text-center py-2 pr-4">Repartidores</th>
                  <th className="text-center py-2">Auxiliares</th>
                </tr>
              </thead>
              <tbody>
                {DIAS.map((dia, diaIndex) =>
                  TURNOS.map((turno, turnoIndex) => (
                    <tr key={`${diaIndex}-${turno}`} className={turnoIndex === 0 ? "border-t border-gray-100" : ""}>
                      {turnoIndex === 0 && (
                        <td className="py-2 pr-4 font-medium text-gray-700" rowSpan={TURNOS.length}>
                          {dia}
                        </td>
                      )}
                      <td className="py-2 pr-4 text-gray-500">{TURNO_LABEL[turno]}</td>
                      <td className="py-2 pr-4 text-center">
                        <input
                          type="number"
                          min={0}
                          max={10}
                          value={porDia[diaIndex]?.[turno]?.min_repartidores ?? 0}
                          onChange={(e) => updateConfig(diaIndex, turno, "min_repartidores", parseInt(e.target.value))}
                          className="w-16 border border-gray-300 rounded-lg px-2 py-1 text-center text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </td>
                      <td className="py-2 text-center">
                        <input
                          type="number"
                          min={0}
                          max={10}
                          value={porDia[diaIndex]?.[turno]?.min_auxiliares ?? 0}
                          onChange={(e) => updateConfig(diaIndex, turno, "min_auxiliares", parseInt(e.target.value))}
                          className="w-16 border border-gray-300 rounded-lg px-2 py-1 text-center text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {error && <p className="text-red-500 text-sm mb-4">{error}</p>}

        <button
          onClick={handleGenerar}
          disabled={loading}
          className="w-full bg-blue-600 text-white rounded-xl py-3 font-medium hover:bg-blue-700 disabled:opacity-50 transition"
        >
          {loading ? "Generando horario..." : "⚡ Generar horario"}
        </button>
      </div>
    </main>
  );
}