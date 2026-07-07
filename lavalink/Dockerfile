# =========================================================
# Lavalink Dockerfile - Deploy this as a SEPARATE Railway service
# =========================================================
# This image is used on Railway for hosting the Lavalink node
# =========================================================

FROM ghcr.io/lavalink-devs/lavalink:4.0.8

# Copy our custom application.yml into the container
COPY application.yml /opt/Lavalink/application.yml

# Expose the default port. On Railway, the PORT env var is automatically set
# and the application.yml uses ${LAVALINK_PORT} but Railway only injects PORT,
# so we use a start script to rewrite the port at boot.
ENV LAVALINK_PORT=${PORT:-80}

# Lavalink default port inside container
EXPOSE 80

# Healthcheck - Lavalink responds with 200 on /version
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget -qO- http://localhost:80/version || exit 1

# Start Lavalink
CMD ["java", "-jar", "/opt/Lavalink/Lavalink.jar"]
