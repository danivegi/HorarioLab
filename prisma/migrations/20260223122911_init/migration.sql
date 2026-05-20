-- CreateEnum
CREATE TYPE "RolUsuario" AS ENUM ('ADMIN', 'EMPLEADO');

-- CreateEnum
CREATE TYPE "RolEmpleado" AS ENUM ('REPARTIDOR', 'AUXILIAR_COCINA', 'GERENTE');

-- CreateEnum
CREATE TYPE "TipoTurno" AS ENUM ('MANANA', 'TARDE', 'NOCHE', 'CAMION');

-- CreateEnum
CREATE TYPE "EstadoHorario" AS ENUM ('BORRADOR', 'PUBLICADO');

-- CreateEnum
CREATE TYPE "TipoRestriccion" AS ENUM ('DIAS_LIBRES_SEMANA', 'MIN_EMPLEADOS_TURNO', 'MAX_CIERRES_SEMANA');

-- CreateTable
CREATE TABLE "Usuario" (
    "id_usuario" SERIAL NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "rol" "RolUsuario" NOT NULL DEFAULT 'EMPLEADO',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Usuario_pkey" PRIMARY KEY ("id_usuario")
);

-- CreateTable
CREATE TABLE "Empresa" (
    "id_empresa" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "cif" TEXT NOT NULL,
    "direccion" TEXT NOT NULL,
    "email_contacto" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Empresa_pkey" PRIMARY KEY ("id_empresa")
);

-- CreateTable
CREATE TABLE "Empleado" (
    "id_empleado" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "apellidos" TEXT NOT NULL,
    "telefono" TEXT,
    "rol" "RolEmpleado" NOT NULL,
    "horas_max_semana" INTEGER NOT NULL,
    "horas_min_semana" INTEGER NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "id_empresa" INTEGER NOT NULL,
    "id_usuario" INTEGER NOT NULL,

    CONSTRAINT "Empleado_pkey" PRIMARY KEY ("id_empleado")
);

-- CreateTable
CREATE TABLE "Disponibilidad" (
    "id_disponibilidad" SERIAL NOT NULL,
    "dia_semana" INTEGER NOT NULL,
    "hora_inicio" TEXT NOT NULL,
    "hora_fin" TEXT NOT NULL,
    "id_empleado" INTEGER NOT NULL,

    CONSTRAINT "Disponibilidad_pkey" PRIMARY KEY ("id_disponibilidad")
);

-- CreateTable
CREATE TABLE "ConfigTurno" (
    "id_config" SERIAL NOT NULL,
    "semana" INTEGER NOT NULL,
    "anio" INTEGER NOT NULL,
    "tipo_turno" "TipoTurno" NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "min_repartidores" INTEGER,
    "min_auxiliares" INTEGER,
    "dias_camion" TEXT,
    "id_empresa" INTEGER NOT NULL,

    CONSTRAINT "ConfigTurno_pkey" PRIMARY KEY ("id_config")
);

-- CreateTable
CREATE TABLE "Horario" (
    "id_horario" SERIAL NOT NULL,
    "semana" INTEGER NOT NULL,
    "anio" INTEGER NOT NULL,
    "estado" "EstadoHorario" NOT NULL DEFAULT 'BORRADOR',
    "fecha_generacion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "id_empresa" INTEGER NOT NULL,

    CONSTRAINT "Horario_pkey" PRIMARY KEY ("id_horario")
);

-- CreateTable
CREATE TABLE "Turno" (
    "id_turno" SERIAL NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "hora_inicio" TEXT NOT NULL,
    "hora_fin" TEXT NOT NULL,
    "tipo" "TipoTurno" NOT NULL,
    "es_cierre" BOOLEAN NOT NULL DEFAULT false,
    "id_horario" INTEGER NOT NULL,

    CONSTRAINT "Turno_pkey" PRIMARY KEY ("id_turno")
);

-- CreateTable
CREATE TABLE "AsignacionTurno" (
    "id_asignacion" SERIAL NOT NULL,
    "id_turno" INTEGER NOT NULL,
    "id_empleado" INTEGER NOT NULL,

    CONSTRAINT "AsignacionTurno_pkey" PRIMARY KEY ("id_asignacion")
);

-- CreateTable
CREATE TABLE "Restriccion" (
    "id_restriccion" SERIAL NOT NULL,
    "tipo" "TipoRestriccion" NOT NULL,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "valor_int" INTEGER,
    "rol_empleado" "RolEmpleado",
    "id_empresa" INTEGER NOT NULL,

    CONSTRAINT "Restriccion_pkey" PRIMARY KEY ("id_restriccion")
);

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_email_key" ON "Usuario"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Empresa_cif_key" ON "Empresa"("cif");

-- CreateIndex
CREATE UNIQUE INDEX "Empleado_id_usuario_key" ON "Empleado"("id_usuario");

-- CreateIndex
CREATE UNIQUE INDEX "ConfigTurno_semana_anio_tipo_turno_id_empresa_key" ON "ConfigTurno"("semana", "anio", "tipo_turno", "id_empresa");

-- CreateIndex
CREATE UNIQUE INDEX "Horario_semana_anio_id_empresa_key" ON "Horario"("semana", "anio", "id_empresa");

-- CreateIndex
CREATE UNIQUE INDEX "AsignacionTurno_id_turno_id_empleado_key" ON "AsignacionTurno"("id_turno", "id_empleado");

-- AddForeignKey
ALTER TABLE "Empleado" ADD CONSTRAINT "Empleado_id_empresa_fkey" FOREIGN KEY ("id_empresa") REFERENCES "Empresa"("id_empresa") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Empleado" ADD CONSTRAINT "Empleado_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "Usuario"("id_usuario") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Disponibilidad" ADD CONSTRAINT "Disponibilidad_id_empleado_fkey" FOREIGN KEY ("id_empleado") REFERENCES "Empleado"("id_empleado") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConfigTurno" ADD CONSTRAINT "ConfigTurno_id_empresa_fkey" FOREIGN KEY ("id_empresa") REFERENCES "Empresa"("id_empresa") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Horario" ADD CONSTRAINT "Horario_id_empresa_fkey" FOREIGN KEY ("id_empresa") REFERENCES "Empresa"("id_empresa") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Turno" ADD CONSTRAINT "Turno_id_horario_fkey" FOREIGN KEY ("id_horario") REFERENCES "Horario"("id_horario") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AsignacionTurno" ADD CONSTRAINT "AsignacionTurno_id_turno_fkey" FOREIGN KEY ("id_turno") REFERENCES "Turno"("id_turno") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AsignacionTurno" ADD CONSTRAINT "AsignacionTurno_id_empleado_fkey" FOREIGN KEY ("id_empleado") REFERENCES "Empleado"("id_empleado") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Restriccion" ADD CONSTRAINT "Restriccion_id_empresa_fkey" FOREIGN KEY ("id_empresa") REFERENCES "Empresa"("id_empresa") ON DELETE RESTRICT ON UPDATE CASCADE;
