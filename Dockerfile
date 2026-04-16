# ============================================
# Dockerfile for Questionair QR (Next.js + PostgreSQL)
# Build Mode: Multi-Stage (deps → builder → runner)
# Output: Next.js Standalone
# ============================================

# ─────────────────────────────────────────
# Stage 1: Dependencies
# - ติดตั้ง node modules ทั้งหมดเพื่อใช้ build
# ─────────────────────────────────────────
FROM node:20-alpine AS deps
# ติดตั้ง packages ที่ Prisma และ Next.js ต้องการ
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app

# Copy เฉพาะไฟล์ lock เพื่อ cache layer ได้ดี
COPY package.json package-lock.json* yarn.lock* pnpm-lock.yaml* ./

# ติดตั้ง dependencies ตาม lock file ที่มี
RUN \
  if [ -f yarn.lock ]; then yarn --frozen-lockfile; \
  elif [ -f package-lock.json ]; then npm ci; \
  elif [ -f pnpm-lock.yaml ]; then yarn global add pnpm && pnpm i --frozen-lockfile; \
  else npm i; \
  fi

# ─────────────────────────────────────────
# Stage 2: Builder
# - generate Prisma Client และ build Next.js app
# - ผลลัพธ์: .next/standalone/ และ .next/static/
# ─────────────────────────────────────────
FROM node:20-alpine AS builder
RUN apk add --no-cache openssl
WORKDIR /app

# นำ dependencies จาก Stage 1 มาใช้
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# ตั้งค่า environment สำหรับ build
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production

# ต้องการ DATABASE_URL ชั่วคราวเพื่อ generate Prisma Client
# (ไม่ได้ connect จริง ใช้แค่ตอน generate schema)
ENV DATABASE_URL="postgresql://placeholder:placeholder@localhost:5432/placeholder"
RUN npx prisma generate

# Build Next.js app (output: standalone mode ตาม next.config.js)
RUN npm run build

# ─────────────────────────────────────────
# Stage 3: Runner
# - image ขนาดเล็กสำหรับ production
# - รัน Next.js standalone server
# ─────────────────────────────────────────
FROM node:20-alpine AS runner
RUN apk add --no-cache openssl
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

# สร้าง user ที่ไม่ใช่ root เพื่อความปลอดภัย
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# Copy static assets (public folder)
COPY --from=builder /app/public ./public

# Copy Next.js standalone build พร้อม static files
# standalone/: มี server.js และ node_modules ที่จำเป็น
# standalone/.next/static/: static assets ของ Next.js
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# Switch ไป non-root user
USER nextjs

# Expose port (PORT env var จะกำหนด port ที่ใช้จริง)
EXPOSE 1880

# PORT และ HOSTNAME สำหรับ Next.js standalone server
# สามารถ override ได้ผ่าน docker-compose environment
ENV PORT=1880
ENV HOSTNAME="0.0.0.0"

# รัน Next.js standalone server
# หมายเหตุ: standalone ใช้ PORT env var — ไม่ต้องใส่ -p flag
CMD ["node", "server.js"]
