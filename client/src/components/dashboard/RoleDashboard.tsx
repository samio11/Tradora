"use client";

import Link from "next/link";
import {
  AlertTriangle,
  Boxes,
  ClipboardList,
  Package,
  ShoppingCart,
  Truck,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionCard } from "@/components/shared/SectionCard";
import { StatCard } from "@/components/shared/StatCard";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatCurrency } from "@/lib/constants";

const PIE_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--muted-foreground)",
];

type Dict = Record<string, unknown>;

const asDict = (value: unknown): Dict => (value && typeof value === "object" ? (value as Dict) : {});
const asArr = (value: unknown): Dict[] => (Array.isArray(value) ? (value as Dict[]) : []);
const num = (value: unknown): number => (typeof value === "number" ? value : Number(value) || 0);
const text = (value: unknown, fallback = "—"): string =>
  typeof value === "string" || typeof value === "number" ? String(value) : fallback;

interface RoleDashboardProps {
  role: "MANAGER" | "STAFF";
  payload: Record<string, unknown> | undefined;
  currency: "BDT" | "USD";
  isLoading: boolean;
}

function Row({
  title,
  subtitle,
  trailing,
  status,
}: {
  title: string;
  subtitle?: string;
  trailing?: React.ReactNode;
  status?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background p-2.5">
      <div className="min-w-0">
        <p className="truncate text-xs font-medium">{title}</p>
        {subtitle && <p className="truncate text-[11px] text-muted-foreground">{subtitle}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {trailing}
        {status && <StatusBadge status={status} />}
      </div>
    </div>
  );
}

const Empty = ({ text: message }: { text: string }) => (
  <p className="py-2 text-xs text-muted-foreground">{message}</p>
);

function StatusPie({ data, empty }: { data: Dict[]; empty: string }) {
  if (data.length === 0) {
    return <div className="flex h-full items-center justify-center text-xs text-muted-foreground">{empty}</div>;
  }
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" outerRadius={72} label>
          {data.map((_, i) => (
            <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
          ))}
        </Pie>
        <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid var(--border)", fontSize: 12 }} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

const toPie = (map: unknown): Dict[] =>
  Object.entries(asDict(map)).map(([name, value]) => ({ name, value: num(value) }));

/* ------------------------------------------------------------------ */
/* MANAGER — Operational overview (spec §6.3.3)                        */
/* ------------------------------------------------------------------ */

function ManagerView({
  payload,
  currency,
  isLoading,
}: {
  payload: Dict;
  currency: "BDT" | "USD";
  isLoading: boolean;
}) {
  const kpis = asDict(payload.kpis);
  const charts = asDict(payload.charts);
  const supplierOverview = asDict(payload.supplierOverview);
  const shipmentOverview = asDict(payload.shipmentOverview);
  const alerts = asDict(payload.operationalAlerts);
  const orderStatus = asDict(charts.orderStatusDistribution);
  const recentOrders = asDict(payload.recentOrders);
  const alertRows = [
    ...asArr(alerts.outOfStockAlerts).slice(0, 3).map((item) => ({
      id: `out-${text(item.productId)}`,
      title: text(item.name),
      subtitle: `Out of stock · ${text(item.sku)}`,
      status: "OUT OF STOCK",
    })),
    ...asArr(alerts.lowStockAlerts)
      .filter((item) => num(item.totalStock) > 0)
      .slice(0, 3)
      .map((item) => ({
        id: `low-${text(item.productId)}`,
        title: text(item.name),
        subtitle: `${num(item.totalStock)} / ${num(item.minStockLevel)} ${text(item.unit)}`,
        status: "LOW STOCK",
      })),
  ];
  const recentItems = [
    ...asArr(recentOrders.purchaseOrders).slice(0, 2).map((order) => ({
      id: `po-${text(order.id)}`,
      title: `${text(order.orderNumber)} · Purchase order`,
      subtitle: `Updated ${new Date(text(order.updatedAt)).toLocaleDateString()}`,
      date: text(order.updatedAt),
      status: text(order.status),
    })),
    ...asArr(recentOrders.salesOrders).slice(0, 2).map((order) => ({
      id: `so-${text(order.id)}`,
      title: `${text(order.orderNumber)} · Sales order`,
      subtitle: `Updated ${new Date(text(order.updatedAt)).toLocaleDateString()}`,
      date: text(order.updatedAt),
      status: text(order.status),
    })),
    ...asArr(payload.recentShipments).slice(0, 2).map((shipment) => ({
      id: `shipment-${text(shipment.id)}`,
      title: `${text(shipment.shipmentNumber)} · Shipment`,
      subtitle: `${text(shipment.carrier)} · Updated ${new Date(text(shipment.updatedAt)).toLocaleDateString()}`,
      date: text(shipment.updatedAt),
      status: text(shipment.status),
    })),
    ...asArr(payload.recentTransfers).slice(0, 2).map((movement) => ({
      id: `transfer-${text(movement.id)}`,
      title: `${text(asDict(movement.product).name, "Product")} · Stock transfer`,
      subtitle: `${text(asDict(movement.warehouse).name, "")} · ${text(movement.type, "").replace(/_/g, " ")}`,
      date: text(movement.createdAt),
      status: undefined,
    })),
    ...asArr(payload.recentMovements)
      .filter((movement) => !text(movement.type).startsWith("TRANSFER_"))
      .slice(0, 2)
      .map((movement) => ({
        id: `movement-${text(movement.id)}`,
        title: `${text(asDict(movement.product).name, "Product")} · Stock movement`,
        subtitle: `${text(asDict(movement.warehouse).name, "")} · ${text(movement.type, "").replace(/_/g, " ")}`,
        date: text(movement.createdAt),
        status: undefined,
      })),
    ...asArr(payload.recentActivities).slice(0, 2).map((activity) => ({
      id: `activity-${text(activity.id)}`,
      title: text(activity.action, "").replace(/_/g, " "),
      subtitle: `${text(activity.entityType)} · ${text(asDict(activity.user).name, "System")}`,
      date: text(activity.createdAt),
      status: undefined,
    })),
  ].sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0));

  const cards = [
    { label: "Total Products", value: String(num(kpis.totalProducts)), icon: <Package />, tone: "primary" as const },
    { label: "Total Available Stock", value: String(num(kpis.totalAvailableStock)), icon: <Boxes />, tone: "accent" as const },
    { label: "Total Stock Value", value: formatCurrency(text(kpis.totalInventoryValue, "0"), currency), icon: <Package />, tone: "info" as const },
    { label: "Low Stock Products", value: String(num(kpis.lowStockProducts)), icon: <AlertTriangle />, tone: "warning" as const },
    { label: "Out-of-Stock Products", value: String(num(kpis.outOfStockProducts)), icon: <AlertTriangle />, tone: "danger" as const },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<Package className="h-5 w-5" />}
        title="Operations Overview"
        subtitle="Inventory, procurement, orders, shipments, and suppliers across your operational scope."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {cards.map((card) => (
          <StatCard key={card.label} label={card.label} value={card.value} icon={card.icon} tone={card.tone} isLoading={isLoading} />
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <SectionCard title="Warehouse Stock Distribution" bodyClassName="h-72 p-4 pt-2">
          {isLoading ? (
            <div className="h-full w-full animate-pulse rounded-lg bg-muted" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={asArr(charts.warehouseStockDistribution)}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} vertical={false} />
                <XAxis dataKey="warehouse" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid var(--border)", fontSize: 12 }} />
                <Bar dataKey="units" name="Units" fill="var(--chart-2)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </SectionCard>

        <SectionCard title={`Purchase Order Status · ${num(kpis.totalPurchaseOrders)} total`} bodyClassName="h-72 p-4 pt-2">
          {isLoading ? (
            <div className="h-full w-full animate-pulse rounded-lg bg-muted" />
          ) : (
            <StatusPie data={toPie(orderStatus.purchaseOrders)} empty="No purchase orders yet." />
          )}
        </SectionCard>

        <SectionCard title={`Sales Order Status · ${num(kpis.totalSalesOrders)} total`} bodyClassName="h-72 p-4 pt-2">
          {isLoading ? (
            <div className="h-full w-full animate-pulse rounded-lg bg-muted" />
          ) : (
            <StatusPie data={toPie(orderStatus.salesOrders)} empty="No sales orders yet." />
          )}
        </SectionCard>

        <SectionCard title="Supplier Overview" bodyClassName="p-4">
          <div className="space-y-2">
            <Row title="Total suppliers" subtitle="Catalogued vendors" trailing={<span className="num text-xs font-semibold">{num(supplierOverview.totalSuppliers)}</span>} />
            <Row title="Active suppliers" subtitle="Currently enabled" trailing={<span className="num text-xs font-semibold">{num(supplierOverview.activeSuppliers)}</span>} />
            {asArr(supplierOverview.recentSupplierActivities).slice(0, 4).map((act, i) => (
              <Row
                key={text(act.id, `supplier-${i}`)}
                title={text(act.action).replace(/_/g, " ")}
                subtitle={`Supplier · ${text(asDict(act.user).name, "System")}`}
              />
            ))}
          </div>
        </SectionCard>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <SectionCard title="Shipment Overview" bodyClassName="p-4">
          <div className="space-y-2">
            <Row title="Pending" trailing={<span className="num text-xs font-semibold">{num(shipmentOverview.pending)}</span>} />
            <Row title="Preparing" trailing={<span className="num text-xs font-semibold">{num(shipmentOverview.preparing)}</span>} />
            <Row title="In transit" trailing={<span className="num text-xs font-semibold">{num(shipmentOverview.inTransit)}</span>} />
            <Row title="Out for delivery" trailing={<span className="num text-xs font-semibold">{num(shipmentOverview.outForDelivery)}</span>} />
            <Row title="Delayed" trailing={<span className="num text-xs font-semibold text-destructive">{num(shipmentOverview.delayed)}</span>} />
            <Row title="Upcoming deliveries" trailing={<span className="num text-xs font-semibold">{asArr(shipmentOverview.upcomingDeliveries).length}</span>} />
          </div>
        </SectionCard>

        <SectionCard
          title="Operational Alerts"
          action={<Link href="/dashboard/inventory" className="text-xs font-medium text-primary hover:underline">Inventory</Link>}
          bodyClassName="p-4"
        >
          <div className="space-y-2">
            <Row title="Pending PO approvals" trailing={<span className="num text-xs font-semibold">{num(alerts.pendingPurchaseOrderApprovals)}</span>} />
            <Row title="Delayed shipments" trailing={<span className="num text-xs font-semibold text-destructive">{num(alerts.delayedShipments)}</span>} />
            <Row title="Pending deliveries" trailing={<span className="num text-xs font-semibold">{num(alerts.pendingDeliveries)}</span>} />
            <Row title="Inventory transfers" trailing={<span className="num text-xs font-semibold">{asArr(alerts.inventoryTransferRequests).length}</span>} />
            {alertRows.length > 0 && <div className="my-2 border-t border-border" />}
            {alertRows.map((item) => (
              <Row key={item.id} title={item.title} subtitle={item.subtitle} status={item.status} />
            ))}
            {alertRows.length === 0 && <Empty text="No stock alerts." />}
          </div>
        </SectionCard>

        <SectionCard title="Upcoming Deliveries" bodyClassName="p-4">
          {asArr(shipmentOverview.upcomingDeliveries).length === 0 ? (
            <Empty text="No upcoming deliveries." />
          ) : (
            <div className="space-y-2">
              {asArr(shipmentOverview.upcomingDeliveries).map((s) => (
                <Row key={text(s.id)} title={text(s.shipmentNumber)} subtitle={text(s.carrier)} status={text(s.status)} />
              ))}
            </div>
          )}
        </SectionCard>
      </div>

      <SectionCard title="Recent Operational Updates" bodyClassName="p-4">
        {recentItems.length === 0 ? (
          <Empty text="No operational activity yet." />
        ) : (
          <div className="space-y-2">
            {recentItems.map((item) => (
              <Row key={item.id} title={item.title} subtitle={item.subtitle} status={item.status} />
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* STAFF — Task-oriented view (spec §6.3.4)                            */
/* ------------------------------------------------------------------ */

function StaffView({
  payload,
  isLoading,
}: {
  payload: Dict;
  isLoading: boolean;
}) {
  const kpis = asDict(payload.kpis);
  const shipmentOverview = asDict(payload.shipmentOverview);

  const cards = [
    { label: "Assigned Tasks", value: String(num(kpis.myOpenTasks)), icon: <ClipboardList />, tone: "primary" as const },
    { label: "Pending Tasks", value: String(num(kpis.myPendingTasks)), icon: <ClipboardList />, tone: "warning" as const },
    { label: "Completed Tasks", value: String(num(kpis.myCompletedTasks)), icon: <ClipboardList />, tone: "success" as const },
    { label: "Orders Requiring Action", value: String(num(kpis.ordersRequiringAction)), icon: <ShoppingCart />, tone: "warning" as const },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<ClipboardList className="h-5 w-5" />}
        title="My Work"
        subtitle="Your assigned tasks, orders, shipments, and authorized stock."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <StatCard key={card.label} label={card.label} value={card.value} icon={card.icon} tone={card.tone} isLoading={isLoading} />
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <SectionCard
          title="My Tasks"
          action={<Link href="/dashboard/tasks" className="text-xs font-medium text-primary hover:underline">View tasks</Link>}
          bodyClassName="p-4"
        >
          {asArr(payload.tasks).length === 0 ? (
            <Empty text="No open tasks assigned to you." />
          ) : (
            <div className="space-y-2">
              {asArr(payload.tasks).map((task) => (
                <Row
                  key={text(task.id)}
                  title={text(task.title, "Task")}
                  subtitle={task.dueDate ? new Date(text(task.dueDate)).toLocaleDateString() : undefined}
                  status={text(task.status)}
                />
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard title="My Orders" bodyClassName="p-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-muted-foreground">Assigned Purchase Orders</h3>
              {asArr(payload.assignedPurchaseOrders).length === 0 ? (
                <Empty text="No assigned purchase orders." />
              ) : asArr(payload.assignedPurchaseOrders).slice(0, 5).map((po) => (
                <Row key={text(po.id)} title={text(po.orderNumber)} status={text(po.status)} />
              ))}
            </div>
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-muted-foreground">Assigned Sales Orders</h3>
              {asArr(payload.assignedSalesOrders).length === 0 ? (
                <Empty text="No assigned sales orders." />
              ) : asArr(payload.assignedSalesOrders).slice(0, 5).map((so) => (
                <Row key={text(so.id)} title={text(so.orderNumber)} status={text(so.status)} />
              ))}
            </div>
          </div>
        </SectionCard>

        <SectionCard title="My Shipments" bodyClassName="p-4">
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg border border-border bg-background p-2.5">
                <p className="text-[11px] text-muted-foreground">Pending deliveries</p>
                <p className="num text-lg font-semibold">{num(shipmentOverview.pendingDeliveries)}</p>
              </div>
              <div className="rounded-lg border border-border bg-background p-2.5">
                <p className="text-[11px] text-muted-foreground">Being prepared</p>
                <p className="num text-lg font-semibold">{num(shipmentOverview.preparing)}</p>
              </div>
              <div className="rounded-lg border border-border bg-background p-2.5">
                <p className="text-[11px] text-muted-foreground">In transit</p>
                <p className="num text-lg font-semibold">{num(shipmentOverview.inTransit)}</p>
              </div>
              <div className="rounded-lg border border-border bg-background p-2.5">
                <p className="text-[11px] text-muted-foreground">Assigned shipments</p>
                <p className="num text-lg font-semibold">{num(shipmentOverview.assigned)}</p>
              </div>
            </div>
            {asArr(payload.assignedShipments).length === 0 ? (
              <Empty text="No assigned shipments." />
            ) : (
              <div className="space-y-2">
                {asArr(payload.assignedShipments).map((s) => (
                  <Row key={text(s.id)} title={text(s.shipmentNumber)} subtitle={text(s.carrier)} status={text(s.status)} />
                ))}
              </div>
            )}
          </div>
        </SectionCard>

        <SectionCard title="Assigned Inventory" description={`${num(kpis.availableProducts)} products · ${num(kpis.availableStock)} available units`} bodyClassName="p-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-muted-foreground">Low stock ({num(kpis.lowStockProducts)})</h3>
              {asArr(payload.lowStockAlerts).length === 0 ? (
                <Empty text="No low-stock alerts." />
              ) : asArr(payload.lowStockAlerts).slice(0, 5).map((item, i) => (
                <Row
                  key={text(item.productId, `low-${i}`)}
                  title={text(item.name)}
                  subtitle={`${text(item.warehouse, "")} · ${text(item.sku, "")}`}
                  status={`${num(item.quantity)} / ${num(item.minStockLevel)}`}
                />
              ))}
            </div>
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-muted-foreground">Available stock</h3>
              {asArr(payload.inventory).length === 0 ? (
                <Empty text="No inventory assigned to you." />
              ) : asArr(payload.inventory).slice(0, 5).map((entry, i) => {
                const product = asDict(entry.product);
                return (
                  <Row
                    key={text(product.id, `inv-${i}`)}
                    title={text(product.name, "Product")}
                    subtitle={`${text(asDict(entry.warehouse).name, "")} · ${text(product.sku, "")}`}
                    trailing={<span className="num text-xs font-semibold">{num(entry.availableQuantity)} {text(product.unit, "")}</span>}
                  />
                );
              })}
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Recent Stock Movements" bodyClassName="p-4">
          {asArr(payload.recentMovements).length === 0 ? (
            <Empty text="No stock movements yet." />
          ) : (
            <div className="space-y-2">
              {asArr(payload.recentMovements).map((mv) => (
                <Row
                  key={text(mv.id)}
                  title={text(asDict(mv.product).name, "Product")}
                  subtitle={`${text(asDict(mv.warehouse).name, "")} · ${text(mv.type, "").replace(/_/g, " ")}`}
                  trailing={<span className="num text-xs font-medium">{num(mv.quantity) > 0 ? `+${num(mv.quantity)}` : num(mv.quantity)}</span>}
                />
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="Notifications"
          action={<Link href="/dashboard/notifications" className="text-xs font-medium text-primary hover:underline">View all</Link>}
          bodyClassName="p-4"
        >
          {asArr(payload.notifications).length === 0 ? (
            <Empty text="No notifications right now." />
          ) : (
            <div className="space-y-2">
              {asArr(payload.notifications).map((n, i) => (
                <Row
                  key={text(n.id, `notif-${i}`)}
                  title={text(n.title, "Notification")}
                  subtitle={text(n.message, "")}
                  trailing={!n.isRead ? <span className="h-2 w-2 rounded-full bg-primary" /> : undefined}
                />
              ))}
            </div>
          )}
        </SectionCard>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <SectionCard title="Recent Stock Movements" bodyClassName="p-4">
          {asArr(payload.recentMovements).length === 0 ? (
            <Empty text="No stock movements yet." />
          ) : (
            <div className="space-y-2">
              {asArr(payload.recentMovements).slice(0, 5).map((mv) => (
                <Row
                  key={text(mv.id)}
                  title={text(asDict(mv.product).name, "Product")}
                  subtitle={`${text(asDict(mv.warehouse).name, "")} · ${text(mv.type, "").replace(/_/g, " ")}`}
                  trailing={<span className="num text-xs font-medium">{num(mv.quantity) > 0 ? `+${num(mv.quantity)}` : num(mv.quantity)}</span>}
                />
              ))}
            </div>
          )}
        </SectionCard>
        <SectionCard title="My Recent Activities" bodyClassName="p-4">
          {asArr(payload.recentActivities).length === 0 ? (
            <Empty text="No recent activity yet." />
          ) : (
            <div className="space-y-2">
              {asArr(payload.recentActivities).slice(0, 5).map((act, i) => (
                <Row
                  key={text(act.id, `staff-activity-${i}`)}
                  title={text(act.action, "").replace(/_/g, " ")}
                  subtitle={text(act.entityType, "")}
                  trailing={<span className="shrink-0 text-[11px] text-muted-foreground">{new Date(text(act.createdAt)).toLocaleDateString()}</span>}
                />
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}

export function RoleDashboard({ role, payload, currency, isLoading }: RoleDashboardProps) {
  const data = (payload ?? {}) as Dict;

  if (role === "STAFF") {
    return <StaffView payload={data} isLoading={isLoading} />;
  }
  return <ManagerView payload={data} currency={currency} isLoading={isLoading} />;
}
