# Build dependencies stage
FROM node:22.21.1-bookworm-slim AS deps

WORKDIR /app

# Copy package files and install all deps for build
COPY package*.json ./
RUN npm ci

# Build stage
FROM node:22.21.1-bookworm-slim AS builder

WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Build Next.js app with standalone output
RUN npm run build

# Production stage
FROM node:22.21.1-bookworm-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright

# Install runtime deps needed by server externals (playwright, sharp, mysql2, etc.)
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Install Chromium + required OS dependencies for Playwright capture runtime.
RUN npx playwright install chromium --with-deps

# Install Courier Prime font for consistent Canvas text rendering.
COPY fonts/ /usr/share/fonts/truetype/courier-prime/
RUN fc-cache -f

# Copy standalone build output
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public

EXPOSE 3010

ENV PORT=3010
ENV HOSTNAME=0.0.0.0

CMD ["node", "server.js"]
