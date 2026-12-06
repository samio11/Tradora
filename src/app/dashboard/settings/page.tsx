"use client";

import { useEffect, useState } from "react";
import { Settings, Building2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { RemoteImage } from "@/components/shared/RemoteImage";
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
import {
  getErrorMessage,
  useUpdateOrganizationMutation,
  useUploadOrganizationLogoMutation,
} from "@/store/api/tradoraApi";

export default function SettingsPage() {
  const { activeOrganization, refetchUser } = useUser();
  const [updateOrg, { isLoading }] = useUpdateOrganizationMutation();
  const [uploadLogo, { isLoading: uploadingLogo }] = useUploadOrganizationLogoMutation();
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoResetKey, setLogoResetKey] = useState(0);

  const [form, setForm] = useState({
    name: "",
    businessType: "",
    country: "Bangladesh",
    currency: "BDT" as "BDT" | "USD",
    timezone: "Asia/Dhaka",
    phone: "",
    email: "",
    address: "",
    city: "",
    state: "",
    zipCode: "",
    defaultTaxRate: "0",
    allowNegativeStock: false,
  });

  useEffect(() => {
    if (activeOrganization) {
      setForm({
        name: activeOrganization.name,
        businessType: activeOrganization.businessType,
        country: activeOrganization.country,
        currency: activeOrganization.currency,
        timezone: activeOrganization.timezone,
        phone: activeOrganization.phone ?? "",
        email: activeOrganization.email ?? "",
        address: activeOrganization.address ?? "",
        city: activeOrganization.city ?? "",
        state: activeOrganization.state ?? "",
        zipCode: activeOrganization.zipCode ?? "",
        defaultTaxRate: activeOrganization.defaultTaxRate,
        allowNegativeStock: activeOrganization.allowNegativeStock,
      });
    }
  }, [activeOrganization]);

  if (!activeOrganization) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateOrg({
        id: activeOrganization.id,
        body: {
          ...form,
          defaultTaxRate: Number(form.defaultTaxRate || 0),
        },
      }).unwrap();
      toast.success("Organization settings saved");
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to update settings"));
    }
  };

  const handleUploadLogo = async () => {
    if (!logoFile) return;
    const fd = new FormData();
    fd.append("logo", logoFile);
    try {
      await uploadLogo({ id: activeOrganization.id, formData: fd }).unwrap();
      toast.success("Organization logo updated");
      setLogoFile(null);
      setLogoResetKey((key) => key + 1);
      await refetchUser();
    } catch (err) {
      toast.error(getErrorMessage(err, "Logo upload failed"));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Organization Settings"
        subtitle="Configure regional defaults for Bangladesh (BDT) or USA (USD), tax rate, and inventory rules."
        icon={<Settings className="h-5 w-5" />}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <SectionCard
          title={
            <span className="flex items-center gap-2">
              <Settings className="h-4 w-4 text-primary" />
              Regional &amp; Operational Settings
            </span>
          }
          className="lg:col-span-2"
        >
          <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Organization Name</Label>
                <Input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Business Type</Label>
                <Input
                  required
                  value={form.businessType}
                  onChange={(e) => setForm({ ...form, businessType: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Country</Label>
                <Input
                  value={form.country}
                  onChange={(e) => setForm({ ...form, country: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Currency</Label>
                <Select
                  value={form.currency}
                  onValueChange={(v) => setForm({ ...form, currency: v as "BDT" | "USD" })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="BDT">BDT (৳)</SelectItem>
                    <SelectItem value="USD">USD ($)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Timezone</Label>
                <Input
                  value={form.timezone}
                  onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Default Tax Rate (%)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={form.defaultTaxRate}
                  onChange={(e) => setForm({ ...form, defaultTaxRate: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Phone</Label>
                <Input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Street Address</Label>
                <Input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>City</Label>
                <Input
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>State / ZIP Code</Label>
                <Input
                  value={`${form.state} ${form.zipCode}`.trim()}
                  onChange={(e) => setForm({ ...form, zipCode: e.target.value })}
                />
              </div>

              <div className="flex items-center gap-2 sm:col-span-2">
                <input
                  id="allowNegativeStock"
                  type="checkbox"
                  checked={form.allowNegativeStock}
                  onChange={(e) =>
                    setForm({ ...form, allowNegativeStock: e.target.checked })
                  }
                  className="h-4 w-4 rounded border"
                />
                <Label htmlFor="allowNegativeStock" className="text-sm font-normal">
                  Allow negative inventory levels during stock deductions
                </Label>
              </div>

              <div className="sm:col-span-2">
                <Button type="submit" disabled={isLoading}>
                  {isLoading ? "Saving..." : "Save Organization Settings"}
                </Button>
              </div>
            </form>
        </SectionCard>

        <SectionCard
          title={
            <span className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-primary" />
              Organization Logo
            </span>
          }
        >
          <div className="space-y-4">
            {activeOrganization.logo && (
              <RemoteImage
                src={activeOrganization.logo}
                alt={activeOrganization.name}
                fallback={<Building2 className="h-6 w-6" aria-hidden="true" />}
                className="h-20 w-20 rounded-xl border bg-white object-contain p-1"
              />
            )}
            <SIngleImageUploader
              value={activeOrganization.logo}
              label="Organization logo"
              resetKey={logoResetKey}
              onChange={setLogoFile}
            />
            <Button
              onClick={() => void handleUploadLogo()}
              disabled={!logoFile || uploadingLogo}
              className="w-full"
            >
              {uploadingLogo ? "Uploading..." : "Upload Logo"}
            </Button>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
