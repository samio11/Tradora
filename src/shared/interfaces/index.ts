import { Organization, Role, User } from "@prisma/client";

export interface AuthUserContext {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image?: string | null;
  phone?: string | null;
  preferredLanguage: string;
  preferredTheme: string;
  activeOrganizationId?: string | null;
}

export interface OrganizationContext {
  id: string;
  name: string;
  slug: string;
  country: string;
  currency: "BDT" | "USD";
  timezone: string;
  defaultTaxRate: string;
  allowNegativeStock: boolean;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthUserContext;
      authSession?: {
        id: string;
        token: string;
        expiresAt: Date;
        userId: string;
      };
      organization?: OrganizationContext;
      memberRole?: Role;
      rawOrganization?: Organization;
      rawUser?: User;
    }
  }
}
