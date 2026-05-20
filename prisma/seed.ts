import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  // Crear empresa
  const empresa = await prisma.empresa.upsert({
    where: { cif: "B12345678" },
    update: {},
    create: {
      nombre: "Telepizza Test",
      cif: "B12345678",
      direccion: "Calle Test 1",
      email_contacto: "test@telepizza.com",
    },
  });

  // Crear usuario admin
  const passwordHash = await bcrypt.hash("admin123", 10);

  const usuario = await prisma.usuario.upsert({
    where: { email: "admin@horariolab.com" },
    update: {},
    create: {
      email: "admin@horariolab.com",
      password: passwordHash,
      rol: "ADMIN",
    },
  });

  // Crear empleado vinculado al usuario admin
  await prisma.empleado.upsert({
    where: { id_usuario: usuario.id_usuario },
    update: {},
    create: {
      nombre: "Dani",
      apellidos: "Admin",
      rol: "GERENTE",
      horas_min_semana: 0,
      horas_max_semana: 40,
      id_empresa: empresa.id_empresa,
      id_usuario: usuario.id_usuario,
    },
  });

  console.log("✅ Seed completado");
  console.log("📧 Email: admin@horariolab.com");
  console.log("🔑 Contraseña: admin123");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });