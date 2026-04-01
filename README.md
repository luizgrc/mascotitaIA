# 🐾 MascotitaIA

> Plataforma con inteligencia artificial para encontrar mascotas perdidas.

**Demo en vivo →** https://vps23913.cubepath.net

---

## 🧠 ¿Qué es?

MascotitaIA conecta mascotas perdidas con avistamientos reportados por la comunidad usando IA. Los dueños suben una foto de su mascota, la comunidad reporta animales vistos en la calle, y el sistema calcula automáticamente el porcentaje de coincidencia entre ellos.

---

## ✨ Funcionalidades

- 📸 **Validación de imagen con IA** — Gemini analiza la foto y verifica que sea una mascota real antes de aceptarla
- 🔍 **Búsqueda por texto o imagen** — Encuentra mascotas por descripción escrita o subiendo una foto
- 🤖 **Matching inteligente** — Score de coincidencia calculado con embeddings semánticos (70%) y atributos estructurales como especie, raza, color y tamaño (30%)
- ⚡ **Análisis en tiempo real** — Streaming SSE, la descripción de la IA aparece token a token
- 🐕 **Soporte para perros y gatos**

---

## 🧰 Stack

| Capa | Tecnología |
|------|-----------|
| Backend | Bun + Hono |
| Frontend | Next.js 16 + Tailwind CSS |
| Base de datos | MySQL 8 |
| IA | Google Gemini + text-embedding-004 |
| Storage | Cloudflare R2 |
| Deploy | Docker + Nginx + CubePath VPS |

---

## 🚀 Correr localmente

### Requisitos
- [Bun](https://bun.sh) >= 1.2
- MySQL 8
- Cuenta en [Google AI Studio](https://aistudio.google.com) (Gemini API Key)
- Bucket en Cloudflare R2

### Instalación

```bash
# Clonar el repo
git clone https://github.com/luizgrc/mascotitaIA.git
cd mascotitaIA

# Instalar dependencias
bun install

# Configurar variables de entorno
cp .env.example backend/.env
# Editar backend/.env con tus credenciales
```

### Variables de entorno

```env
# Base de datos
DB_HOST=localhost
DB_PORT=3306
DB_USER=tu_usuario
DB_PASSWORD=tu_password
DB_NAME=mascotita

# Cloudflare R2
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET_NAME=
R2_PUBLIC_URL=

# IA (al menos una requerida)
GEMINI_API_KEY=
OPENROUTER_API_KEY=

# Backend
PORT=3000
CORS_ORIGIN=http://localhost:3001
```

### Inicializar la base de datos

Requiere tener MySQL corriendo. Este comando **elimina y recrea** la base de datos desde el schema:

```bash
bun run updatedb
```

> Si usás Docker (`docker compose up`), este paso no es necesario — el schema se aplica automáticamente al levantar el contenedor de MySQL.

### Levantar el proyecto

```bash
# Backend y frontend en paralelo
bun run dev
```

- Frontend: http://localhost:3001
- Backend: http://localhost:3000

---

## 🐳 Deploy con Docker

```bash
cp .env.example .env
# Editar .env con las variables de producción

docker compose up -d --build
```

Servicios levantados:
- MySQL en red interna
- Backend en puerto 3000
- Frontend en puerto 3001

---

## 🗂️ Estructura

```
mascotitaIA/
├── backend/
│   ├── src/
│   │   ├── controllers/     # Lógica de cada endpoint
│   │   ├── services/        # IA, matching, storage, DB
│   │   ├── routes/          # Definición de rutas
│   │   ├── schemas/         # Validación con Zod
│   │   ├── db/              # Conexión y schema SQL
│   │   └── errors/          # Manejo de errores
│   └── index.ts             # Entry point
├── frontend/
│   └── src/
│       ├── app/             # Páginas Next.js
│       ├── components/      # Componentes React
│       └── lib/             # API client
├── docker-compose.yml
└── .env.example
```

---

## 📡 API

| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/health` | Estado del servidor |
| POST | `/api/validate-image` | Valida una imagen con IA (SSE) |
| GET | `/api/lost-pets` | Lista mascotas perdidas |
| POST | `/api/lost-pets` | Reportar mascota perdida |
| POST | `/api/sightings/analyze` | Analiza imagen y busca matches (SSE) |
| POST | `/api/sightings` | Reportar avistamiento |
| GET | `/api/matches/:lostPetId` | Matches de una mascota perdida |

---

## 🏆 Hackathon

Proyecto desarrollado para la **Hackathon CubePath 2026**.

---

*🐾 Porque cada mascota merece volver a casa*
