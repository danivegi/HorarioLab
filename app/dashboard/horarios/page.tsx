"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface Horario {
  id_horario: number;
  semana: number;
  anio: number;
  estado: string;
  fecha_generacion: string;
}

export default function HorariosPage() {
  const [horarios, setHorarios] = useState<Horario[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/horarios")
      .then((res) => res.json())
      .then((data) => {
        setHorarios(data);
        setLoading(false);
      });
  }, []);

  async function handleBorrar(id_horario: number) {
    if (!confirm("¿Eliminar este horario? Esta acción no se puede deshacer.")) return;
    const res = await fetch(`/api/horarios/${id_horario}`, { method: "DELETE" });
    if (res.ok) {
      setHorarios(prev => prev.filter(h => h.id_horario !== id_horario));
    }
  }

  return (
    <main className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">Horarios</h1>
            <p className="text-gray-500 text-sm mt-1">Historial de horarios generados</p>
          </div>
          <div className="flex gap-3">
            <Link href="/dashboard">
              <button className="text-sm text-gray-500 hover:text-gray-700 transition">
                ← Volver
              </button>
            </Link>
            <Link href="/dashboard/horarios/configurar">
              <button className="bg-blue-600 text-white text-sm px-4 py-2 rounded-lg hover:bg-blue-700 transition">
                + Nuevo horario
              </button>
            </Link>
          </div>
        </div>

        {loading ? (
          <p className="text-gray-400 text-sm">Cargando...</p>
        ) : horarios.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
            <p className="text-gray-400">No hay horarios generados todavía.</p>
            <Link href="/dashboard/horarios/configurar">
              <button className="mt-4 bg-blue-600 text-white text-sm px-4 py-2 rounded-lg hover:bg-blue-700 transition">
                Generar el primero
              </button>
            </Link>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 text-gray-600 font-medium">Semana</th>
                  <th className="text-left px-4 py-3 text-gray-600 font-medium">Año</th>
                  <th className="text-left px-4 py-3 text-gray-600 font-medium">Estado</th>
                  <th className="text-left px-4 py-3 text-gray-600 font-medium">Generado</th>
                  <th className="text-left px-4 py-3 text-gray-600 font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {horarios.map((h, i) => (
                  <tr key={h.id_horario} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                    <td className="px-4 py-3 font-medium text-gray-800">Semana {h.semana}</td>
                    <td className="px-4 py-3 text-gray-500">{h.anio}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${h.estado === "PUBLICADO"
                          ? "bg-green-100 text-green-700"
                          : "bg-yellow-100 text-yellow-700"
                        }`}>
                        {h.estado === "PUBLICADO" ? "Publicado" : "Borrador"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-500">
                      {new Date(h.fecha_generacion).toLocaleDateString("es-ES")}
                    </td>
                    <td className="px-4 py-3 flex items-center gap-3">
                      <Link href={`/dashboard/horarios/${h.id_horario}`}>
                        <button className="text-blue-600 hover:underline text-xs">
                          Ver horario
                        </button>
                      </Link>
                      <button
                        onClick={() => handleBorrar(h.id_horario)}
                        className="text-red-400 hover:text-red-600 text-xs transition"
                      >
                        Eliminar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
}