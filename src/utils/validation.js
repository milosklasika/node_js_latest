import joi from "joi";

// Validation schema for user registration
export const registerSchema = joi.object({
  email: joi
    .string()
    .email()
    .message({ "string.email": "Please provide a valid email address" })
    .required(),
  password: joi.string().min(6).required(),
});

// Validation schema for user login
export const loginSchema = joi.object({
  email: joi
    .string()
    .email()
    .message({ "string.email": "Please provide a valid email address" })
    .required(),
  password: joi
    .string()
    .min(6)
    .message({ "string.min": "Password must be at least 6 characters long" })
    .required(),
});

export const verifyTokenSchema = joi.object({
  token: joi.string().min(20).required(),
});

export const forgotPasswordSchema = joi.object({
  email: joi
    .string()
    .email()
    .message({ "string.email": "Please provide a valid email address" })
    .required(),
});

export const resetPasswordSchema = joi.object({
  token: joi.string().min(20).required(),
  password: joi
    .string()
    .min(6)
    .message({ "string.min": "Password must be at least 6 characters long" })
    .required(),
});

// Validation schema for creating a post
export const createPostSchema = joi.object({
  title: joi.string().min(3).max(255).required(),
  content: joi.string().optional(),
  imageUrl: joi.string().uri().optional(),
  imageBase64: joi.string().pattern(/^data:image\/[a-zA-Z]+;base64,/).optional(),
});

// Validation schema for updating a post
export const updatePostSchema = joi.object({
  title: joi.string().min(3).max(255).optional(),
  content: joi.string().optional(),
  imageUrl: joi.string().uri().allow("").optional(),
  imageBase64: joi.string().pattern(/^data:image\/[a-zA-Z]+;base64,/).optional(),
  removeImage: joi.boolean().optional(),
});
