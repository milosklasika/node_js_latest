import jwt from "jsonwebtoken";
import { uid } from "uid";

const ACCESS_TOKEN_SECRET =
  process.env.JWT_ACCESS_SECRET || "access-dev-secret";
const REFRESH_TOKEN_SECRET =
  process.env.JWT_REFRESH_SECRET || "refresh-dev-secret";
const ACCESS_TOKEN_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN || "15m";
const REFRESH_TOKEN_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || "7d";
const IS_PRODUCTION = process.env.NODE_ENV === "production";
const REFRESH_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export const REFRESH_TOKEN_COOKIE_NAME = "refreshToken";

export const generateTokenId = () => uid(32); // 32 characters

export const generateAccessToken = (user) =>
  jwt.sign(
    { sub: user.id, email: user.email, type: "access" },
    ACCESS_TOKEN_SECRET,
    { expiresIn: ACCESS_TOKEN_EXPIRES_IN },
  );

export const generateRefreshToken = (user, jti) =>
  jwt.sign({ sub: user.id, type: "refresh", jti }, REFRESH_TOKEN_SECRET, {
    expiresIn: REFRESH_TOKEN_EXPIRES_IN,
  });

export const decodeToken = (token) => jwt.decode(token); // returns full JWT payload, including custom claims and standard claims like iat/exp

export const verifyAccessToken = (accessToken) =>
  jwt.verify(accessToken, ACCESS_TOKEN_SECRET);

export const verifyRefreshToken = (refreshToken) =>
  jwt.verify(refreshToken, REFRESH_TOKEN_SECRET);

export const setRefreshTokenCookie = (res, refreshToken) => {
  res.cookie(REFRESH_TOKEN_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    secure: IS_PRODUCTION,
    sameSite: "strict",
    maxAge: REFRESH_COOKIE_MAX_AGE_MS,
    path: "/api/auth",
  });
};

export const clearRefreshTokenCookie = (res) => {
  res.clearCookie(REFRESH_TOKEN_COOKIE_NAME, {
    httpOnly: true,
    secure: IS_PRODUCTION,
    sameSite: "strict",
    path: "/api/auth",
  });
};
