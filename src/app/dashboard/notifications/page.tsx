"use client";

import { useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { useUser } from "@/context/UserContext";
import {
  getErrorMessage,
  useGetNotificationsQuery,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
} from "@/store/api/tradoraApi";

export default function NotificationsPage() {
  const { activeOrganization } = useUser();
  const [unreadOnly, setUnreadOnly] = useState(false);

  const { data, isLoading } = useGetNotificationsQuery(
    { unreadOnly: unreadOnly ? "true" : undefined, limit: 50 },
    { skip: !activeOrganization }
  );
  const [markRead] = useMarkNotificationReadMutation();
  const [markAllRead, { isLoading: markingAll }] = useMarkAllNotificationsReadMutation();

  const items = data?.data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        subtitle="Low stock alerts, order updates, and shipment status notifications."
        icon={<Bell className="h-5 w-5" />}
        actions={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={unreadOnly ? "default" : "outline"}
              onClick={() => setUnreadOnly(!unreadOnly)}
            >
              {unreadOnly ? "Showing Unread" : "Show Unread Only"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={markingAll}
              onClick={async () => {
                try {
                  await markAllRead().unwrap();
                  toast.success("All notifications marked as read");
                } catch (err) {
                  toast.error(getErrorMessage(err));
                }
              }}
              className="gap-1.5"
            >
              <CheckCheck className="h-4 w-4" />
              Mark All Read
            </Button>
          </div>
        }
      />

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-xl border border-border/70 bg-card" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title="You're all caught up"
          description="No notifications match your current filter."
          icon={<Bell className="h-6 w-6" />}
        />
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <div
              key={n.id}
              className={`flex flex-col justify-between gap-3 rounded-xl border bg-card p-4 shadow-xs transition sm:flex-row sm:items-center ${
                n.isRead
                  ? "border-border/70 opacity-80"
                  : "border-primary/30 ring-1 ring-inset ring-primary/10"
              }`}
            >
              <div className="flex items-start gap-3">
                <span
                  className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                    n.isRead ? "bg-muted-foreground/30" : "bg-primary"
                  }`}
                />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={n.type} />
                    <span className="text-sm font-semibold">{n.title}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">{n.message}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {new Date(n.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>
              {!n.isRead && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    try {
                      await markRead(n.id).unwrap();
                    } catch (err) {
                      toast.error(getErrorMessage(err));
                    }
                  }}
                >
                  Mark Read
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
