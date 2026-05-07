import test from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";

import {
  generateAccessToken,
  generateRefreshToken,
  generateTokenId,
} from "../src/utils/generateToken.js";

test("generateTokenId returns 32-char id", () => {
  const id = generateTokenId();
  assert.equal(typeof id, "string");
  assert.equal(id.length, 32);
});

test("access token contains type=access", () => {
  const token = generateAccessToken({ id: "user-1", email: "a@b.com" });
  const payload = jwt.decode(token);
  assert.equal(payload.type, "access");
  assert.equal(payload.sub, "user-1");
});

test("refresh token contains type=refresh and jti", () => {
  const jti = generateTokenId();
  const token = generateRefreshToken({ id: "user-1" }, jti);
  const payload = jwt.decode(token);
  assert.equal(payload.type, "refresh");
  assert.equal(payload.sub, "user-1");
  assert.equal(payload.jti, jti);
});

