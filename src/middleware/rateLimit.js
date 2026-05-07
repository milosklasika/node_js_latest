import rateLimit from "express-rate-limit";
import { RedisStore } from "rate-limit-redis";
import redisClient from "../utils/redisClient.js";

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minuta
  limit: 100, // 100 zahteva na 15 minuta
  standardHeaders: "draft-8", // draft-8 je standardni header za rate limit
  legacyHeaders: false, // false znaci da necemo slati legacy headers
  message: { error: "Too many requests, please try again later." }, // poruka o grešci
}); // apiLimiter je middleware koji ce ograničiti broj zahteva na 15 minuta za API

export const redisAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minuta
  limit: 10, // 10 zahteva na 15 minuta
  standardHeaders: "draft-8", // standardni headers za rate limit
  legacyHeaders: false, // false znaci da necemo slati legacy headers
  message: { error: "Too many authentication attempts. Try again later." }, // poruka o grešci
  store: new RedisStore({
    sendCommand: (...args) => redisClient.call(...args),
  }), // store je RedisStore koji ce se koristiti za rate limit
}); // redisAuthLimiter je middleware koji ce ograničiti broj zahteva na 15 minuta za autentifikaciju
