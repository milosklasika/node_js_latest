import crypto from "node:crypto";

export const generateRawToken = () => crypto.randomBytes(32).toString("hex");

export const hashToken = (rawToken) =>
  crypto.createHash("sha256").update(rawToken).digest("hex");

