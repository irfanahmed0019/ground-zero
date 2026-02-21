# GroundZero LAN runtime container template
FROM node:20-alpine

WORKDIR /app/lan-server

# Install LAN server dependencies
COPY lan-server/package*.json ./
RUN npm ci --omit=dev

# Copy LAN server + built frontend assets
COPY lan-server/ ./
COPY dist/ /app/dist/

EXPOSE 3000

CMD ["npm", "start"]
