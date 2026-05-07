import logger from "../utils/logger.js";

const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";

const buildUrl = (path, token) =>
  `${CLIENT_ORIGIN}${path}?token=${encodeURIComponent(token)}`;

export const sendVerificationEmail = async (email, token) => {
  const verificationUrl = buildUrl("/verify-email", token);
  logger.info("Verification email link generated", { email, verificationUrl });
};

export const sendPasswordResetEmail = async (email, token) => {
  const resetUrl = buildUrl("/reset-password", token);
  logger.info("Password reset email link generated", { email, resetUrl });
};

