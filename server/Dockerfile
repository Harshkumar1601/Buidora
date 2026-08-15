# ================================
# Buildora Backend - Dockerfile
# ================================
FROM node:20-alpine

# Set working directory
WORKDIR /app

# Install dependencies first (layer caching)
COPY package*.json ./
RUN npm install --omit=dev

# Copy source code
COPY src/ ./src/

# Create non-root user for security
RUN addgroup -g 1001 -S buildora && \
    adduser -S buildora -u 1001 && \
    mkdir -p /app/uploads && \
    chown -R buildora:buildora /app

USER buildora

# Expose port
EXPOSE 5000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
  CMD wget -qO- http://localhost:5000/api/health || exit 1

# Start server
CMD ["node", "src/server.js"]
