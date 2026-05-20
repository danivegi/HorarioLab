"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function NuevoEmpleadoPage() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const [form, setForm] = useState({
        nombre: "",
        apellidos: "",
        telefono: "",
        rol: "REPARTIDOR",
        tipo_contrato: "CONTRATO_50H",
        horas_min_semana: 10,
        horas_max_semana: 21,
        email: "",
        password: "",
    });

    function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
        const { name, value } = e.target;

        if (name === "tipo_contrato") {
            setForm({
                ...form,
                tipo_contrato: value,
                horas_min_semana: value === "CONTRATO_50H" ? 10 : 6,
                horas_max_semana: value === "CONTRATO_50H" ? 21 : 12,
            });
            return;
        }

        setForm({
            ...form,
            [name]: value,
        });
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setLoading(true);
        setError("");

        const res = await fetch("/api/empleados", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                ...form,
                horas_min_semana: parseInt(String(form.horas_min_semana)),
                horas_max_semana: parseInt(String(form.horas_max_semana)),
                id_empresa: 1, // provisional hasta implementar multi-empresa
            }),
        });

        if (!res.ok) {
            const data = await res.json();
            setError(data.error || "Error al crear el empleado");
            setLoading(false);
            return;
        }

        router.push("/dashboard/empleados");
    }

    return (
        <main className="min-h-screen bg-gray-50 p-8">
            <div className="max-w-xl mx-auto">
                <div className="flex items-center justify-between mb-8">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-800">Nuevo empleado</h1>
                        <p className="text-gray-500 text-sm mt-1">Rellena los datos del empleado</p>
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

                    <hr className="border-gray-200" />

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Email de acceso</label>
                        <input
                            name="email"
                            type="email"
                            value={form.email}
                            onChange={handleChange}
                            required
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Contraseña inicial</label>
                        <input
                            name="password"
                            type="password"
                            value={form.password}
                            onChange={handleChange}
                            required
                            minLength={6}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>

                    {error && <p className="text-red-500 text-sm">{error}</p>}

                    <button
                        type="submit"
                        disabled={loading}
                        className="bg-blue-600 text-white rounded-lg py-2 text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition"
                    >
                        {loading ? "Creando..." : "Crear empleado"}
                    </button>
                </form>
            </div>
        </main>
    );
}