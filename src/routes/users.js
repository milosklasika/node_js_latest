import express from "express";
import { redisAuthLimiter } from "../middleware/rateLimit.js";
import {
  getUsers,
  getUser,
  createUser,
  updateUser,
  deleteUser,
} from "../services/userService.js";

const router = express.Router();

router.get("/", redisAuthLimiter, getUsers);
router.get("/:id", redisAuthLimiter, getUser);
router.post("/", redisAuthLimiter, createUser); // createUser je funkcija koja kreira novog korisnika
router.put("/:id", redisAuthLimiter, updateUser); // updateUser je funkcija koja azurira postojeceg korisnika
router.delete("/:id", redisAuthLimiter, deleteUser); // deleteUser je funkcija koja brise korisnika

export default router;
