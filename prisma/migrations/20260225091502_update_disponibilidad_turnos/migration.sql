/*
  Warnings:

  - You are about to drop the column `hora_fin` on the `Disponibilidad` table. All the data in the column will be lost.
  - You are about to drop the column `hora_inicio` on the `Disponibilidad` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[dia_semana,turno,id_empleado]` on the table `Disponibilidad` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `turno` to the `Disponibilidad` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Disponibilidad" DROP COLUMN "hora_fin",
DROP COLUMN "hora_inicio",
ADD COLUMN     "turno" "TipoTurno" NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Disponibilidad_dia_semana_turno_id_empleado_key" ON "Disponibilidad"("dia_semana", "turno", "id_empleado");
