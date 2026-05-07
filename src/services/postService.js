import prisma from "../db/prismaClient.js";
import redisClient from "../utils/redisClient.js";
import logger from "../utils/logger.js";

const CACHE_NAMESPACE = "blog:v1";
const CACHE_PAYLOAD_VERSION = 1;
const POSTS_CACHE_TTL_SECONDS = 60;
const NOT_FOUND_CACHE_TTL_SECONDS = 10;
const POSTS_CACHE_TTL_JITTER_SECONDS = 15;
const CACHE_LOCK_TTL_SECONDS = 5;
const CACHE_LOCK_RETRY_DELAY_MS = 60;
const CACHE_LOCK_MAX_RETRIES = 10;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const getCacheTtlWithJitter = () =>
  POSTS_CACHE_TTL_SECONDS +
  Math.floor(Math.random() * POSTS_CACHE_TTL_JITTER_SECONDS);

const getPostListCacheKey = (authorId, page, limit) =>
  authorId
    ? `${CACHE_NAMESPACE}:posts:author:${authorId}:list:page:${page}:limit:${limit}`
    : `${CACHE_NAMESPACE}:posts:all:page:${page}:limit:${limit}`;
const getPostByIdCacheKey = (authorId, postId) =>
  `${CACHE_NAMESPACE}:posts:author:${authorId}:item:${postId}`;
const getLockKey = (cacheKey) => `${cacheKey}:lock`;

const serializeCacheValue = (value) =>
  JSON.stringify({
    cacheVersion: CACHE_PAYLOAD_VERSION,
    data: value,
  });

const deserializeCacheValue = (rawValue, key) => {
  try {
    const parsed = JSON.parse(rawValue);
    if (
      !parsed ||
      parsed.cacheVersion !== CACHE_PAYLOAD_VERSION ||
      !Object.hasOwn(parsed, "data")
    ) {
      return null;
    }

    return parsed.data;
  } catch (error) {
    logger.warn("Cache deserialize failed, ignoring stale value", {
      key,
      error,
    });
    return null;
  }
};

const safeRedisGet = async (key) => {
  try {
    return await redisClient.get(key);
  } catch (error) {
    logger.warn("Redis GET failed, falling back to database", { key, error });
    return null;
  }
};

const safeRedisSetEx = async (key, value, ttlSeconds) => {
  try {
    await redisClient.set(key, value, "EX", ttlSeconds);
  } catch (error) {
    logger.warn("Redis SET failed, skipping cache write", { key, error });
  }
};

const safeRedisDel = async (key) => {
  try {
    await redisClient.del(key);
  } catch (error) {
    logger.warn("Redis DEL failed, continuing request", { key, error });
  }
};

const safeAcquireLock = async (lockKey) => {
  try {
    return await redisClient.set(
      lockKey,
      "1",
      "NX",
      "EX",
      CACHE_LOCK_TTL_SECONDS,
    );
  } catch (error) {
    logger.warn("Redis lock acquisition failed, continuing without lock", {
      lockKey,
      error,
    });
    return null;
  }
};

const readCacheWithLockRetry = async (cacheKey) => {
  for (let attempt = 0; attempt < CACHE_LOCK_MAX_RETRIES; attempt += 1) {
    await sleep(CACHE_LOCK_RETRY_DELAY_MS);
    const cachedValue = await safeRedisGet(cacheKey);
    if (cachedValue) {
      return cachedValue;
    }
  }

  return null;
};

const readCachePayload = async (cacheKey) => {
  const rawValue = await safeRedisGet(cacheKey);
  if (!rawValue) {
    return null;
  }

  return deserializeCacheValue(rawValue, cacheKey);
};

const writeCachePayload = async (cacheKey, payload, ttlSeconds) => {
  await safeRedisSetEx(cacheKey, serializeCacheValue(payload), ttlSeconds);
};

const safeRedisScanKeys = async (pattern) => {
  const collectedKeys = [];
  let cursor = "0";

  try {
    do {
      const [nextCursor, keys] = await redisClient.scan(
        cursor,
        "MATCH",
        pattern,
        "COUNT",
        100,
      );
      cursor = nextCursor;
      collectedKeys.push(...keys);
    } while (cursor !== "0");
  } catch (error) {
    logger.warn("Redis SCAN failed, skipping cache pattern cleanup", {
      pattern,
      error,
    });
    return [];
  }

  return collectedKeys;
};

