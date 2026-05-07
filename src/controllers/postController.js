import { createPostSchema, updatePostSchema } from "../utils/validation.js";
import logger from "../utils/logger.js";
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
import { sendResponse } from "../utils/apiResponse.js";

export const listPosts = async (req, res) => {
  try {
    const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(
      Math.max(Number.parseInt(req.query.limit, 10) || 10, 1),
      100,
    );
    const { posts, count, totalPages, source } = await getAllPosts(
      req.authorId,
      page,
      limit,
    );
    return sendResponse(res, 200, "Posts fetched successfully", {
      posts,
      count,
      page,
      limit,
      totalPages,
      source,
    });
  } catch (error) {
    logger.error("List posts error:", error);
    return sendResponse(res, 500, "Error fetching posts", {
      error: "Internal server error",
    });
  }
};

export const addPost = async (req, res) => {
  try {
    const { error } = createPostSchema.validate(req.body);
    if (error) {
      return sendResponse(res, 400, "Validation failed", {
        error: error.details[0].message,
      });
    }

    const { title, content, imageUrl, imageBase64 } = req.body;
    const authorId = req.authorId;
    let image = imageUrl || null;

    if (imageBase64) {
      image = await uploadPostImageFromBase64(imageBase64, authorId);
    }

    const post = await createPost({ title, content, image, authorId });
    return sendResponse(res, 201, "Post created successfully", { post });
  } catch (error) {
    logger.error("Create post error:", error);
    return sendResponse(res, 500, "Error creating post", {
      error: "Internal server error",
    });
  }
};

export const getPost = async (req, res) => {
  try {
    const result = await getPostById(req.params.id, req.authorId);
    if (!result) {
      return sendResponse(res, 404, "Post not found", {
        error: "Post not found",
      });
    }
    return sendResponse(res, 200, "Post fetched successfully", result);
  } catch (error) {
    logger.error("Get post error:", error);
    return sendResponse(res, 500, "Error fetching post", {
      error: "Internal server error",
    });
  }
};

export const editPost = async (req, res) => {
  try {
    const { error } = updatePostSchema.validate(req.body);
    if (error) {
      return sendResponse(res, 400, "Validation failed", {
        error: error.details[0].message,
      });
    }

    const existingPostResult = await getPostById(req.params.id, req.authorId);
    if (!existingPostResult) {
      return sendResponse(res, 404, "Post not found", {
        error: "Post not found",
      });
    }

    const existingPost = existingPostResult.post;
    const { title, content, imageUrl, imageBase64, removeImage } = req.body;
    let nextImage = existingPost.image ?? null;

    if (removeImage === true) {
      nextImage = null;
    } else if (imageBase64) {
      nextImage = await uploadPostImageFromBase64(imageBase64, req.authorId);
    } else if (typeof imageUrl === "string") {
      nextImage = imageUrl || null;
    }

    const updated = await updatePost(req.params.id, req.authorId, {
      title,
      content,
      image: nextImage,
    });

    if (!updated) {
      return sendResponse(res, 404, "Post not found", {
        error: "Post not found",
      });
    }

    if (existingPost.image && existingPost.image !== nextImage) {
      await deletePostImageByUrl(existingPost.image);
    }

    return sendResponse(res, 200, "Post updated successfully", {
      post: updated,
    });
  } catch (error) {
    logger.error("Update post error:", error);
    return sendResponse(res, 500, "Error updating post", {
      error: "Internal server error",
    });
  }
};
