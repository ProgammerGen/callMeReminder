FROM node:18-alpine AS builder

WORKDIR /app

# Install deps
COPY frontend/package.json frontend/package-lock.json* ./
RUN npm ci --silent

# Copy source and build
COPY frontend/ ./
RUN npm run build

FROM node:18-alpine AS runner
WORKDIR /app

# Copy only what's needed to run
## Copy the full app directory from the builder stage so `next start`/`next dev`
## can find the `app` or `pages` directory when required.
COPY --from=builder /app/ ./

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

# Start Next in production mode and bind to all interfaces so container ports map correctly
CMD ["npx", "next", "start", "-p", "3000", "-H", "0.0.0.0"]