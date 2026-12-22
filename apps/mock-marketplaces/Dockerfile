FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/mock-marketplaces/package.json apps/mock-marketplaces/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm install
COPY apps/mock-marketplaces apps/mock-marketplaces
COPY data data
WORKDIR /app/apps/mock-marketplaces
RUN npm run build
ENV MOCK_PORT=4010
EXPOSE 4010
CMD ["node", "dist/index.js"]
