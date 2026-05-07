import "dotenv/config";
import argon2 from "argon2";
import prisma from "../src/db/prismaClient.js";

const USERS_COUNT = Number(process.env.SEED_USERS_COUNT || 5);
const POSTS_PER_USER = Number(process.env.SEED_POSTS_PER_USER || 3);
const DEFAULT_PASSWORD = process.env.SEED_DEFAULT_PASSWORD || "Test12345!";

// Kreira listu test user objekata sa jedinstvenim email adresama.
const buildUsers = () => {
  const seedTag = Date.now();

  return Array.from({ length: USERS_COUNT }, (_, index) => ({
    email: `test.user.${seedTag}.${index + 1}@example.com`,
    password: DEFAULT_PASSWORD,
  }));
};

// Za svakog user-a generise vise postova koje kasnije upisujemo u bazu.
const buildPostsForUser = (userId, userIndex) =>
  Array.from({ length: POSTS_PER_USER }, (_, index) => ({
    title: `Test post ${index + 1} by user ${userIndex + 1}`,
    content: `Auto-generated content for user ${userIndex + 1}, post ${index + 1}.`,
    authorId: userId,
  }));

// Main seed flow: kreira usere, postove i vraca kratak rezultat u konzoli.
const run = async () => {
  const usersToCreate = buildUsers();
  const hashedPassword = await argon2.hash(DEFAULT_PASSWORD);

  const createdUsers = [];
  for (const userData of usersToCreate) {
    const createdUser = await prisma.user.create({
      data: {
        email: userData.email,
        password: hashedPassword,
        emailVerifiedAt: new Date(),
      },
    });
    createdUsers.push(createdUser);
  }

  const postsPayload = createdUsers.flatMap((user, userIndex) =>
    buildPostsForUser(user.id, userIndex),
  );

  const postsResult = await prisma.post.createMany({
    data: postsPayload,
  });

  console.log("Seed finished successfully.");
  console.log(`Users created: ${createdUsers.length}`);
  console.log(`Posts created: ${postsResult.count}`);
  console.log(`Default password: ${DEFAULT_PASSWORD}`);
};

run()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
