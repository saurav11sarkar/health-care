# ================================
# Stage 1: Builder
# ================================
FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
COPY prisma ./prisma/
COPY prisma.config.ts ./

# --ignore-scripts: postinstall এ `prisma generate` আছে কিন্তু
# সে schema.prisma খোঁজে — আমাদের schema/ folder, তাই skip করি
RUN npm ci --ignore-scripts

# prisma.config.ts দিয়ে manually generate করি
RUN npx prisma generate --config prisma.config.ts

COPY . .
RUN npm run build


# ================================
# Stage 2: Production
# ================================
FROM node:20-alpine AS production

WORKDIR /app

RUN apk add --no-cache dumb-init
RUN addgroup -g 1001 -S nodejs && adduser -S nestjs -u 1001

COPY package*.json ./
COPY prisma ./prisma/
COPY prisma.config.ts ./

RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

RUN npx prisma generate --config prisma.config.ts

COPY --from=builder /app/dist ./dist

RUN chown -R nestjs:nodejs /app
USER nestjs

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:5000/health || exit 1

ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "dist/src/main"]