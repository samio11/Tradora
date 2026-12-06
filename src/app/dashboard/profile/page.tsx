"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { UserCircle } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionCard } from "@/components/shared/SectionCard";
import SIngleImageUploader from "@/components/shared/SIngleImageUploader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useUser } from "@/context/UserContext";
import { getErrorMessage, useUpdateProfileMutation } from "@/store/api/tradoraApi";

export default function ProfilePage() {
  const router = useRouter();
  const { setTheme } = useTheme();
  const { user, refetchUser } = useUser();
  const [updateProfile, { isLoading }] = useUpdateProfileMutation();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState<"en" | "bn">("en");
  const [preferredTheme, setPreferredTheme] = useState<"light" | "dark" | "system">("system");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarResetKey, setAvatarResetKey] = useState(0);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setPhone(user.phone ?? "");
      setPreferredLanguage(user.preferredLanguage === "bn" ? "bn" : "en");
      setPreferredTheme(
        user.preferredTheme === "light" || user.preferredTheme === "dark"
          ? user.preferredTheme
          : "system"
      );
    }
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      fd.append("name", name);
      if (phone) fd.append("phone", phone);
      fd.append("preferredLanguage", preferredLanguage);
      fd.append("preferredTheme", preferredTheme);
      if (avatarFile) fd.append("avatar", avatarFile);

      await updateProfile(fd).unwrap();
      setAvatarFile(null);
      setAvatarResetKey((key) => key + 1);
      await refetchUser();
      document.cookie = `TRADORA_LOCALE=${preferredLanguage}; path=/; max-age=31536000; SameSite=Lax`;
      setTheme(preferredTheme);
      toast.success("Profile updated successfully");
      router.refresh();
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to update profile"));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profile & Preferences"
        subtitle="Manage your personal information, language (English / বাংলা), and theme preference."
        icon={<UserCircle className="h-5 w-5" />}
      />

      <SectionCard
        title={
          <span className="flex items-center gap-2">
            <UserCircle className="h-4 w-4 text-primary" />
            Account Details
          </span>
        }
        className="max-w-2xl"
      >
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Full Name</Label>
                <Input required value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Email</Label>
                <Input disabled value={user?.email ?? ""} />
              </div>
              <div className="space-y-1.5">
                <Label>Phone</Label>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Language</Label>
                <Select
                  value={preferredLanguage}
                  onValueChange={(v) => setPreferredLanguage(v as "en" | "bn")}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="en">English (en)</SelectItem>
                    <SelectItem value="bn">বাংলা (bn)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Theme</Label>
                <Select
                  value={preferredTheme}
                  onValueChange={(v) =>
                    setPreferredTheme(v as "light" | "dark" | "system")
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="light">Light</SelectItem>
                    <SelectItem value="dark">Dark</SelectItem>
                    <SelectItem value="system">System Default</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Avatar Image</Label>
              <SIngleImageUploader
                value={user?.image}
                label="Profile photo"
                resetKey={avatarResetKey}
                onChange={setAvatarFile}
              />
            </div>

            <Button type="submit" disabled={isLoading}>
              {isLoading ? "Saving..." : "Save Profile"}
            </Button>
          </form>
      </SectionCard>
    </div>
  );
}
