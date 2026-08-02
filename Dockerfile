# ============================================================
# Stage 1: Build the React frontend with Vite
# ============================================================
FROM node:20-slim AS builder

WORKDIR /app

# Install dependencies first (layer cache)
COPY package.json package-lock.json ./
RUN npm ci

# Copy source and build frontend
COPY index.html vite.config.js ./
COPY public ./public
COPY src ./src
RUN npm run build

# ============================================================
# Stage 2: Production image
# ============================================================
FROM node:20-slim AS production

# faiss-node requires native libs; install build tools for npm rebuild
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install production dependencies only
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Copy built frontend from builder stage
COPY --from=builder /app/dist ./dist

# Copy server code
COPY server ./server
COPY scripts ./scripts

# Copy bundled data files
COPY ["data copy", "./data copy"]

# Set production environment defaults
ENV NODE_ENV=production
ENV PORT=3001
ENV HOST=0.0.0.0

EXPOSE 3001

# Health check — TCP connect to confirm the server is listening
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD node -e "const net=require('net');const s=net.connect(3001,'127.0.0.1',()=>{s.end();process.exit(0)});s.on('error',()=>process.exit(1));"

# Start the production server
CMD ["node", "scripts/start-production.js"]
