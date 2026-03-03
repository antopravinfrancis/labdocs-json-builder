FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --production

COPY src/ ./src/

RUN mkdir /documents

WORKDIR /documents

CMD ["node", "/app/src/index.js"]
