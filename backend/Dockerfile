FROM node:20-alpine
RUN apk add --no-cache python3 make g++
WORKDIR /app/backend
COPY backend/package.json .
RUN npm install
COPY backend/server.js .
WORKDIR /app
EXPOSE 3001
CMD ["node", "backend/server.js"]