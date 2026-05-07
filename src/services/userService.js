import prisma from "../db/prismaClient.js";
import redisClient from "../utils/redisClient.js";
import logger from "../utils/logger.js";

const getUsers = async (req, res) => {
  const users = await prisma.user.findMany();
  const cachedUsers = await redisClient.get("users");
  if (cachedUsers) {
    logger.info("Users fetched from cache");
    return res.json(JSON.parse(cachedUsers));
  }
  await redisClient.set("users", JSON.stringify(users));
  logger.info("Users fetched from database");

  res.json(users);
};

const getUser = async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.params.id } });
  res.json(user);
};

const createUser = async (req, res) => {
  const user = await prisma.user.create({ data: req.body });
  res.json(user);
};

const updateUser = async (req, res) => {
  const user = await prisma.user.update({
    where: { id: req.params.id },
    data: req.body,
  });
  res.json(user);
};

const deleteUser = async (req, res) => {
  await prisma.user.delete({ where: { id: req.params.id } });
  res.json({ message: "User deleted" });
};

export { getUsers, getUser, createUser, updateUser, deleteUser };
