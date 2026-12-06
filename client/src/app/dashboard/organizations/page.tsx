"use client";

import { useState } from "react";
import { Building2, Check, Plus, Trash2 } from "lucide-react";
import { useDispatch } from "react-redux";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { RemoteImage } from "@/components/shared/RemoteImage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { MARKET_PRESETS } from "@/lib/constants";
import {
  getErrorMessage,
  useCreateOrganizationMutation,
  useDeleteOrganizationMutation,
  useSwitchOrganizationMutation,
} from "@/store/api/tradoraApi";
import { setActiveOrgContext } from "@/store/slices/appSlice";

export default function OrganizationsPage() {
  const dispatch = useDispatch();
  const { activeOrganization, organizations } = useUser();
  const [createOrg, { isLoading: creating }] = useCreateOrganizationMutation();
  const [switchOrg] = useSwitchOrganizationMutation();
  const [deleteOrg, { isLoading: deleting }] = useDeleteOrganizationMutation();

  const [openCreate, setOpenCreate] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    businessType: "Wholesale & Distribution",
    country: "Bangladesh",
    currency: "BDT" as "BDT" | "USD",
    timezone: "Asia/Dhaka",
    phone: "",
    email: "",
    address: "",
    city: "",
    state: "",
    zipCode: "",
    defaultTaxRate: "7.5",
  });

  const applyMarketPreset = (country: "Bangladesh" | "United States") => {
    const preset = MARKET_PRESETS[country];
    setForm((prev) => ({
      ...prev,
      country: preset.country,
      currency: preset.currency,
      timezone: preset.timezone,
      defaultTaxRate: String(preset.defaultTaxRate),
    }));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await createOrg({
        ...form,
        defaultTaxRate: Number(form.defaultTaxRate || 0),
      }).unwrap();
      dispatch(setActiveOrgContext({ organizationId: res.data.id, role: "OWNER" }));
      toast.success("Organization created and activated");
      setOpenCreate(false);
      setForm({
        name: "",
        businessType: "Wholesale & Distribution",
        country: "Bangladesh",
        currency: "BDT",
        timezone: "Asia/Dhaka",
        phone: "",
        email: "",
        address: "",
        city: "",
        state: "",
        zipCode: "",
        defaultTaxRate: "7.5",
      });
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to create organization"));
    }
  };

  const handleSwitch = async (id: string, role: "OWNER" | "ADMIN" | "MANAGER" | "STAFF") => {
    try {
      await switchOrg(id).unwrap();
      dispatch(setActiveOrgContext({ organizationId: id, role }));
      toast.success("Switched active workspace");
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to switch workspace"));
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteOrg(deleteId).unwrap();
      toast.success("Organization archived");
      setDeleteId(null);
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to archive organization"));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Organizations"
        subtitle="Manage multi-tenant business workspaces for Bangladesh (BDT) and USA (USD)."
        icon={<Building2 className="h-5 w-5" />}
        actions={
          <Button size="sm" onClick={() => setOpenCreate(true)} className="gap-1.5">
            <Plus className="h-4 w-4" />
            New Organization
          </Button>
        }
      />

      {organizations.length === 0 ? (
        <EmptyState
          title="No organizations yet"
          description="Create your first organization workspace to start tracking suppliers, inventory, and orders."
          icon={<Building2 className="h-6 w-6" />}
          action={
            <Button onClick={() => setOpenCreate(true)}>Create Organization</Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {organizations.map(({ organization: org, role }) => {
            const isActive = org.id === activeOrganization?.id;
            return (
              <Card
                key={org.id}
                className={
                  isActive
                    ? "hover-lift border-primary/60 shadow-md shadow-primary/5 ring-1 ring-inset ring-primary/10"
                    : "hover-lift shadow-xs"
                }
              >
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <RemoteImage
                        src={org.logo}
                        alt={org.name}
                        fallback={<Building2 className="h-4 w-4" aria-hidden="true" />}
                        className="h-9 w-9 shrink-0 rounded-lg border bg-white object-contain p-0.5"
                      />
                      <CardTitle className="truncate text-base">{org.name}</CardTitle>
                    </div>
                    <Badge variant={isActive ? "default" : "secondary"}>{role}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{org.businessType}</p>
                </CardHeader>
                <CardContent className="space-y-1 text-xs text-muted-foreground">
                  <p>
                    Market: <strong className="text-foreground">{org.country}</strong> ({org.currency})
                  </p>
                  <p>Timezone: {org.timezone}</p>
                  <p>Default Tax: {org.defaultTaxRate}%</p>
                </CardContent>
                <CardFooter className="flex justify-between gap-2 border-t border-border/60 pt-3">
                  <Button
                    size="sm"
                    variant={isActive ? "secondary" : "default"}
                    disabled={isActive}
                    onClick={() => void handleSwitch(org.id, role)}
                    className="gap-1.5"
                  >
                    {isActive && <Check className="h-3.5 w-3.5" />}
                    {isActive ? "Active" : "Switch"}
                  </Button>
                  {role === "OWNER" && (
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 text-destructive"
                      onClick={() => setDeleteId(org.id)}
                      aria-label="Archive organization"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={openCreate} onOpenChange={setOpenCreate}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Create Organization Workspace</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Organization Name</Label>
                <Input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Dhaka Textile Supply Co."
                />
              </div>

              <div className="space-y-1.5">
                <Label>Market Region</Label>
                <Select
                  value={form.country === "United States" ? "United States" : "Bangladesh"}
                  onValueChange={(v) =>
                    applyMarketPreset(v as "Bangladesh" | "United States")
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Bangladesh">Bangladesh (BDT ৳)</SelectItem>
                    <SelectItem value="United States">United States (USD $)</SelectItem>
                  </SelectContent>
                </Select>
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
                  placeholder={form.currency === "BDT" ? "+88017..." : "+1212..."}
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
                <Label>Address</Label>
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
                <Label>State / ZIP</Label>
                <Input
                  value={form.zipCode}
                  onChange={(e) => setForm({ ...form, zipCode: e.target.value })}
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpenCreate(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={creating}>
                {creating ? "Creating..." : "Create Organization"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(o) => !o && setDeleteId(null)}
        onConfirm={handleDelete}
        loading={deleting}
      />
    </div>
  );
}
