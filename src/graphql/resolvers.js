import prisma from "../db/prismaClient.js";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyTokenSchema,
  createPostSchema,
  updatePostSchema,
} from "../utils/validation.js";
import {
  clearRefreshTokenCookie,
  REFRESH_TOKEN_COOKIE_NAME,
  setRefreshTokenCookie,
  verifyAccessToken as verifyAccessTokenSignature,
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
import {
  createPost,
  getAllPosts,
  getPostById,
  updatePost,
} from "../services/postService.js";
import {
  deletePostImageByUrl,
  uploadPostImageFromBase64,
} from "../services/cloudinaryService.js";

const toValidationError = (error) => {
  const message = error?.details?.[0]?.message || "Validation failed";
  return new Error(message);
};

const getAuthUser = (contextValue) => {
  const token = contextValue.req.headers.authorization?.split(" ")[1];
  if (!token) {
    throw new Error("Unauthorized");
  }
  const decoded = verifyAccessTokenSignature(token);
  if (!decoded || decoded.type !== "access") {
    throw new Error("Unauthorized");
  }
  return decoded;
};

export const resolvers = {
  Query: {
    listPosts: async (_parent, args, contextValue) => {
      const authUser = getAuthUser(contextValue);
      const page = Math.max(args.page || 1, 1);
      const limit = Math.min(Math.max(args.limit || 10, 1), 100);
      return getAllPosts(authUser.sub, page, limit);
    },
    post: async (_parent, { id }, contextValue) => {
      const authUser = getAuthUser(contextValue);
      const result = await getPostById(id, authUser.sub);
      if (!result) {
        throw new Error("Post not found");
      }
      return result;
    },
    users: async () => {
      const users = await prisma.user.findMany();
      return users.map(sanitizeUser);
    },
    user: async (_parent, { id }) => {
      const user = await prisma.user.findUnique({ where: { id } });
      return user ? sanitizeUser(user) : null;
    },
  },
  Mutation: {
    register: async (_parent, { input }) => {
      const { error } = registerSchema.validate(input);
      if (error) {
        throw toValidationError(error);
      }
      const { error: registerError, status } = await registerUser(input);
      if (registerError) {
        throw new Error(registerError || `Registration failed (${status})`);
      }
      return {
        status: 201,
        message: "Registration successful. Please verify your email.",
      };
    },
    login: async (_parent, { input }, contextValue) => {
      const { error } = loginSchema.validate(input);
      if (error) {
        throw toValidationError(error);
      }
      const { user, error: loginError } = await loginUser(input);
      if (loginError) {
        throw new Error(loginError);
      }
      const tokens = await issueTokenPair(user);
      setRefreshTokenCookie(contextValue.res, tokens.refreshToken);
      return {
        user: sanitizeUser(user),
        accessToken: tokens.accessToken,
      };
    },
    refresh: async (_parent, _args, contextValue) => {
      const refreshToken = contextValue.req.cookies?.[REFRESH_TOKEN_COOKIE_NAME];
      if (!refreshToken) {
        throw new Error("Refresh token is required");
      }
      const { tokens, error } = await rotateRefreshToken(refreshToken);
      if (error) {
        throw new Error(error);
      }
      setRefreshTokenCookie(contextValue.res, tokens.refreshToken);
      return { accessToken: tokens.accessToken };
    },
    logout: async (_parent, _args, contextValue) => {
      const refreshToken = contextValue.req.cookies?.[REFRESH_TOKEN_COOKIE_NAME];
      if (!refreshToken) {
        throw new Error("Refresh token is required");
      }
      const { error } = await revokeRefreshToken(refreshToken);
      if (error) {
        throw new Error(error);
      }
      clearRefreshTokenCookie(contextValue.res);
      return { status: 200, message: "Logout successful" };
    },
    verifyEmail: async (_parent, { input }) => {
      const { error } = verifyTokenSchema.validate(input);
      if (error) {
        throw toValidationError(error);
      }
      const { error: verifyError } = await verifyEmailByToken(input.token);
      if (verifyError) {
        throw new Error(verifyError);
      }
      return { status: 200, message: "Email verified successfully" };
    },
    resendVerification: async (_parent, { input }) => {
      const { error } = forgotPasswordSchema.validate(input);
      if (error) {
        throw toValidationError(error);
      }
      await resendVerificationEmail(input.email);
      return {
        status: 200,
        message: "If the account exists and is not verified, email was sent.",
      };
    },
    forgotPassword: async (_parent, { input }) => {
      const { error } = forgotPasswordSchema.validate(input);
      if (error) {
        throw toValidationError(error);
      }
      await requestPasswordReset(input.email);
      return {
        status: 200,
        message: "If the account exists, reset email was sent.",
      };
    },
    resetPassword: async (_parent, { input }, contextValue) => {
      const { error } = resetPasswordSchema.validate(input);
      if (error) {
        throw toValidationError(error);
      }
      const { error: resetError } = await resetPasswordByToken(
        input.token,
        input.password,
      );
      if (resetError) {
        throw new Error(resetError);
      }
      clearRefreshTokenCookie(contextValue.res);
      return {
        status: 200,
        message: "Password reset successful. Please log in again.",
      };
    },
    createPost: async (_parent, { input }, contextValue) => {
      const authUser = getAuthUser(contextValue);
      const { error } = createPostSchema.validate(input);
      if (error) {
        throw toValidationError(error);
      }
      const { title, content, imageUrl, imageBase64 } = input;
      let image = imageUrl || null;
      if (imageBase64) {
        image = await uploadPostImageFromBase64(imageBase64, authUser.sub);
      }
      return createPost({
        title,
        content,
        image,
        authorId: authUser.sub,
      });
    },
    updatePost: async (_parent, { id, input }, contextValue) => {
      const authUser = getAuthUser(contextValue);
      const { error } = updatePostSchema.validate(input);
      if (error) {
        throw toValidationError(error);
      }
      const existingPostResult = await getPostById(id, authUser.sub);
      if (!existingPostResult) {
        throw new Error("Post not found");
      }

      const existingPost = existingPostResult.post;
      const { title, content, imageUrl, imageBase64, removeImage } = input;
      let nextImage = existingPost.image ?? null;

      if (removeImage === true) {
        nextImage = null;
      } else if (imageBase64) {
        nextImage = await uploadPostImageFromBase64(imageBase64, authUser.sub);
      } else if (typeof imageUrl === "string") {
        nextImage = imageUrl || null;
      }

      const updated = await updatePost(id, authUser.sub, {
        title,
        content,
        image: nextImage,
      });

      if (!updated) {
        throw new Error("Post not found");
      }

      if (existingPost.image && existingPost.image !== nextImage) {
        await deletePostImageByUrl(existingPost.image);
      }
      return updated;
    },
  },
  User: {
    emailVerifiedAt: (user) =>
      user.emailVerifiedAt ? user.emailVerifiedAt.toISOString() : null,
    createdAt: (user) => (user.createdAt ? user.createdAt.toISOString() : null),
  },
  Post: {
    createdAt: (post) => post.createdAt.toISOString(),
    updatedAt: (post) => post.updatedAt.toISOString(),
  },
};
