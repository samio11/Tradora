"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Boxes,
  Building2,
  DollarSign,
  LayoutDashboard,
  Package,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
  Truck,
  Users,
  Wallet,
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
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency } from "@/lib/constants";

const PIE_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--muted-foreground)",
];

interface AdminDashboardProps {
  payload: Record<string, unknown> | undefined;
  currency: "BDT" | "USD";
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}

interface ActivityRow {
  id: string;
  action: string;
  entityType: string;
  createdAt: string;
  user?: { name: string } | null;
}

interface RecentFeedItem {
  id: string;
  title: string;
  subtitle?: string;
  date: string;
  status?: string;
  amount?: string;
}

interface AdminPayload {
  businessOverview?: {
    totalProducts: number;
    totalSuppliers: number;
    totalCustomers: number;
    totalWarehouses: number;
    totalInventoryValue: string;
    totalPurchaseOrders: number;
    totalSalesOrders: number;
    pendingPurchaseOrders: number;
    pendingSalesOrders: number;
    pendingShipments: number;
    lowStockProducts: number;
  };
  financialSummary?: {
    monthlyRevenue: string;
    monthlyExpenses: string;
    outstandingCustomerPayments: string;
    outstandingSupplierPayments: string;
    revenueVsExpenses: Array<{ month: string; revenue: number; expenses: number }>;
  };
  operationalPerformance?: {
    purchaseOrderStatus: Record<string, number>;
    salesOrderStatus: Record<string, number>;
    inventoryOverview: Array<{ name: string; value: number }>;
    warehouseStockDistribution: Array<{ warehouse: string; units: number; value: number }>;
    lowStockAlerts: Array<{ productId: string; name: string; sku: string; totalStock: number; minStockLevel: number; unit: string }>;
    pendingDeliveries: Array<{ id: string; shipmentNumber: string; carrier: string; status: string; estimatedDeliveryDate?: string | null }>;
    recentStockMovements: Array<{ id: string; type: string; quantity: number; product?: { name: string; sku: string } | null; warehouse?: { name: string } | null }>;
  };
  teamOverview?: {
    totalTeamMembers: number;
    activeMembers: number;
    pendingInvitations: number;
    recentTeamActivities: ActivityRow[];
  };
  recentActivities?: {
    recentlyCreatedOrders: {
      purchaseOrders: Array<{ id: string; orderNumber: string; status: string; grandTotal: string; createdAt: string; supplier?: { name: string } | null }>;
      salesOrders: Array<{ id: string; orderNumber: string; status: string; grandTotal: string; createdAt: string; customer?: { name: string } | null }>;
    };
    recentlyUpdatedProducts: ActivityRow[];
    recentInventoryChanges: ActivityRow[];
    recentSupplierUpdates: ActivityRow[];
    recentShipments: Array<{ id: string; shipmentNumber: string; status: string; carrier: string; createdAt: string }>;
    recentTeamActivities: ActivityRow[];
  };
}

