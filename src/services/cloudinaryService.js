import { v2 as cloudinary } from "cloudinary";
import logger from "../utils/logger.js";

let isConfigured = false;

const getCloudinaryConfig = () => ({
  cloudName: process.env.CLOUDINARY_CLOUD_NAME,
  apiKey: process.env.CLOUDINARY_API_KEY,
  apiSecret: process.env.CLOUDINARY_API_SECRET,
});

const ensureCloudinaryConfigured = () => {
  if (isConfigured) {
    return;
  }

  const { cloudName, apiKey, apiSecret } = getCloudinaryConfig();
  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error(
      "Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET.",
    );
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
  });

  isConfigured = true;
};

export const uploadPostImageFromBase64 = async (imageBase64, authorId) => {
  ensureCloudinaryConfigured();

  const result = await cloudinary.uploader.upload(imageBase64, {
    folder: "blog-posts",
    resource_type: "image",
    public_id: `${authorId}-${Date.now()}`,
    overwrite: false,
  });

  logger.info("Image uploaded to Cloudinary", { publicId: result.public_id });
  return result.secure_url;
};

const extractPublicIdFromCloudinaryUrl = (imageUrl) => {
  if (!imageUrl || typeof imageUrl !== "string") {
    return null;
  }

  const marker = "/upload/";
  const markerIndex = imageUrl.indexOf(marker);
  if (markerIndex === -1) {
    return null;
  }

  const afterUpload = imageUrl.slice(markerIndex + marker.length);
  const withoutVersion = afterUpload.replace(/^v\d+\//, "");
  const dotIndex = withoutVersion.lastIndexOf(".");
  if (dotIndex === -1) {
    return withoutVersion;
  }

  return withoutVersion.slice(0, dotIndex);
};

export const deletePostImageByUrl = async (imageUrl) => {
  const publicId = extractPublicIdFromCloudinaryUrl(imageUrl);
  if (!publicId) {
    return;
  }

  try {
    ensureCloudinaryConfigured();
    await cloudinary.uploader.destroy(publicId, {
      resource_type: "image",
      invalidate: true,
    });
    logger.info("Image deleted from Cloudinary", { publicId });
  } catch (error) {
    logger.warn("Cloudinary image delete failed", { imageUrl, error });
  }
};

