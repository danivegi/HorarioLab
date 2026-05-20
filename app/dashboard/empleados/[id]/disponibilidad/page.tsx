"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const TURNOS = ["MANANA", "TARDE", "NOCHE"] as const;
const TURNO_LABEL: Record<string, string> = {
  MANANA: "Mañana",
  TARDE: "Tarde",
  NOCHE: "Noche",
};

type Turno = typeof TURNOS[number];

interface Disponibilidad {
  dia_semana: number;
  turno: Turno;
}

export default function DisponibilidadPage() {
  const params = useParams();
  const id = params.id as string;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [disponibilidades, setDisponibilidades] = useState<Disponibilidad[]>([]);

  useEffect(() => {
    fetch(`/api/empleados/${id}/disponibilidad`)
      .then((res) => res.json())
      .then((data) => {
        setDisponibilidades(data.map((d: Disponibilidad) => ({
          dia_semana: d.dia_semana,
          turno: d.turno,
        })));
        setLoading(false);
      });
  }, [id]);

  function isActivo(dia: number, turno: Turno) {
    return disponibilidades.some(
      (d) => d.dia_semana === dia && d.turno === turno
    );
  }

  function toggleTurno(dia: number, turno: Turno) {
    if (isActivo(dia, turno)) {
      setDisponibilidades(
        disponibilidades.filter(
          (d) => !(d.dia_semana === dia && d.turno === turno)
        )
      );
    } else {
      setDisponibilidades([...disponibilidades, { dia_semana: dia, turno }]);
    }
  }

  function toggleDiaCompleto(dia: number) {
  const todosActivos = TURNOS.every((t) => isActivo(dia, t));

  if (todosActivos) {
    setDisponibilidades(
      disponibilidades.filter((d) => d.dia_semana !== dia)
    );
  } else {
    const nuevas = TURNOS
      .filter((t) => !isActivo(dia, t))
      .map((t) => ({ dia_semana: dia, turno: t }));
    setDisponibilidades([...disponibilidades, ...nuevas]);
  }
}

  async function handleGuardar() {
    setSaving(true);
    setSaved(false);

    await fetch(`/api/empleados/${id}/disponibilidad`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ disponibilidades }),
    });

    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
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
            <h1 className="text-2xl font-bold text-gray-800">Disponibilidad</h1>
            <p className="text-gray-500 text-sm mt-1">
              Marca los turnos que puede trabajar cada día
            </p>
          </div>
          <Link href="/dashboard/empleados">
            <button className="text-sm text-gray-500 hover:text-gray-700 transition">
              ← Volver
            </button>
          </Link>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-6 flex flex-col gap-3">
          {DIAS.map((dia, index) => (
            <div key={index} className="flex items-center gap-3">
              <span className="w-24 text-sm font-medium text-gray-700">{dia}</span>
              <div className="flex gap-2 flex-1">
                {TURNOS.map((turno) => (
                  <button
                    key={turno}
                    onClick={() => toggleTurno(index, turno)}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition ${isActivo(index, turno)
                        ? turno === "MANANA"
                          ? "bg-yellow-400 text-yellow-900"
                          : turno === "TARDE"
                            ? "bg-orange-400 text-orange-900"
                            : "bg-indigo-500 text-white"
                        : "bg-gray-100 text-gray-400 hover:bg-gray-200"
                      }`}
                  >
                    {TURNO_LABEL[turno]}
                  </button>
                ))}
              </div>
              <button
                onClick={() => toggleDiaCompleto(index)}
                className={`text-xs px-2 py-1.5 rounded-lg font-medium transition ${TURNOS.every((t) => isActivo(index, t))
                    ? "bg-green-500 text-white"
                    : "bg-gray-100 text-gray-400 hover:bg-gray-200"
                  }`}
              >
                Todo
              </button>
            </div>
          ))}

          <div className="pt-2">
            <button
              onClick={handleGuardar}
              disabled={saving}
              className="w-full bg-blue-600 text-white rounded-lg py-2 text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition"
            >
              {saving ? "Guardando..." : "Guardar disponibilidad"}
            </button>
            {saved && (
              <p className="text-green-600 text-sm text-center mt-2">
                ✅ Disponibilidad guardada correctamente
              </p>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}