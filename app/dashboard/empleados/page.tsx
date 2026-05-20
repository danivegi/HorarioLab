"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface Empleado {
  id_empleado: number;
  nombre: string;
  apellidos: string;
  telefono: string | null;
  rol: string;
  horas_min_semana: number;
  horas_max_semana: number;
  activo: boolean;
  usuario: {
    email: string;
    rol: string;
  };
}

export default function EmpleadosPage() {
  const [empleados, setEmpleados] = useState<Empleado[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/empleados")
      .then((res) => res.json())
      .then((data) => {
        setEmpleados(data);
        setLoading(false);
      });
  }, []);

  const rolLabel: Record<string, string> = {
    REPARTIDOR: "Repartidor",
    AUXILIAR_COCINA: "Auxiliar de cocina",
    GERENTE: "Gerente",
  };

  return (
    <main className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">Empleados</h1>
            <p className="text-gray-500 text-sm mt-1">
              Gestiona tu plantilla
            </p>
          </div>
          <div className="flex gap-3">
            <Link href="/dashboard">
              <button className="text-sm text-gray-500 hover:text-gray-700 transition">
                ← Volver
              </button>
            </Link>
            <Link href="/dashboard/empleados/nuevo">
              <button className="bg-blue-600 text-white text-sm px-4 py-2 rounded-lg hover:bg-blue-700 transition">
                + Nuevo empleado
              </button>
            </Link>
          </div>
        </div>

        {loading ? (
          <p className="text-gray-400 text-sm">Cargando...</p>
        ) : empleados.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
            <p className="text-gray-400">No hay empleados todavía.</p>
            <Link href="/dashboard/empleados/nuevo">
              <button className="mt-4 bg-blue-600 text-white text-sm px-4 py-2 rounded-lg hover:bg-blue-700 transition">
                Crear el primero
              </button>
            </Link>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 text-gray-600 font-medium">Nombre</th>
                  <th className="text-left px-4 py-3 text-gray-600 font-medium">Email</th>
                  <th className="text-left px-4 py-3 text-gray-600 font-medium">Rol</th>
                  <th className="text-left px-4 py-3 text-gray-600 font-medium">Horas/semana</th>
                  <th className="text-left px-4 py-3 text-gray-600 font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {empleados.map((emp, i) => (
                  <tr
                    key={emp.id_empleado}
                    className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}
                  >
                    <td className="px-4 py-3 font-medium text-gray-800">
                      {emp.nombre} {emp.apellidos}
                    </td>
                    <td className="px-4 py-3 text-gray-500">{emp.usuario.email}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        emp.rol === "REPARTIDOR"
                          ? "bg-blue-100 text-blue-700"
                          : emp.rol === "AUXILIAR_COCINA"
                          ? "bg-orange-100 text-orange-700"
                          : "bg-purple-100 text-purple-700"
                      }`}>
                        {rolLabel[emp.rol]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-500">
                      {emp.horas_min_semana}h — {emp.horas_max_semana}h
                    </td>
                    <td className="px-4 py-3 flex gap-2">
                      <Link href={`/dashboard/empleados/${emp.id_empleado}`}>
                        <button className="text-blue-600 hover:underline text-xs">
                          Editar
                        </button>
                      </Link>
                      <Link href={`/dashboard/empleados/${emp.id_empleado}/disponibilidad`}>
                        <button className="text-gray-500 hover:underline text-xs">
                          Disponibilidad
                        </button>
                      </Link>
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