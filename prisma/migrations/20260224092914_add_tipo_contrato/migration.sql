-- CreateEnum
CREATE TYPE "TipoContrato" AS ENUM ('CONTRATO_50H', 'CONTRATO_35H');

-- AlterTable
ALTER TABLE "Empleado" ADD COLUMN     "tipo_contrato" "TipoContrato" NOT NULL DEFAULT 'CONTRATO_50H';
