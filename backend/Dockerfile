FROM oven/bun:1.2-debian

WORKDIR /app

# Instalar dependencias primero (layer cache)
COPY package.json bun.lock ./
COPY backend/package.json ./backend/
COPY frontend/package.json ./frontend/

RUN bun install --frozen-lockfile

# Copiar fuente del backend
COPY backend/ ./backend/

WORKDIR /app/backend

EXPOSE 3000

CMD ["bun", "run", "index.ts"]
