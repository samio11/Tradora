import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import config, { frontendOrigins } from "./index.js";
import prisma from "./prisma.js";
import {
  sendResetPasswordEmail,
  sendVerificationEmail,
} from "../../integrations/email/email.service.js";

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  secret: config.BETTER_AUTH_SECRET,
  baseURL: config.BACKEND_URL,
  basePath: "/api/v1/auth",
  trustedOrigins: [...frontendOrigins, config.BACKEND_URL],
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    async sendResetPassword({ user, url }) {
      await sendResetPasswordEmail(user.email, user.name, url);
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    async sendVerificationEmail({ user, url }) {
      await sendVerificationEmail(user.email, user.name, url);
    },
  },
  socialProviders:
    config.GOOGLE_CLIENT_ID && config.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: config.GOOGLE_CLIENT_ID,
            clientSecret: config.GOOGLE_CLIENT_SECRET,
          },
        }
      : undefined,
  user: {
    additionalFields: {
      phone: {
        type: "string",
        required: false,
      },
      preferredLanguage: {
        type: "string",
        required: false,
        defaultValue: "en",
      },
      preferredTheme: {
        type: "string",
        required: false,
        defaultValue: "system",
      },
      activeOrganizationId: {
        type: "string",
        required: false,
      },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // refresh every 24h
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5, // 5 min
    },
  },
  advanced: {
    defaultCookieAttributes: {
      httpOnly: true,
      sameSite: config.NODE_ENV === "production" ? "none" : "lax",
      secure: config.NODE_ENV === "production",
    },
  },
});

export type BetterAuthInstance = typeof auth;
