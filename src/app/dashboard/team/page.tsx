"use client";

import { useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { Mail, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DataTable } from "@/components/shared/DataTable";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { hasPermission } from "@/lib/constants";
import {
  getErrorMessage,
  useCancelInvitationMutation,
  useGetInvitationsQuery,
  useGetMembersQuery,
  useInviteMemberMutation,
  useRemoveMemberMutation,
  useUpdateMemberRoleMutation,
} from "@/store/api/tradoraApi";
import { Invitation, OrgMember } from "@/types";

export default function TeamPage() {
  const { activeOrganization, memberRole, user } = useUser();
  const canInvite = hasPermission(memberRole, "org:invite");
  const canManage = hasPermission(memberRole, "org:manage_members");

  const { data: membersData, isLoading: loadingMembers } = useGetMembersQuery(undefined, {
    skip: !activeOrganization,
  });
  const { data: invitesData, isLoading: loadingInvites } = useGetInvitationsQuery(undefined, {
    skip: !activeOrganization || !canInvite,
  });

  const [inviteMember, { isLoading: inviting }] = useInviteMemberMutation();
  const [updateRole] = useUpdateMemberRoleMutation();
  const [removeMember, { isLoading: removing }] = useRemoveMemberMutation();
  const [cancelInvite] = useCancelInvitationMutation();

  const [openInvite, setOpenInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("STAFF");
  const [removeId, setRemoveId] = useState<string | null>(null);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await inviteMember({ email: inviteEmail, role: inviteRole }).unwrap();
      toast.success("Invitation sent");
      setOpenInvite(false);
      setInviteEmail("");
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to invite member"));
    }
  };

  const memberColumns: ColumnDef<OrgMember>[] = [
    {
      accessorKey: "user.name",
      header: "Member",
      cell: ({ row }) => (
        <div className="flex items-center gap-2.5">
          <UserAvatar
            name={row.original.user.name || row.original.user.email}
            src={row.original.user.image}
            className="h-8 w-8 text-[11px]"
          />
          <div className="min-w-0">
            <p className="truncate font-medium">{row.original.user.name}</p>
            <p className="truncate text-xs text-muted-foreground">{row.original.user.email}</p>
          </div>
        </div>
      ),
    },
    {
      accessorKey: "role",
      header: "Role",
      cell: ({ row }) =>
        canManage && row.original.userId !== user?.id ? (
          <Select
            value={row.original.role}
            onValueChange={async (role) => {
              try {
                await updateRole({ memberId: row.original.id, role }).unwrap();
                toast.success("Member role updated");
              } catch (err) {
                toast.error(getErrorMessage(err, "Role update failed"));
              }
            }}
          >
            <SelectTrigger className="h-8 w-32 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {memberRole === "OWNER" && <SelectItem value="OWNER">OWNER</SelectItem>}
              <SelectItem value="ADMIN">ADMIN</SelectItem>
              <SelectItem value="MANAGER">MANAGER</SelectItem>
              <SelectItem value="STAFF">STAFF</SelectItem>
            </SelectContent>
          </Select>
        ) : (
          <Badge variant="secondary">{row.original.role}</Badge>
        ),
    },
    {
      accessorKey: "createdAt",
      header: "Joined",
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {new Date(row.original.createdAt).toLocaleDateString()}
        </span>
      ),
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) =>
        canManage && row.original.userId !== user?.id ? (
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8 text-destructive"
            onClick={() => setRemoveId(row.original.id)}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        ) : null,
    },
  ];

  const inviteColumns: ColumnDef<Invitation>[] = [
    { accessorKey: "email", header: "Email" },
    {
      accessorKey: "role",
      header: "Role",
      cell: ({ row }) => <Badge variant="outline">{row.original.role}</Badge>,
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      accessorKey: "expiresAt",
      header: "Expires",
      cell: ({ row }) => new Date(row.original.expiresAt).toLocaleDateString(),
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) =>
        row.original.status === "PENDING" ? (
          <Button
            size="sm"
            variant="ghost"
            className="h-7 text-xs text-destructive"
            onClick={async () => {
              try {
                await cancelInvite(row.original.id).unwrap();
                toast.success("Invitation cancelled");
              } catch (err) {
                toast.error(getErrorMessage(err));
              }
            }}
          >
            Cancel
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team & Roles"
        subtitle="Manage organization members and role-based access control."
        icon={<UserPlus className="h-5 w-5" />}
        actions={
          canInvite && (
            <Button size="sm" onClick={() => setOpenInvite(true)} className="gap-1.5">
              <UserPlus className="h-4 w-4" />
              Invite Member
            </Button>
          )
        }
      />

      <DataTable
        columns={memberColumns}
        data={membersData?.data ?? []}
        isLoading={loadingMembers}
      />

      {canInvite && (
        <div className="space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Mail className="h-4 w-4 text-muted-foreground" />
            Invitations
          </h2>
          <DataTable
            columns={inviteColumns}
            data={invitesData?.data ?? []}
            isLoading={loadingInvites}
            emptyTitle="No invitations"
            emptyDescription="Invite team members by email to collaborate in this workspace."
          />
        </div>
      )}

      <Dialog open={openInvite} onOpenChange={setOpenInvite}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Invite Team Member</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleInvite} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Email Address</Label>
              <Input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="colleague@company.com"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Role</Label>
              <Select value={inviteRole} onValueChange={setInviteRole}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                {memberRole === "OWNER" && <SelectItem value="ADMIN">ADMIN</SelectItem>}
                  <SelectItem value="MANAGER">MANAGER</SelectItem>
                  <SelectItem value="STAFF">STAFF</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpenInvite(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={inviting}>
                {inviting ? "Sending..." : "Send Invitation"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(removeId)}
        onOpenChange={(o) => !o && setRemoveId(null)}
        loading={removing}
        onConfirm={async () => {
          if (!removeId) return;
          try {
            await removeMember(removeId).unwrap();
            toast.success("Member removed");
            setRemoveId(null);
          } catch (err) {
            toast.error(getErrorMessage(err));
          }
        }}
      />
    </div>
  );
}
