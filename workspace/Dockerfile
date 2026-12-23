# Fallback container image (optional — the plain `npm install && npm start`
# path on Node >= 20 is the primary way to run this repo).
# Build & run:  docker build -t streak-tracker . && docker run -p 3000:3000 streak-tracker
FROM node:20
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
EXPOSE 3000
CMD ["npm", "start"]
