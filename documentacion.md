# 🗓️ HorarioLab — Generador Automático de Horarios

> Aplicación web para que gerentes de pequeños negocios generen horarios semanales automáticamente a partir de disponibilidades y restricciones configurables.

---

## 📌 Índice

- [[#Contexto y objetivo]]
- [[#Stack técnico]]
- [[#Arquitectura]]
- [[#Módulos y funcionalidades]]
- [[#Algoritmo de generación]]
- [[#Schema de base de datos]]
- [[#Rutas API]]
- [[#Flujo de usuario]]
- [[#Restricciones y reglas de negocio]]
- [[#Roadmap]]
- [[#Riesgos]]

---

## 🎯 Contexto y objetivo

**Problema real:** Raquel, gerente de Telepizza, tarda mucho en hacer los horarios semanales en Excel porque tiene que cruzar manualmente disponibilidades, turnos, roles y restricciones laborales.

**Solución:** App web donde el gerente configura los parámetros una vez, y con un solo clic genera el horario semanal óptimo respetando todas las reglas.

**Usuario principal (MVP):** Raquel — gerente con ~18 empleados (9-10 repartidores + 8 auxiliares de cocina).

**Usuarios secundarios:** El resto de empleados, que solo pueden consultar el horario publicado.

---

## 🛠️ Stack técnico

| Capa | Tecnología |
|---|---|
| Framework | Next.js 14 (App Router) |
| Frontend | React + Tailwind CSS |
| Backend | Next.js API Routes |
| ORM | Prisma |
| Base de datos | PostgreSQL |
| Autenticación | NextAuth.js |
| Despliegue inicial | Local (después: Vercel + Supabase) |

---

## 🏗️ Arquitectura

```
shiftsync/
├── app/
│   ├── (auth)/
│   │   └── login/
│   ├── (admin)/
│   │   ├── dashboard/
│   │   ├── empleados/
│   │   ├── horarios/
│   │   │   ├── configurar/
│   │   │   └── [id]/
│   │   └── restricciones/
│   └── (empleado)/
│       └── mi-horario/
├── api/
│   ├── auth/
│   ├── empleados/
│   ├── horarios/
│   ├── config-turnos/
│   └── restricciones/
├── lib/
│   ├── prisma.ts
│   ├── algoritmo/
│   │   └── generador.ts       ← núcleo del proyecto
│   └── auth.ts
├── components/
├── prisma/
│   └── schema.prisma
```

---

## 📦 Módulos y funcionalidades

### 👤 Autenticación
- Login con email + contraseña
- Dos roles: `ADMIN` y `EMPLEADO`
- `ADMIN` → acceso total
- `EMPLEADO` → solo ve su horario publicado

### 👷 Gestión de empleados (ADMIN)
- CRUD de empleados
- Asignar rol (`REPARTIDOR`, `AUXILIAR_COCINA`)
- Configurar `horas_min_semana` y `horas_max_semana`
- Gestionar disponibilidad semanal recurrente por empleado (qué días y en qué franja puede trabajar)

### ⚙️ Configuración previa al horario (ADMIN)
Antes de generar, Raquel rellena `ConfigTurno` para esa semana:
- ¿Hay turno de tarde esta semana? (sí/no)
- ¿Cuántos repartidores/auxiliares se necesitan por turno?
- ¿Qué días hay turno de camión? (puede ser 0, 1 o 2 jueves)

### 🗓️ Generación de horario (ADMIN)
- Un botón "Generar horario" lanza el algoritmo
- El resultado se guarda como `BORRADOR`
- Raquel puede revisarlo y ajustarlo manualmente si hace falta
- Cuando está conforme, lo publica (`PUBLICADO`)

### 📅 Consulta de horario (EMPLEADO)
- Vista semanal del horario publicado
- Solo ve sus propios turnos asignados

---

## 🧠 Algoritmo de generación

> ⚠️ Este es el módulo más crítico del proyecto. Implementarlo bien es el 60% del trabajo.

### Inputs
1. Semana y año objetivo
2. `ConfigTurno` de esa semana (turnos activos, empleados necesarios por turno)
3. `Disponibilidad` de cada empleado
4. `Restriccion` de la empresa
5. `horas_min_semana` y `horas_max_semana` de cada empleado

### Lógica de generación (pseudocódigo)

```
Para cada día de la semana:
  Para cada turno activo ese día:
    1. Filtrar empleados disponibles en esa franja horaria
    2. Filtrar por rol requerido (repartidor o auxiliar)
    3. Excluir empleados que ya alcanzaron horas_max_semana
    4. Excluir empleados que ya tienen su día libre asignado
    5. Si es turno de cierre: excluir empleados con MAX_CIERRES_SEMANA ya cubierto
    6. Priorizar empleados con menos horas asignadas esa semana (reparto equitativo)
    7. Asignar hasta cubrir el mínimo requerido

Al finalizar la semana:
  Validar que todos los empleados activos tienen >= horas_min_semana
  Validar que se respetan los días libres mínimos
  Si hay conflictos → marcar advertencias (no bloquear, avisar a Raquel)
```

### Turnos fijos a generar

| Turno | Hora inicio | Hora fin | Días | Notas |
|---|---|---|---|---|
| `MANANA` | 12:30 | 16:30 | Todos | — |
| `TARDE` | 17:00 | 20:00 | Todos | Opcional, 1 semana sí / 1 no. Solo 1 repartidor |
| `NOCHE` | 19:30 / 20:00 | 00:00 / 00:30 | Todos | V y S terminan 00:30. Incluye cierre |
| `CAMION` | 11:00 | 13:00 | Jueves (max 2 veces/semana) | Solo 2 repartidores |

### Regla de cierre
- El turno `NOCHE` es el turno de cierre
- Debe haber exactamente **1 repartidor** y **1 auxiliar** asignados al cierre
- Ningún empleado puede tener más de **1 cierre por semana** (`MAX_CIERRES_SEMANA = 1`)

---

## 🗄️ Schema de base de datos

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model Usuario {
  id_usuario Int        @id @default(autoincrement())
  email      String     @unique
  password   String
  rol        RolUsuario @default(EMPLEADO)
  created_at DateTime   @default(now())
  activo     Boolean    @default(true)
  empleado   Empleado?
}

enum RolUsuario {
  ADMIN
  EMPLEADO
}

model Empresa {
  id_empresa     Int           @id @default(autoincrement())
  nombre         String
  cif            String        @unique
  direccion      String
  email_contacto String
  created_at     DateTime      @default(now())
  empleados      Empleado[]
  horarios       Horario[]
  restricciones  Restriccion[]
  config_turnos  ConfigTurno[]
}

model Empleado {
  id_empleado      Int               @id @default(autoincrement())
  nombre           String
  apellidos        String
  telefono         String?
  rol              RolEmpleado
  horas_max_semana Int
  horas_min_semana Int
  activo           Boolean           @default(true)
  id_empresa       Int
  id_usuario       Int               @unique
  empresa          Empresa           @relation(fields: [id_empresa], references: [id_empresa])
  usuario          Usuario           @relation(fields: [id_usuario], references: [id_usuario])
  disponibilidades Disponibilidad[]
  asignaciones     AsignacionTurno[]
}

enum RolEmpleado {
  REPARTIDOR
  AUXILIAR_COCINA
  GERENTE
}

model Disponibilidad {
  id_disponibilidad Int      @id @default(autoincrement())
  dia_semana        Int      // 0=Lunes … 6=Domingo
  hora_inicio       String   // "HH:MM"
  hora_fin          String   // "HH:MM"
  id_empleado       Int
  empleado          Empleado @relation(fields: [id_empleado], references: [id_empleado])
}

model ConfigTurno {
  id_config        Int       @id @default(autoincrement())
  semana           Int
  anio             Int
  tipo_turno       TipoTurno
  activo           Boolean   @default(true)
  min_repartidores Int?
  min_auxiliares   Int?
  dias_camion      String?   // "jueves" o "jueves,martes" — refactorizar si crece
  id_empresa       Int
  empresa          Empresa   @relation(fields: [id_empresa], references: [id_empresa])

  @@unique([semana, anio, tipo_turno, id_empresa])
}

enum TipoTurno {
  MANANA
  TARDE
  NOCHE
  CAMION
}

model Horario {
  id_horario       Int           @id @default(autoincrement())
  semana           Int
  anio             Int
  estado           EstadoHorario @default(BORRADOR)
  fecha_generacion DateTime      @default(now())
  id_empresa       Int
  empresa          Empresa       @relation(fields: [id_empresa], references: [id_empresa])
  turnos           Turno[]

  @@unique([semana, anio, id_empresa])
}

enum EstadoHorario {
  BORRADOR
  PUBLICADO
}

model Turno {
  id_turno     Int             @id @default(autoincrement())
  fecha        DateTime
  hora_inicio  String
  hora_fin     String
  tipo         TipoTurno
  es_cierre    Boolean         @default(false)
  id_horario   Int
  horario      Horario         @relation(fields: [id_horario], references: [id_horario])
  asignaciones AsignacionTurno[]
}

model AsignacionTurno {
  id_asignacion Int      @id @default(autoincrement())
  id_turno      Int
  id_empleado   Int
  turno         Turno    @relation(fields: [id_turno], references: [id_turno])
  empleado      Empleado @relation(fields: [id_empleado], references: [id_empleado])

  @@unique([id_turno, id_empleado])
}

model Restriccion {
  id_restriccion Int             @id @default(autoincrement())
  tipo           TipoRestriccion
  activa         Boolean         @default(true)
  valor_int      Int?
  rol_empleado   RolEmpleado?
  id_empresa     Int
  empresa        Empresa         @relation(fields: [id_empresa], references: [id_empresa])
}

enum TipoRestriccion {
  DIAS_LIBRES_SEMANA    // valor_int = nº días libres mínimos
  MIN_EMPLEADOS_TURNO   // valor_int = mínimo, rol_empleado = a quién aplica
  MAX_CIERRES_SEMANA    // valor_int = 1
}
```

---

## 🌐 Rutas API

| Método | Ruta | Descripción | Rol |
|---|---|---|---|
| POST | `/api/auth/login` | Login | Todos |
| GET | `/api/empleados` | Listar empleados | ADMIN |
| POST | `/api/empleados` | Crear empleado | ADMIN |
| PUT | `/api/empleados/[id]` | Editar empleado | ADMIN |
| GET | `/api/empleados/[id]/disponibilidad` | Ver disponibilidad | ADMIN |
| PUT | `/api/empleados/[id]/disponibilidad` | Editar disponibilidad | ADMIN |
| GET | `/api/horarios` | Listar horarios | ADMIN |
| POST | `/api/horarios/configurar` | Guardar ConfigTurno | ADMIN |
| POST | `/api/horarios/generar` | Lanzar algoritmo | ADMIN |
| PUT | `/api/horarios/[id]/publicar` | Publicar horario | ADMIN |
| GET | `/api/horarios/[id]` | Ver horario completo | ADMIN |
| GET | `/api/mi-horario` | Ver horario propio | EMPLEADO |
| GET | `/api/restricciones` | Listar restricciones | ADMIN |
| PUT | `/api/restricciones/[id]` | Editar restricción | ADMIN |

---

## 🔄 Flujo de usuario (ADMIN)

```
Login
  └─► Dashboard
        └─► Configurar semana
              ├─ ¿Hay turno de tarde? (toggle)
              ├─ ¿Hay camión? ¿Qué días?
              └─ ¿Cuántos empleados por turno?
                    └─► Generar horario
                          └─► Revisar borrador
                                ├─ Ajustes manuales (opcional)
                                └─► Publicar
                                      └─► Empleados ven su horario
```

---

## 🚫 Restricciones y reglas de negocio

| Restricción | Dónde se gestiona | Notas |
|---|---|---|
| Días libres mínimos por semana | `Restriccion.DIAS_LIBRES_SEMANA` | Aplicada por el algoritmo |
| Mínimo empleados por turno y rol | `Restriccion.MIN_EMPLEADOS_TURNO` | Configurable por rol |
| Máximo 1 cierre por semana | `Restriccion.MAX_CIERRES_SEMANA` | Turno NOCHE = cierre |
| Horas máximas semanales | `Empleado.horas_max_semana` | Por empleado |
| Horas mínimas semanales | `Empleado.horas_min_semana` | Por empleado |
| Turno de tarde opcional | `ConfigTurno.activo` | Raquel lo marca cada semana |
| Camión solo jueves, max 2 días | `ConfigTurno.dias_camion` | Solo 2 repartidores |
| Cierre: 1 repartidor + 1 auxiliar | Lógica del algoritmo | Hard-coded en `generador.ts` |

---

## 🗺️ Roadmap

### 🔴 Fase 1 — MVP local (para Raquel)
- [ ] Setup Next.js + Prisma + PostgreSQL
- [ ] Auth con NextAuth (login, roles)
- [ ] CRUD empleados + disponibilidad
- [ ] Pantalla de configuración semanal
- [ ] Algoritmo de generación básico
- [ ] Vista de horario generado (borrador)
- [ ] Publicación y vista empleado

### 🟡 Fase 2 — Pulido y entrega TFG
- [ ] Ajustes manuales sobre el borrador
- [ ] Validaciones y advertencias del algoritmo
- [ ] Diseño UI cuidado (Tailwind)
- [ ] Tests básicos del algoritmo
- [ ] Documentación técnica para TFG

### 🟢 Fase 3 — Comercialización (si procede)
- [ ] Multi-empresa (el schema ya lo soporta)
- [ ] Despliegue cloud (Vercel + Supabase)
- [ ] Sistema de suscripción / pago
- [ ] Soporte para más sectores y tipos de turno

---

## ⚠️ Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| El algoritmo no cubre todos los casos edge | Alta | Alto | Permitir ajuste manual siempre |
| Disponibilidades insuficientes para cubrir turnos | Media | Alto | El algoritmo avisa pero no bloquea |
| `dias_camion` como String se vuelve inmanejable | Baja | Medio | Refactorizar a tabla `DiaCamion` si hace falta |
| Raquel cambia las reglas del negocio | Media | Medio | Restricciones configurables, no hard-coded |
| Scope creep antes del TFG | Alta | Medio | Ceñirse a Fase 1 antes de añadir features |