import express, { Router } from "express";
import { authenticate } from "../../app/middlewares/auth.middleware.js";
import { authRateLimiter } from "../../app/middlewares/rateLimiter.js";
import { validateRequest } from "../../app/middlewares/validateRequest.js";
import { authController } from "./auth.controller.js";
import { loginSchema, registerSchema } from "./auth.validation.js";

const router = Router();
const jsonParser = express.json({ limit: "1mb" });

/**
 * @openapi
 * /auth/register:
 *   post:
 *     tags: [Auth]
 *     summary: Register a new user account via Better Auth
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email, password]
 *             properties:
 *               name: { type: string }
 *               email: { type: string, format: email }
 *               password: { type: string, minLength: 8 }
 *               phone: { type: string }
 *               preferredLanguage: { type: string, enum: [en, bn] }
 *     responses:
 *       201:
 *         description: User registered
 */
router.post(
  "/register",
  authRateLimiter,
  jsonParser,
  validateRequest(registerSchema),
  authController.register
);

/**
 * @openapi
 * /auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Login with email and password via Better Auth
 *     security: []
 *     responses:
 *       200:
 *         description: Login successful
 */
router.post(
  "/login",
  authRateLimiter,
  jsonParser,
  validateRequest(loginSchema),
  authController.login
);

/**
 * @openapi
 * /auth/logout:
 *   post:
 *     tags: [Auth]
 *     summary: Logout current session
 *     responses:
 *       200:
 *         description: Logged out
 */
router.post("/logout", jsonParser, authController.logout);

/**
 * @openapi
 * /auth/me:
 *   get:
 *     tags: [Auth]
 *     summary: Get current authenticated user and organization memberships
 *     responses:
 *       200:
 *         description: User profile and organizations
 */
router.get("/me", authenticate, authController.getMe);

export const authCustomRoutes = router;
