import dotenv from "dotenv";
import path from "path";
import { z } from "zod";
import { getFrontendOrigins } from "./origins.js";

dotenv.config({ path: path.join(process.cwd(), ".env") });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  FRONTEND_URL: z.string().default("http://localhost:3000"),
  FRONTEND_URLS: z.string().default(""),
  BACKEND_URL: z.string().default("http://localhost:5000"),

  DATABASE_URL: z
    .string()
    .default("postgresql://postgres:postgres@localhost:5432/tradora?schema=public"),

  REDIS_URL: z.string().optional().default(""),
  REDIS_HOST: z.string().optional().default("localhost"),
  REDIS_PORT: z.coerce.number().int().positive().default(6379),
  REDIS_USERNAME: z.string().optional().default(""),
  REDIS_PASSWORD: z.string().optional().default(""),

  BETTER_AUTH_SECRET: z
    .string()
    .min(16)
    .default("tradora-dev-better-auth-secret-change-in-production"),
  BETTER_AUTH_URL: z.string().default("http://localhost:5000/api/v1/auth"),
  GOOGLE_CLIENT_ID: z.string().optional().default(""),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(""),

  SMTP_HOST: z
    .string()
    .optional()
    .default(process.env.EMAIL_SENDER_SMTP_HOST || ""),
  SMTP_PORT: z.coerce
    .number()
    .int()
    .positive()
    .default(Number(process.env.EMAIL_SENDER_SMTP_PORT || 465)),
  SMTP_SECURE: z
    .string()
    .optional()
    .default("true")
    .transform((v) => v === "true"),
  SMTP_USER: z
    .string()
    .optional()
    .default(process.env.EMAIL_SENDER_SMTP_USER || ""),
  SMTP_PASS: z
    .string()
    .optional()
    .default(process.env.EMAIL_SENDER_SMTP_PASS || ""),
  SMTP_FROM: z
    .string()
    .optional()
    .default(process.env.EMAIL_SENDER_SMTP_FROM || "Tradora <noreply@tradora.app>"),

  CLOUDINARY_CLOUD_NAME: z
    .string()
    .optional()
    .default(process.env.CLUDINARY_NAME || ""),
  CLOUDINARY_API_KEY: z.string().optional().default(""),
  CLOUDINARY_API_SECRET: z.string().optional().default(""),

  SUPER_ADMIN_EMAIL: z.string().optional().default("admin@tradora.app"),
  SUPER_ADMIN_PASSWORD: z.string().optional().default("Tradora@123"),

  AI_PROVIDER: z.enum(["openrouter", "gemini", "groq"]).default("openrouter"),
  OPENROUTER_API_KEY: z.string().optional().default(""),
  OPENROUTER_BASE_URL: z.string().default("https://openrouter.ai/api/v1"),
  AI_EMBEDDING_MODEL: z.string().default("nvidia/nemotron-3.5-embed-1b:free"),
  AI_TEXT_MODEL: z.string().default("baidu/ernie-5.5-flash-preview:free"),
  GEMINI_API_KEY: z.string().optional().default(""),
  GEMINI_CHAT_MODEL: z.string().default("gemini-2.5-flash"),
  GEMINI_EMBEDDING_MODEL: z.string().default("gemini-embedding-001"),
  GROQ_API_KEY: z.string().optional().default(""),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables:", parsed.error.flatten().fieldErrors);
  throw new Error("Environment validation failed");
}

// Fail fast in production if insecure development defaults are still in place.
if (parsed.data.NODE_ENV === "production") {
  const insecure: string[] = [];
  if (parsed.data.BETTER_AUTH_SECRET === "tradora-dev-better-auth-secret-change-in-production") {
    insecure.push("BETTER_AUTH_SECRET");
  }
  if (parsed.data.DATABASE_URL.includes("postgres:postgres@")) {
    insecure.push("DATABASE_URL");
  }
  if (parsed.data.SUPER_ADMIN_PASSWORD === "Tradora@123") {
    insecure.push("SUPER_ADMIN_PASSWORD");
  }
  if (insecure.length > 0) {
    throw new Error(
      `Refusing to start in production with insecure defaults for: ${insecure.join(", ")}. ` +
        "Set strong values via environment variables."
    );
  }

  // A localhost FRONTEND_URL in production means every browser cross-origin call
  // (and Better Auth origin check) will be rejected — warn loudly so it is not
  // mistaken for an application bug.
  if (/localhost|127\.0\.0\.1/i.test(parsed.data.FRONTEND_URL)) {
    console.warn(
      "[config] FRONTEND_URL still points at localhost in production. " +
        "Set FRONTEND_URL (and/or FRONTEND_URLS) to your deployed frontend origin, " +
        "otherwise browser requests will fail CORS."
    );
  }
}

export const config = parsed.data;
export const frontendOrigins = getFrontendOrigins(config.FRONTEND_URL, config.FRONTEND_URLS);
export default config;
