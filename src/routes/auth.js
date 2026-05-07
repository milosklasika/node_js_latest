import express from "express";
import {
  forgotPassword,
  login,
  logout,
  refresh,
  register,
  resendVerification,
  resetPassword,
  verifyEmail,
} from "../controllers/authController.js";
import { redisAuthLimiter } from "../middleware/rateLimit.js";

const router = express.Router();
router.post("/register", redisAuthLimiter, register);
router.post("/login", redisAuthLimiter, login);
router.post("/refresh", redisAuthLimiter, refresh);
router.post("/logout", redisAuthLimiter, logout);
router.post("/verify-email", redisAuthLimiter, verifyEmail);
router.post("/resend-verification", redisAuthLimiter, resendVerification);
router.post("/forgot-password", redisAuthLimiter, forgotPassword);
router.post("/reset-password", redisAuthLimiter, resetPassword);

export default router;
