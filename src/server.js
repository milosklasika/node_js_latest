import express from "express";
import { config } from "dotenv";
import cors from "cors";
import cookieParser from "cookie-parser";
import logger from "./utils/logger.js";
import { apiLimiter } from "./middleware/rateLimit.js";
import { startRefreshTokenCleanupCron } from "./cron/refreshTokenCleanupCron.js";
import "./utils/redisClient.js";
import { createGraphqlMiddleware } from "./graphql/index.js";

config();

const bootstrapServer = async () => {
  const app = express();
  const allowedOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";

  app.use(
    cors({
      origin: allowedOrigin,
      credentials: true,
    }),
  );
  app.use(express.json());
  app.use(cookieParser());
  app.use(apiLimiter);

  const graphqlMiddleware = await createGraphqlMiddleware();
  app.use("/graphql", graphqlMiddleware);

  app.use((err, req, res, _next) => {
    logger.error("Unhandled error:", err);
    res.status(500).json({ error: "Internal Server Error" });
  });

  app.use(express.static("public"));

  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    logger.info(`GraphQL server is running on port ${PORT}`);
    startRefreshTokenCleanupCron();
  });
};

bootstrapServer().catch((error) => {
  logger.error("Failed to start server", error);
  process.exit(1);
});
