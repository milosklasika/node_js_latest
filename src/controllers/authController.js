import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyTokenSchema,
} from "../utils/validation.js";
import logger from "../utils/logger.js";
import {
  clearRefreshTokenCookie,
  REFRESH_TOKEN_COOKIE_NAME,
  setRefreshTokenCookie,
} from "../utils/generateToken.js";
import {
  issueTokenPair,
  loginUser,
  registerUser,
  requestPasswordReset,
  resendVerificationEmail,
  resetPasswordByToken,
  revokeRefreshToken,
  rotateRefreshToken,
  sanitizeUser,
  verifyEmailByToken,
} from "../services/authService.js";
import { sendResponse } from "../utils/apiResponse.js";

export const register = async (req, res) => {
  try {
    const { error } = registerSchema.validate(req.body);
    if (error) {
      logger.error(error);
      return sendResponse(res, 400, "Validation failed", {
        error: error.details[0].message,
      });
    }

    const { user, error: registerError, status } = await registerUser(req.body);
    if (registerError) {
      logger.error(registerError);
      return sendResponse(res, status, "Registration failed", {
        error: registerError,
      });
    }

    logger.info("User registered successfully");
    return sendResponse(
      res,
      201,
      "Registration successful. Please verify your email.",
      {
        user: sanitizeUser(user),
      },
    );
  } catch (error) {
    logger.error("Registration error:", error);
    return sendResponse(res, 500, "Error registering user", {
      error: "Internal server error",
    });
  }
};

export const login = async (req, res) => {
  try {
    const { error } = loginSchema.validate(req.body);
    if (error) {
      return sendResponse(res, 400, "Validation failed", {
        error: error.details[0].message,
      });
    }

    const { user, error: loginError, status } = await loginUser(req.body);
    if (loginError) {
      return sendResponse(res, status, "Login failed", { error: loginError });
    }

    const tokens = await issueTokenPair(user);
    setRefreshTokenCookie(res, tokens.refreshToken);

    logger.info("User logged in successfully");
    return sendResponse(res, 200, "Login successful", {
      user: sanitizeUser(user),
      accessToken: tokens.accessToken,
    });
  } catch (error) {
    logger.error("Login error:", error);
    return sendResponse(res, 500, "Error logging in user", {
      error: "Internal server error",
    });
  }
};

export const refresh = async (req, res) => {
  try {
    const refreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE_NAME];
    if (!refreshToken) {
      return sendResponse(res, 400, "Refresh failed", {
        error: "Refresh token is required",
      });
    }

    const {
      tokens,
      error: refreshError,
      status,
    } = await rotateRefreshToken(refreshToken);
    if (refreshError) {
      return sendResponse(res, status, "Refresh failed", { error: refreshError });
    }

    setRefreshTokenCookie(res, tokens.refreshToken);
    return sendResponse(res, 200, "Token refreshed successfully", {
      accessToken: tokens.accessToken,
    });
  } catch (error) {
    logger.error("Token refresh error:", error);
    return sendResponse(res, 401, "Refresh failed", {
      error: "Invalid or expired refresh token",
    });
  }
};

export const logout = async (req, res) => {
  try {
    const refreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE_NAME];
    if (!refreshToken) {
      return sendResponse(res, 400, "Logout failed", {
        error: "Refresh token is required",
      });
    }

    const { error: revokeError, status } =
      await revokeRefreshToken(refreshToken);
    if (revokeError) {
      return sendResponse(res, status, "Logout failed", { error: revokeError });
    }

    clearRefreshTokenCookie(res);
    return sendResponse(res, 200, "Logout successful", null);
  } catch (error) {
    logger.error("Logout error:", error);
    clearRefreshTokenCookie(res);
    return sendResponse(res, 401, "Logout failed", {
      error: "Invalid refresh token",
    });
  }
};

export const verifyEmail = async (req, res) => {
  try {
    const { error } = verifyTokenSchema.validate(req.body);
    if (error) {
      return sendResponse(res, 400, "Validation failed", {
        error: error.details[0].message,
      });
    }

    const { error: verifyError, status } = await verifyEmailByToken(
      req.body.token,
    );

    if (verifyError) {
      return sendResponse(res, status, "Email verification failed", {
        error: verifyError,
      });
    }

    return sendResponse(res, 200, "Email verified successfully", null);
  } catch (error) {
    logger.error("Email verification error:", error);
    return sendResponse(res, 500, "Error verifying email", {
      error: "Internal server error",
    });
  }
};

export const resendVerification = async (req, res) => {
  try {
    const { error } = forgotPasswordSchema.validate(req.body);
    if (error) {
      return sendResponse(res, 400, "Validation failed", {
        error: error.details[0].message,
      });
    }

    await resendVerificationEmail(req.body.email);
    return sendResponse(
      res,
      200,
      "If the account exists and is not verified, email was sent.",
      null,
    );
  } catch (error) {
    logger.error("Resend verification error:", error);
    return sendResponse(res, 500, "Error sending verification email", {
      error: "Internal server error",
    });
  }
};

export const forgotPassword = async (req, res) => {
  try {
    const { error } = forgotPasswordSchema.validate(req.body);
    if (error) {
      return sendResponse(res, 400, "Validation failed", {
        error: error.details[0].message,
      });
    }

    await requestPasswordReset(req.body.email);
    return sendResponse(
      res,
      200,
      "If the account exists, reset email was sent.",
      null,
    );
  } catch (error) {
    logger.error("Forgot password error:", error);
    return sendResponse(res, 500, "Error requesting password reset", {
      error: "Internal server error",
    });
  }
};

export const resetPassword = async (req, res) => {
  try {
    const { error } = resetPasswordSchema.validate(req.body);
    if (error) {
      return sendResponse(res, 400, "Validation failed", {
        error: error.details[0].message,
      });
    }

    const { error: resetError, status } = await resetPasswordByToken(
      req.body.token,
      req.body.password,
    );

    if (resetError) {
      return sendResponse(res, status, "Password reset failed", {
        error: resetError,
      });
    }

    clearRefreshTokenCookie(res);
    return sendResponse(
      res,
      200,
      "Password reset successful. Please log in again.",
      null,
    );
  } catch (error) {
    logger.error("Reset password error:", error);
    return sendResponse(res, 500, "Error resetting password", {
      error: "Internal server error",
    });
  }
};
