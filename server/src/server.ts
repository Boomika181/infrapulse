import { ApolloServer } from "@apollo/server";
import { expressMiddleware } from "@as-integrations/express5";
import type { PrismaClient } from "@prisma/client";
import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import { createGraphQLContext, type GraphQLContext } from "./context.js";
import { resolvers } from "./graphql/resolvers/index.js";
import { typeDefs } from "./graphql/typeDefs.js";

export function createApolloServer(): ApolloServer<GraphQLContext> {
  const isProduction = process.env.NODE_ENV === "production";
  return new ApolloServer<GraphQLContext>({
    typeDefs,
    resolvers,
    introspection: !isProduction,
    includeStacktraceInErrorResponses: !isProduction,
  });
}

export interface CreateAppOptions {
  apolloServer: ApolloServer<GraphQLContext>;
  prisma: PrismaClient;
  corsOrigin?: string;
}

export function createExpressApp({
  apolloServer,
  prisma,
  corsOrigin = "http://localhost:5173",
}: CreateAppOptions): Express {
  const app = express();
  const isProduction = process.env.NODE_ENV === "production";

  app.disable("x-powered-by");

  app.use(
    helmet({
      contentSecurityPolicy: isProduction ? undefined : false,
      crossOriginEmbedderPolicy: false,
    })
  );

  app.get("/health", async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.status(200).json({ status: "ok", database: "connected" });
    } catch {
      res.status(503).json({ status: "error", database: "disconnected" });
    }
  });

  const allowedOrigins = corsOrigin
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use(
    "/graphql",
    cors<cors.CorsRequest>({
      origin: allowedOrigins,
      credentials: true,
    }),
    express.json({ limit: "100kb" }),
    expressMiddleware(apolloServer, {
      context: async ({ req }): Promise<GraphQLContext> =>
        createGraphQLContext(prisma, req.headers.authorization),
    })
  );

  return app;
}
