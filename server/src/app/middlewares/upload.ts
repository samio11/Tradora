import multer from "multer";
import { AppError } from "../errors/AppError.js";
import { isValidDocumentExtension } from "../../shared/helpers/sanitize.helper.js";

const ALLOWED_IMAGE_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const ALLOWED_DOC_MIME = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "text/csv",
  "application/csv",
  "application/vnd.ms-excel",
]);

export const uploadImage = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB per image
    files: 5,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME.has(file.mimetype)) {
      return cb(new AppError(400, "Only JPEG, PNG, WebP, and GIF images are allowed"));
    }
    cb(null, true);
  },
});

export const uploadDocument = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB per document
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const extType = isValidDocumentExtension(file.originalname);
    if (!extType) {
      return cb(new AppError(400, "Only PDF, DOCX, TXT, and CSV files are allowed"));
    }
    if (!ALLOWED_DOC_MIME.has(file.mimetype) && file.mimetype !== "application/octet-stream") {
      return cb(new AppError(400, `Unsupported document MIME type: ${file.mimetype}`));
    }
    cb(null, true);
  },
});
