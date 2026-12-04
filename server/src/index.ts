import "dotenv/config";
import http from "node:http";
import { prisma } from "./db/prisma.js";
import { createApolloServer, createExpressApp } from "./server.js";

async function bootstrap() {
  const port = Number(process.env.PORT ?? 4000);
  const corsOrigin = process.env.CORS_ORIGIN ?? "http://localhost:5173";

  const apolloServer = createApolloServer();
  await apolloServer.start();

  const app = createExpressApp({
    apolloServer,
    prisma,
    corsOrigin,
  });

  const httpServer = http.createServer(app);

  await new Promise<void>((resolve) => {
    httpServer.listen({ port }, resolve);
  });

  console.log(`InfraPulse GraphQL server ready at http://localhost:${port}/graphql`);
  console.log(`Health endpoint ready at http://localhost:${port}/health`);

  const shutdown = async (signal: string) => {
    console.log(`\nReceived ${signal}. Shutting down gracefully...`);
    await apolloServer.stop();
    await prisma.$disconnect();
    httpServer.close(() => {
      process.exit(0);
    });
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

bootstrap().catch(async (error) => {
  console.error("Failed to start InfraPulse server:", error);
  await prisma.$disconnect();
  process.exit(1);
});

