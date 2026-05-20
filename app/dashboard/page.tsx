import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);

  if (!session) redirect("/login");

  return (
    <main className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-800">HorarioLab</h1>
          <p className="text-gray-500 mt-1">
            Bienvenido, {session.user.email}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link href="/dashboard/empleados">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition cursor-pointer">
              <div className="text-3xl mb-3">👷</div>
              <h2 className="text-lg font-semibold text-gray-800">Empleados</h2>
              <p className="text-sm text-gray-500 mt-1">
                Gestiona tu plantilla y disponibilidades
              </p>
            </div>
          </Link>

          <Link href="/dashboard/horarios">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition cursor-pointer">
              <div className="text-3xl mb-3">🗓️</div>
              <h2 className="text-lg font-semibold text-gray-800">Horarios</h2>
              <p className="text-sm text-gray-500 mt-1">
                Genera y publica el horario semanal
              </p>
            </div>
          </Link>

          <Link href="/dashboard/restricciones">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition cursor-pointer">
              <div className="text-3xl mb-3">⚙️</div>
              <h2 className="text-lg font-semibold text-gray-800">Restricciones</h2>
              <p className="text-sm text-gray-500 mt-1">
                Configura las reglas de negocio
              </p>
            </div>
          </Link>
        </div>
      </div>
    </main>
  );
}