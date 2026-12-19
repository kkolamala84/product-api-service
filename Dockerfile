FROM node:24-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
ENV PORT=3000 DATABASE_PATH=/data/products.db
VOLUME /data
EXPOSE 3000
CMD ["node", "src/server.js"]
