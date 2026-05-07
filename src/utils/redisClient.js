import Redis from "ioredis";
import logger from "./logger.js";

const redisUrl = process.env.REDIS_URL || "redis://127.0.0.1:6379";

const redisClient = new Redis(redisUrl);

redisClient.on("connect", () => {
  logger.info("Connected to Redis");
});

redisClient.on("error", (error) => {
  logger.error("Redis error:", error);
});

export default redisClient;
