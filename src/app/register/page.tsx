"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { AuthShell } from "@/components/shared/AuthShell";
import SIngleImageUploader from "@/components/shared/SIngleImageUploader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { API_BASE_URL } from "@/lib/constants";
import {
  getErrorMessage,
  useRegisterMutation,
  useUpdateProfileMutation,
} from "@/store/api/tradoraApi";

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  phone: z.string().optional(),
  password: z.string().min(8),
});

type RegisterValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const t = useTranslations("auth");
  const tVal = useTranslations("validation");
  const router = useRouter();
  const [registerUser, { isLoading }] = useRegisterMutation();
  const [updateProfile, { isLoading: uploadingAvatar }] = useUpdateProfileMutation();
  const [googleLoading, setGoogleLoading] = useState(false);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarResetKey, setAvatarResetKey] = useState(0);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: RegisterValues) => {
    try {
      await registerUser(values).unwrap();

      if (avatarFile) {
        const formData = new FormData();
        formData.append("avatar", avatarFile);
        try {
          await updateProfile(formData).unwrap();
        } catch (uploadError) {
          setAvatarFile(null);
          setAvatarResetKey((key) => key + 1);
          toast.error(
            `Account created, but photo upload failed: ${getErrorMessage(
              uploadError,
              "You can add it later from Profile."
            )}`
          );
          router.push("/dashboard/organizations");
          router.refresh();
          return;
        }
      }

      toast.success(t("registerSuccess"));
      router.push("/dashboard/organizations");
      router.refresh();
    } catch (err) {
      toast.error(getErrorMessage(err, "Registration failed"));
    }
  };

  const handleGoogleLogin = async () => {
    try {
      setGoogleLoading(true);
      const res = await fetch(`${API_BASE_URL}/auth/sign-in/social`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "google",
          callbackURL: `${window.location.origin}/dashboard`,
        }),
      });
      const json = (await res.json()) as { url?: string; message?: string };
      if (!res.ok || !json.url) throw new Error(json.message || "Google OAuth unavailable");
      window.location.href = json.url;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Google login failed");
      setGoogleLoading(false);
    }
  };

  return (
    <AuthShell
      title={t("createAccount")}
      subtitle={t("registerSubtitle")}
      footer={
        <>
          {t("hasAccount")}{" "}
          <Link href="/login" className="font-medium text-primary hover:underline">
            Sign In
          </Link>
        </>
      }
    >
      <div className="space-y-4">
        <Button
          type="button"
          variant="outline"
          className="w-full gap-2"
          onClick={() => void handleGoogleLogin()}
          disabled={googleLoading}
        >
          {googleLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <GoogleIcon className="h-4 w-4" />
          )}
          {t("continueWithGoogle")}
        </Button>

        <div className="relative flex items-center gap-3 text-xs uppercase text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          <span>{t("orContinueWith")}</span>
          <span className="h-px flex-1 bg-border" />
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
          <div className="space-y-1.5">
            <Label htmlFor="name">{t("fullName")}</Label>
            <Input id="name" placeholder="Samio Hasan" autoComplete="name" {...register("name")} />
            {errors.name && <p className="text-xs text-destructive">{tVal("required")}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email">{t("email")}</Label>
            <Input
              id="email"
              type="email"
              placeholder="name@company.com"
              autoComplete="email"
              {...register("email")}
            />
            {errors.email && <p className="text-xs text-destructive">{tVal("invalidEmail")}</p>}
          </div>

          <div className="space-y-1.5">
            <Label>Profile photo (optional)</Label>
            <SIngleImageUploader
              label="Profile photo"
              resetKey={avatarResetKey}
              onChange={setAvatarFile}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="phone">{t("phone")}</Label>
            <Input id="phone" placeholder="+88017... / +1..." autoComplete="tel" {...register("phone")} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">{t("password")}</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              {...register("password")}
            />
            {errors.password && (
              <p className="text-xs text-destructive">{tVal("minPassword")}</p>
            )}
          </div>

          <Button type="submit" className="w-full" disabled={isLoading || uploadingAvatar}>
            {(isLoading || uploadingAvatar) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Create Account
          </Button>
        </form>
      </div>
    </AuthShell>
  );
}

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.99.66-2.26 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1a11 11 0 0 0-9.82 6.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38Z"
      />
    </svg>
  );
}
