"use client";

import { useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { ClipboardList, Plus } from "lucide-react";
import { toast } from "sonner";
import { DataTable } from "@/components/shared/DataTable";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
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
import { Textarea } from "@/components/ui/textarea";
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
  useCreateTaskMutation,
  useGetMembersQuery,
  useGetTasksQuery,
  useUpdateTaskMutation,
} from "@/store/api/tradoraApi";
import { TaskRecord } from "@/types";

export default function TasksPage() {
  const { activeOrganization, memberRole, user } = useUser();
  const canManage = hasPermission(memberRole, "task:manage");
  const { data, isLoading } = useGetTasksQuery(undefined, { skip: !activeOrganization });
  const { data: membersData } = useGetMembersQuery(undefined, {
    skip: !activeOrganization || !canManage,
  });
  const [createTask, { isLoading: isCreating }] = useCreateTaskMutation();
  const [updateTask] = useUpdateTaskMutation();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assignedToId, setAssignedToId] = useState("");
  const [dueDate, setDueDate] = useState("");

  const tasks = data?.data ?? [];
  const members = (membersData?.data ?? []).filter((member) => member.role !== "OWNER");
  const columns: ColumnDef<TaskRecord>[] = [
    {
      accessorKey: "title",
      header: "Task",
      cell: ({ row }) => (
        <div className="min-w-44">
          <p className="font-medium">{row.original.title}</p>
          {row.original.description && (
            <p className="mt-0.5 max-w-sm truncate text-xs text-muted-foreground">
              {row.original.description}
            </p>
          )}
        </div>
      ),
    },
    {
      accessorKey: "assignedTo.name",
      header: "Assigned to",
      cell: ({ row }) => row.original.assignedTo.name,
    },
    {
      accessorKey: "dueDate",
      header: "Due",
      cell: ({ row }) =>
        row.original.dueDate ? new Date(row.original.dueDate).toLocaleDateString() : "No due date",
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      id: "actions",
      header: "Update",
      cell: ({ row }) => {
        const task = row.original;
        const isAssignedToMe = task.assignedToId === user?.id;
        const canUpdate = canManage || (isAssignedToMe && memberRole === "STAFF");
        if (!canUpdate || task.status === "COMPLETED" || task.status === "CANCELLED") return null;
        const nextStatus = task.status === "OPEN" ? "IN_PROGRESS" : "COMPLETED";
        return (
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              try {
                await updateTask({ id: task.id, body: { status: nextStatus } }).unwrap();
                toast.success("Task updated");
              } catch (error) {
                toast.error(getErrorMessage(error));
              }
            }}
          >
            {nextStatus === "IN_PROGRESS" ? "Start task" : "Complete"}
          </Button>
        );
      },
    },
  ];

  const submitTask = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await createTask({
        title,
        description: description || undefined,
        assignedToId,
        dueDate: dueDate ? new Date(dueDate).toISOString() : null,
      }).unwrap();
      toast.success("Task assigned");
      setOpen(false);
      setTitle("");
      setDescription("");
      setAssignedToId("");
      setDueDate("");
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not assign task"));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={memberRole === "STAFF" ? "My Tasks" : "Team Tasks"}
        subtitle={
          memberRole === "STAFF"
            ? "Track and update work assigned to you."
            : "Assign and follow operational work across your organization."
        }
        icon={<ClipboardList className="h-5 w-5" />}
        actions={
          canManage ? (
            <Button size="sm" onClick={() => setOpen(true)} className="gap-1.5">
              <Plus className="h-4 w-4" />
              Assign task
            </Button>
          ) : undefined
        }
      />

      <DataTable
        columns={columns}
        data={tasks}
        isLoading={isLoading}
        emptyTitle="No tasks yet"
        emptyDescription={
          memberRole === "STAFF"
            ? "Tasks assigned to you will appear here."
            : "Create a task and assign it to a team member."
        }
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Assign a task</DialogTitle>
          </DialogHeader>
          <form onSubmit={submitTask} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="task-title">Task name</Label>
              <Input id="task-title" value={title} onChange={(event) => setTitle(event.target.value)} required minLength={2} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="task-description">Description</Label>
              <Textarea id="task-description" value={description} onChange={(event) => setDescription(event.target.value)} rows={3} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Assign to</Label>
                <Select value={assignedToId} onValueChange={setAssignedToId} required>
                  <SelectTrigger><SelectValue placeholder="Select a member" /></SelectTrigger>
                  <SelectContent>
                    {members.map((member) => (
                      <SelectItem key={member.userId} value={member.userId}>
                        {member.user.name || member.user.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="task-due-date">Due date</Label>
                <Input id="task-due-date" type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={isCreating || !assignedToId}>
                {isCreating ? "Assigning..." : "Assign task"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
