import express from "express";
import { config } from "dotenv";
import cors from "cors";
import cookieParser from "cookie-parser";
import routes from "./routes/index.js";
import logger from "./utils/logger.js";
import { apiLimiter } from "./middleware/rateLimit.js";
import { startRefreshTokenCleanupCron } from "./cron/refreshTokenCleanupCron.js";
import "./utils/redisClient.js";

config();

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

app.use("/api", routes);

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  logger.info(`Server is running on port ${PORT}`);
  startRefreshTokenCleanupCron();
});

app.use((err, req, res, _next) => {
  logger.error("Unhandled error:", err);
  res.status(500).json({ error: "Internal Server Error" });
});

app.use(express.static("public"));