const invalidatePostCaches = async ({ authorId, postId }) => {
  const listPatterns = [
    `${CACHE_NAMESPACE}:posts:all:page:*`,
    `${CACHE_NAMESPACE}:posts:author:${authorId}:list:page:*`,
  ];
  const listKeys = await Promise.all(
    listPatterns.map((pattern) => safeRedisScanKeys(pattern)),
  );

  const keysToDelete = [...listKeys.flat()];

  if (postId) {
    keysToDelete.push(getPostByIdCacheKey(authorId, postId));
  }

  if (keysToDelete.length === 0) {
    return;
  }

  await Promise.all(keysToDelete.map((key) => safeRedisDel(key)));
};

export const getAllPosts = async (authorId, page = 1, limit = 10) => {
  const cacheKey = getPostListCacheKey(authorId, page, limit);
  const lockKey = getLockKey(cacheKey);
  const cachedPosts = await readCachePayload(cacheKey);
  if (cachedPosts) {
    return { ...cachedPosts, source: "cache" };
  }

  const lockAcquired = await safeAcquireLock(lockKey);

  if (!lockAcquired) {
    const cachedAfterWaitRaw = await readCacheWithLockRetry(cacheKey);
    const cachedAfterWait = cachedAfterWaitRaw
      ? deserializeCacheValue(cachedAfterWaitRaw, cacheKey)
      : null;
    if (cachedAfterWait) {
      return { ...cachedAfterWait, source: "cache" };
    }
  }

  try {
    const where = authorId ? { authorId } : undefined;
    const [posts, totalCount] = await Promise.all([
      prisma.post.findMany({
        where,
        orderBy: { id: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.post.count({ where }),
    ]);

    const payload = {
      posts,
      count: totalCount,
      page,
      limit,
      totalPages: Math.ceil(totalCount / limit),
    };
    await writeCachePayload(cacheKey, payload, getCacheTtlWithJitter());
    return { ...payload, source: "database" };
  } finally {
    if (lockAcquired) {
      await safeRedisDel(lockKey);
    }
  }
};

export const createPost = async ({ title, content, image, authorId }) => {
  const post = await prisma.post.create({
    data: {
      title,
      content,
      image,
      authorId,
    },
  });

  await invalidatePostCaches({ authorId });
  return post;
};

export const getPostById = async (id, authorId) => {
  const cacheKey = getPostByIdCacheKey(authorId, id);
  const lockKey = getLockKey(cacheKey);
  const cachedPost = await readCachePayload(cacheKey);
  if (cachedPost !== null) {
    if (cachedPost.notFound === true) {
      return null;
    }
    return { post: cachedPost, source: "cache" };
  }

  const lockAcquired = await safeAcquireLock(lockKey);

  if (!lockAcquired) {
    const cachedAfterWaitRaw = await readCacheWithLockRetry(cacheKey);
    const cachedAfterWait = cachedAfterWaitRaw
      ? deserializeCacheValue(cachedAfterWaitRaw, cacheKey)
      : null;
    if (cachedAfterWait) {
      if (cachedAfterWait.notFound === true) {
        return null;
      }
      return { post: cachedAfterWait, source: "cache" };
    }
  }

  try {
    const post = await prisma.post.findFirst({
      where: { id, authorId },
    });
    if (!post) {
      await writeCachePayload(
        cacheKey,
        { notFound: true },
        NOT_FOUND_CACHE_TTL_SECONDS,
      );
      return null;
    }

    await writeCachePayload(cacheKey, post, getCacheTtlWithJitter());
    return { post, source: "database" };
  } finally {
    if (lockAcquired) {
      await safeRedisDel(lockKey);
    }
  }
};

export const updatePost = async (id, authorId, { title, content, image }) => {
  const post = await prisma.post.findFirst({
    where: { id, authorId },
  });

  if (!post) {
    return null;
  }

  const updatedPost = await prisma.post.update({
    where: { id },
    data: { title, content, image },
  });
  await invalidatePostCaches({ authorId, postId: id });
  return updatedPost;
};