const DetailRow = ({
  title,
  subtitle,
  trailing,
  status,
}: {
  title: string;
  subtitle?: string;
  trailing?: React.ReactNode;
  status?: string;
}) => (
  <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-background p-2.5">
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

const EmptyState = ({ text }: { text: string }) => (
  <p className="py-2 text-xs text-muted-foreground">{text}</p>
);

const ActivityList = ({ items, empty }: { items: ActivityRow[]; empty: string }) => {
  if (items.length === 0) return <EmptyState text={empty} />;
  return (
    <div className="space-y-2">
      {items.map((act) => (
        <DetailRow
          key={act.id}
          title={act.action.replace(/_/g, " ")}
          subtitle={`${act.entityType} · ${act.user?.name ?? "System"}`}
          trailing={<span className="shrink-0 text-[11px] text-muted-foreground">{new Date(act.createdAt).toLocaleDateString()}</span>}
        />
      ))}
    </div>
  );
};

export function AdminDashboard({ payload, currency, isLoading, isError, onRetry }: AdminDashboardProps) {
  const data = (payload ?? {}) as AdminPayload;
  const overview = data.businessOverview;
  const finance = data.financialSummary;
  const performance = data.operationalPerformance;
  const team = data.teamOverview;
  const recent = data.recentActivities;

  const statusPie = (map: Record<string, number> | undefined) =>
    Object.entries(map ?? {}).map(([name, value]) => ({ name, value }));

  const poPie = statusPie(performance?.purchaseOrderStatus);
  const soPie = statusPie(performance?.salesOrderStatus);
  const recentFeed: RecentFeedItem[] = [
    ...(recent?.recentlyCreatedOrders.purchaseOrders ?? []).map((order) => ({
      id: `po-${order.id}`,
      title: `${order.orderNumber} · Purchase Order`,
      subtitle: order.supplier?.name,
      date: order.createdAt,
      status: order.status,
      amount: order.grandTotal,
    })),
    ...(recent?.recentlyCreatedOrders.salesOrders ?? []).map((order) => ({
      id: `so-${order.id}`,
      title: `${order.orderNumber} · Sales Order`,
      subtitle: order.customer?.name,
      date: order.createdAt,
      status: order.status,
      amount: order.grandTotal,
    })),
    ...(recent?.recentlyUpdatedProducts ?? []).map((item) => ({
      id: `product-${item.id}`,
      title: item.action.replace(/_/g, " "),
      subtitle: `Product · ${item.user?.name ?? "System"}`,
      date: item.createdAt,
    })),
    ...(recent?.recentInventoryChanges ?? []).map((item) => ({
      id: `inventory-${item.id}`,
      title: item.action.replace(/_/g, " "),
      subtitle: `Inventory · ${item.user?.name ?? "System"}`,
      date: item.createdAt,
    })),
    ...(recent?.recentSupplierUpdates ?? []).map((item) => ({
      id: `supplier-${item.id}`,
      title: item.action.replace(/_/g, " "),
      subtitle: `Supplier · ${item.user?.name ?? "System"}`,
      date: item.createdAt,
    })),
    ...(recent?.recentShipments ?? []).map((shipment) => ({
      id: `shipment-${shipment.id}`,
      title: `${shipment.shipmentNumber} · Shipment`,
      subtitle: shipment.carrier,
      date: shipment.createdAt,
      status: shipment.status,
    })),
  ]
    .sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0))
    .slice(0, 8);

  const businessCards = [
    { label: "Total Products", value: String(overview?.totalProducts ?? 0), icon: <Package />, tone: "primary" as const },
    { label: "Total Suppliers", value: String(overview?.totalSuppliers ?? 0), icon: <Truck />, tone: "accent" as const },
    { label: "Total Customers", value: String(overview?.totalCustomers ?? 0), icon: <Users />, tone: "info" as const },
    { label: "Total Warehouses", value: String(overview?.totalWarehouses ?? 0), icon: <Building2 />, tone: "primary" as const },
    { label: "Inventory Value", value: formatCurrency(overview?.totalInventoryValue, currency), icon: <DollarSign />, tone: "primary" as const },
    { label: "Total Purchase Orders", value: String(overview?.totalPurchaseOrders ?? 0), icon: <ShoppingBag />, tone: "primary" as const },
    { label: "Total Sales Orders", value: String(overview?.totalSalesOrders ?? 0), icon: <ShoppingCart />, tone: "success" as const },
    { label: "Pending Purchase Orders", value: String(overview?.pendingPurchaseOrders ?? 0), icon: <ShoppingBag />, tone: "warning" as const },
    { label: "Pending Sales Orders", value: String(overview?.pendingSalesOrders ?? 0), icon: <ShoppingCart />, tone: "warning" as const },
    { label: "Pending Shipments", value: String(overview?.pendingShipments ?? 0), icon: <Boxes />, tone: "warning" as const },
    { label: "Low Stock Products", value: String(overview?.lowStockProducts ?? 0), icon: <AlertTriangle />, tone: "danger" as const },
  ];

  const financeCards = [
    { label: "Monthly Revenue", value: formatCurrency(finance?.monthlyRevenue, currency), icon: <TrendingUp />, tone: "success" as const },
    { label: "Monthly Expenses", value: formatCurrency(finance?.monthlyExpenses, currency), icon: <TrendingDown />, tone: "danger" as const },
    { label: "Outstanding Customer Payments", value: formatCurrency(finance?.outstandingCustomerPayments, currency), icon: <Receipt />, tone: "warning" as const },
    { label: "Outstanding Supplier Payments", value: formatCurrency(finance?.outstandingSupplierPayments, currency), icon: <Wallet />, tone: "info" as const },
  ];

  const teamCards = [
    { label: "Total Team Members", value: String(team?.totalTeamMembers ?? 0), icon: <Users />, tone: "primary" as const },
    { label: "Active Members", value: String(team?.activeMembers ?? 0), icon: <Users />, tone: "success" as const },
    { label: "Pending Invitations", value: String(team?.pendingInvitations ?? 0), icon: <Users />, tone: "warning" as const },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<LayoutDashboard className="h-5 w-5" />}
        title="Operations Command Center"
        subtitle="Operational performance, financial summary, and team activity across the organization."
      />

      {isError ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-center">
          <p className="text-sm text-destructive">Failed to load dashboard metrics.</p>
          <Button size="sm" variant="outline" onClick={onRetry} className="mt-3">
            Retry
          </Button>
        </div>
      ) : (
        <>
          {/* 1. Business Overview */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Business Overview
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {businessCards.map((card) => (
                <StatCard key={card.label} label={card.label} value={card.value} icon={card.icon} tone={card.tone} isLoading={isLoading} />
              ))}
            </div>
          </div>

          {/* 2. Financial Summary */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Financial Summary
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {financeCards.map((card) => (
                <StatCard key={card.label} label={card.label} value={card.value} icon={card.icon} tone={card.tone} isLoading={isLoading} />
              ))}
            </div>
            <SectionCard title="Revenue vs Expenses" bodyClassName="h-72 p-4 pt-2">
              {isLoading ? (
                <Skeleton className="h-full w-full" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={finance?.revenueVsExpenses ?? []}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} vertical={false} />
                    <XAxis dataKey="month" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis fontSize={12} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid var(--border)", fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="revenue" name="Revenue" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="expenses" name="Expenses" fill="var(--destructive)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </SectionCard>
          </div>

          {/* 3. Operational Performance */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Operational Performance
            </h2>
            <div className="grid gap-5 lg:grid-cols-2">
              <SectionCard title="Purchase Order Status" bodyClassName="h-64 p-4 pt-2">
                {isLoading ? (
                  <Skeleton className="h-full w-full" />
                ) : poPie.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-xs text-muted-foreground">No purchase orders yet.</div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={poPie} dataKey="value" nameKey="name" outerRadius={72} label>
                        {poPie.map((_, i) => (
                          <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid var(--border)", fontSize: 12 }} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </SectionCard>

              <SectionCard title="Sales Order Status" bodyClassName="h-64 p-4 pt-2">
                {isLoading ? (
                  <Skeleton className="h-full w-full" />
                ) : soPie.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-xs text-muted-foreground">No sales orders yet.</div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={soPie} dataKey="value" nameKey="name" outerRadius={72} label>
                        {soPie.map((_, i) => (
                          <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid var(--border)", fontSize: 12 }} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </SectionCard>

              <SectionCard title="Inventory Overview" bodyClassName="h-64 p-4 pt-2">
                {isLoading ? (
                  <Skeleton className="h-full w-full" />
                ) : (performance?.inventoryOverview ?? []).length === 0 ? (
                  <div className="flex h-full items-center justify-center text-xs text-muted-foreground">No inventory recorded.</div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={performance?.inventoryOverview ?? []} dataKey="value" nameKey="name" outerRadius={72} label>
                        {(performance?.inventoryOverview ?? []).map((_, i) => (
                          <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid var(--border)", fontSize: 12 }} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </SectionCard>

              <SectionCard title="Warehouse Stock Distribution" bodyClassName="h-64 p-4 pt-2">
                {isLoading ? (
                  <Skeleton className="h-full w-full" />
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={performance?.warehouseStockDistribution ?? []}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} vertical={false} />
                      <XAxis dataKey="warehouse" fontSize={12} tickLine={false} axisLine={false} />
                      <YAxis fontSize={12} tickLine={false} axisLine={false} />
                      <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid var(--border)", fontSize: 12 }} />
                      <Bar dataKey="units" name="Units" fill="var(--chart-2)" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </SectionCard>
            </div>

            <div className="grid gap-5 lg:grid-cols-3">
              <SectionCard
                title="Low Stock Alerts"
                action={<Link href="/dashboard/inventory" className="flex items-center gap-0.5 text-xs font-medium text-primary hover:underline">View <ArrowUpRight className="h-3 w-3" /></Link>}
                bodyClassName="p-4"
              >
                {(performance?.lowStockAlerts ?? []).length === 0 ? (
                  <EmptyState text="All products above minimum threshold." />
                ) : (
                  <div className="space-y-2">
                    {performance?.lowStockAlerts.map((item) => (
                      <DetailRow key={item.productId} title={item.name} subtitle={item.sku} status={`${item.totalStock} / ${item.minStockLevel} ${item.unit}`} />
                    ))}
                  </div>
                )}
              </SectionCard>

              <SectionCard
                title="Pending Deliveries"
                action={<Link href="/dashboard/shipments" className="flex items-center gap-0.5 text-xs font-medium text-primary hover:underline">View <ArrowUpRight className="h-3 w-3" /></Link>}
                bodyClassName="p-4"
              >
                {(performance?.pendingDeliveries ?? []).length === 0 ? (
                  <EmptyState text="No pending deliveries." />
                ) : (
                  <div className="space-y-2">
                    {performance?.pendingDeliveries.map((s) => (
                      <DetailRow
                        key={s.id}
                        title={s.shipmentNumber}
                        subtitle={`${s.carrier}${s.estimatedDeliveryDate ? ` · ${new Date(s.estimatedDeliveryDate).toLocaleDateString()}` : ""}`}
                        status={s.status}
                      />
                    ))}
                  </div>
                )}
              </SectionCard>

              <SectionCard title="Recent Stock Movements" bodyClassName="p-4">
                {(performance?.recentStockMovements ?? []).length === 0 ? (
                  <EmptyState text="No stock movements yet." />
                ) : (
                  <div className="space-y-2">
                    {performance?.recentStockMovements.map((mv) => (
                      <DetailRow
                        key={mv.id}
                        title={mv.product?.name ?? "Product"}
                        subtitle={`${mv.warehouse?.name ?? ""} · ${mv.type.replace(/_/g, " ")}`}
                        trailing={<span className="num text-xs font-medium">{mv.quantity > 0 ? `+${mv.quantity}` : mv.quantity}</span>}
                      />
                    ))}
                  </div>
                )}
              </SectionCard>
            </div>
          </div>

          {/* 4. Team Overview */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Team Overview
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {teamCards.map((card) => (
                <StatCard key={card.label} label={card.label} value={card.value} icon={card.icon} tone={card.tone} isLoading={isLoading} />
              ))}
            </div>
            <SectionCard
              title="Recent Team Activities"
              action={<Link href="/dashboard/team" className="flex items-center gap-0.5 text-xs font-medium text-primary hover:underline">Manage <ArrowUpRight className="h-3 w-3" /></Link>}
              bodyClassName="p-4"
            >
              <ActivityList items={team?.recentTeamActivities ?? []} empty="No team activity yet." />
            </SectionCard>
          </div>

          {/* 5. Recent Activities */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Recent Activities
            </h2>
            <SectionCard
              title="Recent Activity"
              action={<Link href="/dashboard/analytics" className="flex items-center gap-0.5 text-xs font-medium text-primary hover:underline">Reports <ArrowUpRight className="h-3 w-3" /></Link>}
              bodyClassName="p-4"
            >
              {recentFeed.length === 0 ? (
                <EmptyState text="No recent activity." />
              ) : (
                <div className="space-y-2">
                  {recentFeed.map((item) => (
                    <DetailRow
                      key={item.id}
                      title={item.title}
                      subtitle={`${item.subtitle ? `${item.subtitle} · ` : ""}${new Date(item.date).toLocaleDateString()}`}
                      trailing={item.amount ? <span className="num text-xs">{formatCurrency(item.amount, currency)}</span> : undefined}
                      status={item.status}
                    />
                  ))}
                </div>
              )}
            </SectionCard>
          </div>
        </>
      )}
    </div>
  );
}
