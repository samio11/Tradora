import { v2 as cloudinary, UploadApiResponse } from "cloudinary";
import config from "../../app/config/index.js";
import { AppError } from "../../app/errors/AppError.js";
import { logger } from "../../app/config/logger.js";

const isCloudinaryConfigured = Boolean(
  config.CLOUDINARY_CLOUD_NAME && config.CLOUDINARY_API_KEY && config.CLOUDINARY_API_SECRET
);

if (isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: config.CLOUDINARY_CLOUD_NAME,
    api_key: config.CLOUDINARY_API_KEY,
    api_secret: config.CLOUDINARY_API_SECRET,
  });
}

export const uploadImageBuffer = async (
  buffer: Buffer,
  folder: string,
  originalName: string
): Promise<{ url: string; publicId: string }> => {
  if (!isCloudinaryConfigured) {
    throw new AppError(
      503,
      "Cloudinary is not configured. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET."
    );
  }

  const sanitizedName = originalName
    .toLowerCase()
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-z0-9-_]/g, "-");

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `tradora/${folder}`,
        public_id: `${Date.now()}-${sanitizedName}`,
        resource_type: "image",
      },
      (error, result?: UploadApiResponse) => {
        if (error || !result) {
          logger.error({ error }, "Cloudinary upload failed");
          return reject(new AppError(502, "Failed to upload image to Cloudinary"));
        }
        resolve({ url: result.secure_url, publicId: result.public_id });
      }
    );
    stream.end(buffer);
  });
};

export const deleteImageFromCloudinary = async (url: string): Promise<void> => {
  if (!isCloudinaryConfigured || !url) return;

  try {
    const regex = /\/upload\/(?:v\d+\/)?(.+)\.[a-zA-Z0-9]+$/;
    const match = url.match(regex);
    if (match?.[1]) {
      await cloudinary.uploader.destroy(match[1]);
    }
  } catch (err) {
    logger.warn({ err, url }, "Failed deleting image from Cloudinary");
  }
};
