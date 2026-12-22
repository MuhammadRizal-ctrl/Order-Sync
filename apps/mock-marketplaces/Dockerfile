FROM node:22-alpine AS build
WORKDIR /src
COPY apps/mock-marketplaces/package.json apps/mock-marketplaces/tsconfig.json ./
COPY apps/mock-marketplaces/src ./src
RUN npm install && npm run build

FROM node:22-alpine
WORKDIR /app
COPY apps/mock-marketplaces/package.json ./
RUN npm install --omit=dev
COPY --from=build /src/dist ./dist
COPY data ./data
ENV MOCK_PORT=4010
EXPOSE 4010
CMD ["node", "dist/index.js"]
