FROM node:22-alpine AS build
WORKDIR /app
COPY apps/api/package.json ./
RUN npm install
COPY apps/api/prisma ./prisma
COPY apps/api/src ./src
COPY apps/api/tsconfig.json apps/api/nest-cli.json ./
RUN npx prisma generate && npx nest build

FROM node:22-alpine
WORKDIR /app
COPY apps/api/package.json ./
RUN npm install --omit=dev && npm install prisma@6.19.3 tsx@4.19.2
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build /app/node_modules/@prisma/client ./node_modules/@prisma/client
COPY --from=build /app/dist ./dist
COPY apps/api/prisma ./prisma
COPY data /data
EXPOSE 3000
CMD ["sh", "-c", "npx prisma migrate deploy && npx tsx prisma/seed.ts && node dist/src/main.js"]
