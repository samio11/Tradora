import { z } from "zod";

export const updateProfileSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(100).optional(),
    phone: z.string().trim().max(30).optional().nullable(),
    preferredLanguage: z.enum(["en", "bn"]).optional(),
    preferredTheme: z.enum(["light", "dark", "system"]).optional(),
  }),
});

export const inviteMemberSchema = z.object({
  body: z.object({
    email: z.string().trim().email("Valid email is required").toLowerCase(),
    role: z.enum(["ADMIN", "MANAGER", "STAFF"]),
  }),
});

export const acceptInvitationSchema = z.object({
  body: z.object({
    token: z.string().trim().min(10, "Invitation token is required"),
  }),
});

export const updateMemberRoleSchema = z.object({
  body: z.object({
    role: z.enum(["OWNER", "ADMIN", "MANAGER", "STAFF"]),
  }),
});
