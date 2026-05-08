import { ApolloServer } from "@apollo/server";
import { expressMiddleware } from "@as-integrations/express5";
import { typeDefs } from "./schema.js";
import { resolvers } from "./resolvers.js";

export const createGraphqlMiddleware = async () => {
  const server = new ApolloServer({
    typeDefs,
    resolvers,
  });

  await server.start();

  return expressMiddleware(server, {
    context: async ({ req, res }) => ({ req, res }),
  });
};
