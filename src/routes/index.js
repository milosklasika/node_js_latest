import express from "express";
import authRoutes from "./auth.js";
import postRoutes from "./posts.js";
import usersRoutes from "./users.js";

const router = express.Router();

// Define your routes here
router.use("/auth", authRoutes);
router.use("/posts", postRoutes);
router.use("/users", usersRoutes);

export default router;
