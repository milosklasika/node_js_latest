import express from "express";
import {
  addPost,
  editPost,
  getPost,
  listPosts,
} from "../controllers/postController.js";
import {
  enforceAuthorOwnership,
  verifyAccessToken,
} from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/", verifyAccessToken, enforceAuthorOwnership, listPosts);
router.get("/:id", verifyAccessToken, enforceAuthorOwnership, getPost);
router.post("/", verifyAccessToken, enforceAuthorOwnership, addPost);
router.put("/:id", verifyAccessToken, enforceAuthorOwnership, editPost);

export default router;
