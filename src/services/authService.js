import argon2 from "argon2";
import prisma from "../db/prismaClient.js";
import {
  decodeToken,
  generateAccessToken,
  generateRefreshToken,
  generateTokenId,
  verifyRefreshToken,
} from "../utils/generateToken.js";
import { generateRawToken, hashToken } from "../utils/oneTimeToken.js";
import {
  sendPasswordResetEmail,
  sendVerificationEmail,
} from "./emailService.js";

const EMAIL_VERIFICATION_EXPIRES_MINUTES = 60 * 24; // 24 hours
const PASSWORD_RESET_EXPIRES_MINUTES = 30; // 30 minutes

const addMinutes = (date, minutes) =>
  new Date(date.getTime() + minutes * 60 * 1000);

export const sanitizeUser = (user) => ({
  id: user.id,
  email: user.email,
  emailVerifiedAt: user.emailVerifiedAt,
  createdAt: user.createdAt,
});

export const issueTokenPair = async (user) => {
  const accessToken = generateAccessToken(user);
  const jti = generateTokenId();
  const refreshToken = generateRefreshToken(user, jti);
  const refreshTokenPayload = decodeToken(refreshToken);

  await prisma.refreshToken.create({
    data: {
      token: jti,
      userId: user.id,
      expiresAt: new Date(refreshTokenPayload.exp * 1000), // Convert seconds to milliseconds
    },
  });

  return { accessToken, refreshToken };
};

export const registerUser = async ({ email, password }) => {
  const existingUser = await prisma.user.findUnique({
    where: { email },
  });
  if (existingUser) {
    return { error: "User already exists", status: 400 };
  }

  const hashedPassword = await argon2.hash(password);

  const user = await prisma.user.create({
    data: {
      email,
      password: hashedPassword,
    },
  });

  await createEmailVerificationForUser(user.id, user.email);
  return { user };
};

export const loginUser = async ({ email, password }) => {
  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    return { error: "Invalid email or password", status: 400 };
  }

  const validPassword = await argon2.verify(user.password, password);
  if (!validPassword) {
    return { error: "Invalid email or password", status: 400 };
  }

  if (!user.emailVerifiedAt) {
    return { error: "Please verify your email before login", status: 403 };
  }

  return { user };
};

export const rotateRefreshToken = async (refreshToken) => {
  const payload = verifyRefreshToken(refreshToken);

  if (payload.type !== "refresh" || !payload.sub || !payload.jti) {
    return { error: "Invalid refresh token", status: 401 };
  }

  const tokenRecord = await prisma.refreshToken.findUnique({
    where: { token: payload.jti },
  });

  if (
    !tokenRecord ||
    tokenRecord.userId !== payload.sub ||
    tokenRecord.expiresAt < new Date()
  ) {
    return { error: "Refresh token is invalid or expired", status: 401 };
  }

  await prisma.refreshToken.delete({
    where: { token: payload.jti },
  });

  const user = await prisma.user.findUnique({ where: { id: payload.sub } });
  if (!user) {
    return { error: "User not found", status: 401 };
  }

  const tokens = await issueTokenPair(user);
  return { tokens };
};

export const revokeRefreshToken = async (refreshToken) => {
  const payload = verifyRefreshToken(refreshToken);

  if (payload.type !== "refresh" || !payload.jti) {
    return { error: "Invalid refresh token", status: 401 };
  }

  await prisma.refreshToken.deleteMany({
    where: {
      token: payload.jti,
      userId: payload.sub, // sub je subject, znaci ID korisnika
    },
  });

  return { success: true };
};

// Brise sve refresh tokene kojima je isteklo vreme vazenja.
export const cleanupExpiredRefreshTokens = async () => {
  const result = await prisma.refreshToken.deleteMany({
    where: {
      expiresAt: {
        lt: new Date(), // lt je less than, znaci manje od
      },
    },
  });

  return result.count;
};

export const createEmailVerificationForUser = async (userId, email) => {
  const rawToken = generateRawToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = addMinutes(new Date(), EMAIL_VERIFICATION_EXPIRES_MINUTES);

  await prisma.emailVerificationToken.deleteMany({
    where: { userId, usedAt: null },
  });

  await prisma.emailVerificationToken.create({
    data: {
      userId,
      tokenHash,
      expiresAt,
    },
  });

  await sendVerificationEmail(email, rawToken);
};

export const verifyEmailByToken = async (token) => {
  const tokenHash = hashToken(token);
  const tokenRecord = await prisma.emailVerificationToken.findUnique({
    where: { tokenHash },
  });

  if (
    !tokenRecord ||
    tokenRecord.usedAt ||
    tokenRecord.expiresAt < new Date()
  ) {
    return { error: "Invalid or expired verification token", status: 400 };
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: tokenRecord.userId },
      data: { emailVerifiedAt: new Date() },
    }),
    prisma.emailVerificationToken.update({
      where: { id: tokenRecord.id },
      data: { usedAt: new Date() },
    }),
    prisma.emailVerificationToken.deleteMany({
      where: { userId: tokenRecord.userId, id: { not: tokenRecord.id } },
    }),
  ]);

  return { success: true };
};

export const resendVerificationEmail = async (email) => {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || user.emailVerifiedAt) {
    return { success: true };
  }

  await createEmailVerificationForUser(user.id, user.email);
  return { success: true };
};

export const requestPasswordReset = async (email) => {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    return { success: true };
  }

  const rawToken = generateRawToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = addMinutes(new Date(), PASSWORD_RESET_EXPIRES_MINUTES);

  await prisma.passwordResetToken.deleteMany({
    where: { userId: user.id, usedAt: null },
  });

  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt,
    },
  });

  await sendPasswordResetEmail(user.email, rawToken);
  return { success: true };
};

export const resetPasswordByToken = async (token, password) => {
  const tokenHash = hashToken(token);
  const tokenRecord = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
  });

  if (
    !tokenRecord ||
    tokenRecord.usedAt ||
    tokenRecord.expiresAt < new Date()
  ) {
    return { error: "Invalid or expired reset token", status: 400 };
  }

  const hashedPassword = await argon2.hash(password);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: tokenRecord.userId },
      data: { password: hashedPassword },
    }),
    prisma.passwordResetToken.update({
      where: { id: tokenRecord.id },
      data: { usedAt: new Date() },
    }),
    prisma.passwordResetToken.deleteMany({
      where: { userId: tokenRecord.userId, id: { not: tokenRecord.id } },
    }),
    prisma.refreshToken.deleteMany({
      where: { userId: tokenRecord.userId },
    }),
  ]);

  return { success: true };
};
