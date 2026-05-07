import {
  verifyAccessToken as verifyAccessTokenSignature,
  verifyRefreshToken as verifyRefreshTokenSignature,
} from "../utils/generateToken.js";

export const verifyAccessToken = (req, res, next) => {
  const accessToken = req.headers.authorization?.split(" ")[1];
  if (!accessToken) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  let decoded;
  try {
    decoded = verifyAccessTokenSignature(accessToken);
  } catch {
    return res.status(401).json({ error: "Unauthorized" });
  }
  if (!decoded) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  if(decoded.type !== "access") {
    return res.status(401).json({ error: "Invalid token" });
  }
  req.user = decoded;
  next();
};

export const verifyRefreshToken = (req, res, next) => {
  const refreshToken = req.cookies.refreshToken;
  if (!refreshToken) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  let decoded;
  try {
    decoded = verifyRefreshTokenSignature(refreshToken);
  } catch {
    return res.status(401).json({ error: "Unauthorized" });
  }
  if (!decoded) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  if(decoded.type !== "refresh") {
    return res.status(401).json({ error: "Invalid token" });
  }
  req.user = decoded;
  next();
};

export const enforceAuthorOwnership = (req, res, next) => {
  const userId = req.user?.sub;
  const requestedAuthorId =
    req.body?.authorId ?? req.params?.authorId ?? req.query?.authorId;

  if (!userId) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  if (requestedAuthorId && requestedAuthorId !== userId) {
    return res.status(403).json({ error: "Forbidden" });
  }

  req.authorId = userId;
  next();
};