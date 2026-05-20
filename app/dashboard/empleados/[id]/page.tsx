"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";

interface EmpleadoForm {
  nombre: string;
  apellidos: string;
  telefono: string;
  rol: string;
  tipo_contrato: string;
  horas_min_semana: number;
  horas_max_semana: number;
  activo: boolean;
}

export default function EditarEmpleadoPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState<EmpleadoForm>({
    nombre: "",
    apellidos: "",
    telefono: "",
    rol: "REPARTIDOR",
    tipo_contrato: "CONTRATO_50H",
    horas_min_semana: 20,
    horas_max_semana: 40,
    activo: true,
  });

  useEffect(() => {
  console.log("ID:", id);
  fetch(`/api/empleados/${id}`)
    .then((res) => res.json())
    .then((data) => {
      console.log("Datos empleado:", data);
      if (data && !Array.isArray(data)) {
        setForm({
          nombre: data.nombre,
          apellidos: data.apellidos,
          telefono: data.telefono || "",
          rol: data.rol,
          tipo_contrato: data.tipo_contrato,
          horas_min_semana: data.horas_min_semana,
          horas_max_semana: data.horas_max_semana,
          activo: data.activo,
        });
      }
      setLoading(false);
    });
}, [id]);

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    const { name, value, type } = e.target;
    setForm({
      ...form,
      [name]: type === "checkbox"
        ? (e.target as HTMLInputElement).checked
        : value,
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");

    const res = await fetch(`/api/empleados/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        horas_min_semana: parseInt(String(form.horas_min_semana)),
        horas_max_semana: parseInt(String(form.horas_max_semana)),
      }),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Error al guardar los cambios");
      setSaving(false);
      return;
    }

    router.push("/dashboard/empleados");
  }

  async function handleDelete() {
    if (!confirm("¿Seguro que quieres desactivar este empleado?")) return;
    await fetch(`/api/empleados/${id}`, { method: "DELETE" });
    router.push("/dashboard/empleados");
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-gray-50 p-8">
        <p className="text-gray-400 text-sm">Cargando...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">Editar empleado</h1>
            <p className="text-gray-500 text-sm mt-1">{form.nombre} {form.apellidos}</p>
          </div>
          <Link href="/dashboard/empleados">
            <button className="text-sm text-gray-500 hover:text-gray-700 transition">
              ← Volver
            </button>
          </Link>
        </div>

        <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 p-6 flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nombre</label>
              <input
                name="nombre"
                value={form.nombre}
                onChange={handleChange}
                required
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Apellidos</label>
              <input
                name="apellidos"
                value={form.apellidos}
                onChange={handleChange}
                required
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Teléfono (opcional)</label>
            <input
              name="telefono"
              value={form.telefono}
              onChange={handleChange}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Rol</label>
            <select
              name="rol"
              value={form.rol}
              onChange={handleChange}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="REPARTIDOR">Repartidor</option>
              <option value="AUXILIAR_COCINA">Auxiliar de cocina</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Tipo de contrato</label>
            <select
              name="tipo_contrato"
              value={form.tipo_contrato}
              onChange={handleChange}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="CONTRATO_50H">50h mensuales (2 días libres/semana)</option>
              <option value="CONTRATO_35H">35h mensuales (3 días libres/semana)</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Horas mín/semana</label>
              <input
                name="horas_min_semana"
                type="number"
                value={form.horas_min_semana}
                onChange={handleChange}
                required
                min={0}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Horas máx/semana</label>
              <input
                name="horas_max_semana"
                type="number"
                value={form.horas_max_semana}
                onChange={handleChange}
                required
                min={0}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              name="activo"
              id="activo"
              checked={form.activo}
              onChange={handleChange}
              className="rounded"
            />
            <label htmlFor="activo" className="text-sm text-gray-700">Empleado activo</label>
          </div>

          {error && <p className="text-red-500 text-sm">{error}</p>}

          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 bg-blue-600 text-white rounded-lg py-2 text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition"
            >
              {saving ? "Guardando..." : "Guardar cambios"}
            </button>
            <button
              type="button"
              onClick={handleDelete}
              className="px-4 bg-red-50 text-red-600 border border-red-200 rounded-lg py-2 text-sm font-medium hover:bg-red-100 transition"
            >
              Desactivar
            </button>
          </div>
        </form>

        <div className="mt-4">
          <Link href={`/dashboard/empleados/${id}/disponibilidad`}>
            <button className="w-full bg-white border border-gray-200 rounded-xl py-3 text-sm text-gray-600 hover:bg-gray-50 transition">
              📅 Gestionar disponibilidad →
            </button>
          </Link>
        </div>
      </div>
    </main>
  );
}