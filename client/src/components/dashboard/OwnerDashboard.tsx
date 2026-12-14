"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Boxes,
  Building2,
  CreditCard,
  DollarSign,
  LayoutDashboard,
  Package,
  PiggyBank,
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
  Line,
  LineChart,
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
import { Input } from "@/components/ui/input";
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

interface OwnerDashboardProps {
  payload: Record<string, unknown> | undefined;
  currency: "BDT" | "USD";
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onApplyFilter: (filter: { startDate?: string; endDate?: string }) => void;
}

interface MonthlySummaryRow {
  month: string;
  revenue: number;
  expenses: number;
  netProfit: number;
}

interface OwnerPayload {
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
    monthlyRevenue: string;
    monthlyExpenses: string;
    estimatedProfit: string;
    lowStockProducts: number;
  };
  financialOverview?: {
    totalRevenue: string;
    totalExpenses: string;
    netProfit: string;
    outstandingCustomerPayments: string;
    outstandingSupplierPayments: string;
    monthlySummary: MonthlySummaryRow[];
  };
  charts?: {
    monthlyRevenueVsExpenses: Array<{ month: string; revenue: number; expenses: number }>;
    purchaseVsSales: Array<{ month: string; purchases: number; sales: number }>;
    inventoryDistribution: Array<{ name: string; value: number }>;
    orderStatusDistribution: {
      purchaseOrders: Record<string, number>;
      salesOrders: Record<string, number>;
    };
  };
  businessAnalytics?: {
    topSellingProducts: Array<{ productId: string; name: string; sku: string; quantitySold: number; totalRevenue: string }>;
    bestPerformingSuppliers: Array<{ supplierId: string; name: string; company: string | null; orderCount: number; totalPurchases: string }>;
    warehousePerformance: Array<{ warehouse: string; units: number; value: number }>;
  };
  operationalOverview?: {
    recentPurchaseOrders: Array<{ id: string; orderNumber: string; status: string; grandTotal: string; supplier?: { name: string } | null }>;
    recentSalesOrders: Array<{ id: string; orderNumber: string; status: string; grandTotal: string; customer?: { name: string } | null }>;
    recentTransactions: Array<{ id: string; type: string; category: string; amount: string; currency: string; status: string; transactionDate: string }>;
    recentStockMovements: Array<{ id: string; type: string; quantity: number; product?: { name: string; sku: string } | null; warehouse?: { name: string } | null }>;
    upcomingDeliveries: Array<{ id: string; shipmentNumber: string; carrier: string; status: string; estimatedDeliveryDate?: string | null; salesOrder?: { orderNumber: string; customer?: { name: string } | null } | null }>;
    lowStockAlerts: Array<{ productId: string; name: string; sku: string; totalStock: number; minStockLevel: number; unit: string }>;
    recentTeamActivities: Array<{ id: string; action: string; entityType: string; createdAt: string; user?: { name: string } | null }>;
  };
  organizationOverview?: {
    totalTeamMembers: number;
    activeMembers: number;
    pendingInvitations: number;
    teamMemberActivity: Array<{ userId: string; name: string; email: string; role: string; actionCount: number; lastActiveAt: string | null }>;
    recentOrganizationActivities: Array<{ id: string; action: string; entityType: string; createdAt: string; user?: { name: string } | null }>;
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

export function OwnerDashboard({
  payload,
  currency,
  isLoading,
  isError,
  onRetry,
  onApplyFilter,
}: OwnerDashboardProps) {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const data = (payload ?? {}) as OwnerPayload;
  const overview = data.businessOverview;
  const finance = data.financialOverview;
  const charts = data.charts;
  const analytics = data.businessAnalytics;
  const operations = data.operationalOverview;
  const organization = data.organizationOverview;

  const salesOrderPie = charts
    ? Object.entries(charts.orderStatusDistribution.salesOrders).map(([name, value]) => ({ name, value }))
    : [];
  const organizationActivities = [
    ...(operations?.recentTeamActivities ?? []),
    ...(organization?.recentOrganizationActivities ?? []),
  ]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, 8);

  const businessCards = [
    { label: "Monthly Revenue", value: formatCurrency(overview?.monthlyRevenue, currency), icon: <TrendingUp />, tone: "success" as const },
    { label: "Monthly Expenses", value: formatCurrency(overview?.monthlyExpenses, currency), icon: <TrendingDown />, tone: "danger" as const },
    { label: "Estimated Profit", value: formatCurrency(overview?.estimatedProfit, currency), icon: <PiggyBank />, tone: "primary" as const },
    { label: "Low Stock Products", value: String(overview?.lowStockProducts ?? 0), icon: <AlertTriangle />, tone: "warning" as const },
  ];

  const countCards = [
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
  ];

  const financeCards = [
    { label: "Total Revenue", value: formatCurrency(finance?.totalRevenue, currency), icon: <TrendingUp />, tone: "success" as const },
    { label: "Total Expenses", value: formatCurrency(finance?.totalExpenses, currency), icon: <TrendingDown />, tone: "danger" as const },
    { label: "Net Profit", value: formatCurrency(finance?.netProfit, currency), icon: <PiggyBank />, tone: "primary" as const },
    { label: "Outstanding Customer Payments", value: formatCurrency(finance?.outstandingCustomerPayments, currency), icon: <Receipt />, tone: "warning" as const },
    { label: "Outstanding Supplier Payments", value: formatCurrency(finance?.outstandingSupplierPayments, currency), icon: <Wallet />, tone: "info" as const },
  ];

  const orgCards = [
    { label: "Total Team Members", value: String(organization?.totalTeamMembers ?? 0), icon: <Users />, tone: "primary" as const },
    { label: "Active Members", value: String(organization?.activeMembers ?? 0), icon: <Users />, tone: "success" as const },
    { label: "Pending Invitations", value: String(organization?.pendingInvitations ?? 0), icon: <Users />, tone: "warning" as const },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<LayoutDashboard className="h-5 w-5" />}
        title="Executive Overview"
        subtitle="Complete business, financial, and organizational performance for your organization."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-9 w-36 text-xs"
              aria-label="Start Date"
            />
            <Input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-9 w-36 text-xs"
              aria-label="End Date"
            />
            <Button
              size="sm"
              variant="outline"
              className="h-9 text-xs"
              onClick={() =>
                onApplyFilter({
                  ...(startDate ? { startDate: new Date(startDate).toISOString() } : {}),
                  ...(endDate ? { endDate: new Date(endDate).toISOString() } : {}),
                })
              }
            >
              Apply
            </Button>
          </div>
        }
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
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {businessCards.map((card) => (
                <StatCard key={card.label} label={card.label} value={card.value} icon={card.icon} tone={card.tone} isLoading={isLoading} />
              ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              {countCards.map((card) => (
                <StatCard key={card.label} label={card.label} value={card.value} icon={card.icon} tone={card.tone} isLoading={isLoading} />
              ))}
            </div>
          </div>

          {/* 2. Financial Overview */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Financial Overview
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              {financeCards.map((card) => (
                <StatCard key={card.label} label={card.label} value={card.value} icon={card.icon} tone={card.tone} isLoading={isLoading} />
              ))}
            </div>
            <div className="grid gap-5 lg:grid-cols-2">
              <SectionCard title="Revenue vs Expenses" bodyClassName="h-72 p-4 pt-2">
                {isLoading ? (
                  <Skeleton className="h-full w-full" />
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={charts?.monthlyRevenueVsExpenses ?? []}>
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

              <SectionCard title="Monthly Financial Summary" bodyClassName="p-0">
                {(finance?.monthlySummary ?? []).length === 0 ? (
                  <div className="p-5">
                    <EmptyState text="No financial activity recorded yet." />
                  </div>
                ) : (
                  <div className="max-h-72 overflow-auto">
                    <table className="w-full text-xs">
                      <thead className="sticky top-0 bg-muted/60 text-muted-foreground backdrop-blur">
                        <tr>
                          <th className="px-4 py-2 text-left font-medium">Month</th>
                          <th className="px-4 py-2 text-right font-medium">Revenue</th>
                          <th className="px-4 py-2 text-right font-medium">Expenses</th>
                          <th className="px-4 py-2 text-right font-medium">Net Profit</th>
                        </tr>
                      </thead>
                      <tbody>
                        {finance?.monthlySummary.map((row) => (
                          <tr key={row.month} className="border-t border-border">
                            <td className="px-4 py-2 font-medium">{row.month}</td>
                            <td className="num px-4 py-2 text-right text-success">{formatCurrency(row.revenue, currency)}</td>
                            <td className="num px-4 py-2 text-right text-destructive">{formatCurrency(row.expenses, currency)}</td>
                            <td className="num px-4 py-2 text-right font-semibold">{formatCurrency(row.netProfit, currency)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </SectionCard>
            </div>
          </div>

          {/* 3. Business Analytics */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Business Analytics
            </h2>
            <div className="grid gap-5 lg:grid-cols-2">
              <SectionCard title="Purchase vs Sales Performance" bodyClassName="h-72 p-4 pt-2">
                {isLoading ? (
                  <Skeleton className="h-full w-full" />
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={charts?.purchaseVsSales ?? []}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} vertical={false} />
                      <XAxis dataKey="month" fontSize={12} tickLine={false} axisLine={false} />
                      <YAxis fontSize={12} tickLine={false} axisLine={false} />
                      <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid var(--border)", fontSize: 12 }} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Line type="monotone" dataKey="sales" name="Sales" stroke="var(--success)" strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="purchases" name="Purchases" stroke="var(--chart-3)" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </SectionCard>

              <SectionCard title="Inventory Distribution" bodyClassName="h-72 p-4 pt-2">
                {isLoading ? (
                  <Skeleton className="h-full w-full" />
                ) : (charts?.inventoryDistribution ?? []).length === 0 ? (
                  <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                    No inventory recorded.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={charts?.inventoryDistribution ?? []} dataKey="value" nameKey="name" outerRadius={82} label>
                        {(charts?.inventoryDistribution ?? []).map((_, i) => (
                          <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid var(--border)", fontSize: 12 }} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </SectionCard>

              <SectionCard title="Order Status Distribution" bodyClassName="h-72 p-4 pt-2">
                {isLoading ? (
                  <Skeleton className="h-full w-full" />
                ) : salesOrderPie.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                    No sales orders yet.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={salesOrderPie} dataKey="value" nameKey="name" outerRadius={82} label>
                        {salesOrderPie.map((_, i) => (
                          <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid var(--border)", fontSize: 12 }} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </SectionCard>

              <SectionCard title="Warehouse Performance" bodyClassName="p-4">
                {(analytics?.warehousePerformance ?? []).length === 0 ? (
                  <EmptyState text="No warehouse stock yet." />
                ) : (
                  <div className="space-y-2">
                    {analytics?.warehousePerformance.map((row) => (
                      <DetailRow
                        key={row.warehouse}
                        title={row.warehouse}
                        subtitle={`${row.units} units`}
                        trailing={<span className="num text-xs font-semibold">{formatCurrency(row.value, currency)}</span>}
                      />
                    ))}
                  </div>
                )}
              </SectionCard>

              <SectionCard title="Top Selling Products" bodyClassName="p-4">
                {(analytics?.topSellingProducts ?? []).length === 0 ? (
                  <EmptyState text="No sales recorded yet." />
                ) : (
                  <div className="space-y-2">
                    {analytics?.topSellingProducts.map((p) => (
                      <DetailRow
                        key={p.productId}
                        title={p.name}
                        subtitle={`${p.quantitySold} sold · ${p.sku}`}
                        trailing={<span className="num text-xs font-semibold">{formatCurrency(p.totalRevenue, currency)}</span>}
                      />
                    ))}
                  </div>
                )}
              </SectionCard>

              <SectionCard title="Best Performing Suppliers" bodyClassName="p-4">
                {(analytics?.bestPerformingSuppliers ?? []).length === 0 ? (
                  <EmptyState text="No supplier orders yet." />
                ) : (
                  <div className="space-y-2">
                    {analytics?.bestPerformingSuppliers.map((s) => (
                      <DetailRow
                        key={s.supplierId}
                        title={s.name}
                        subtitle={`${s.orderCount} orders${s.company ? ` · ${s.company}` : ""}`}
                        trailing={<span className="num text-xs font-semibold">{formatCurrency(s.totalPurchases, currency)}</span>}
                      />
                    ))}
                  </div>
                )}
              </SectionCard>
            </div>
          </div>

          {/* 4. Operational Overview */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Operational Overview
            </h2>
            <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
              <SectionCard
                title="Recent Orders"
                action={
                  <div className="flex gap-3">
                    <Link href="/dashboard/purchase-orders" className="flex items-center gap-0.5 text-xs font-medium text-primary hover:underline">Purchase Orders <ArrowUpRight className="h-3 w-3" /></Link>
                    <Link href="/dashboard/sales-orders" className="flex items-center gap-0.5 text-xs font-medium text-primary hover:underline">Sales Orders <ArrowUpRight className="h-3 w-3" /></Link>
                  </div>
                }
                bodyClassName="p-4"
              >
                {(operations?.recentPurchaseOrders ?? []).length === 0 && (operations?.recentSalesOrders ?? []).length === 0 ? (
                  <EmptyState text="No recent orders." />
                ) : (
                  <div className="space-y-2">
                    {operations?.recentPurchaseOrders.map((po) => (
                      <DetailRow key={`po-${po.id}`} title={`${po.orderNumber} · Purchase Order`} subtitle={po.supplier?.name} trailing={<span className="num text-xs">{formatCurrency(po.grandTotal, currency)}</span>} status={po.status} />
                    ))}
                    {operations?.recentSalesOrders.map((so) => (
                      <DetailRow key={`so-${so.id}`} title={`${so.orderNumber} · Sales Order`} subtitle={so.customer?.name} trailing={<span className="num text-xs">{formatCurrency(so.grandTotal, currency)}</span>} status={so.status} />
                    ))}
                  </div>
                )}
              </SectionCard>

              <SectionCard
                title="Recent Transactions"
                action={<Link href="/dashboard/transactions" className="flex items-center gap-0.5 text-xs font-medium text-primary hover:underline">View <ArrowUpRight className="h-3 w-3" /></Link>}
                bodyClassName="p-4"
              >
                {(operations?.recentTransactions ?? []).length === 0 ? (
                  <EmptyState text="No recent transactions." />
                ) : (
                  <div className="space-y-2">
                    {operations?.recentTransactions.map((tx) => (
                      <DetailRow
                        key={tx.id}
                        title={`${tx.category} (${tx.type})`}
                        subtitle={new Date(tx.transactionDate).toLocaleDateString()}
                        trailing={<span className="num text-xs font-medium">{formatCurrency(tx.amount, tx.currency as "BDT" | "USD")}</span>}
                        status={tx.status}
                      />
                    ))}
                  </div>
                )}
              </SectionCard>

              <SectionCard title="Recent Stock Movements" bodyClassName="p-4">
                {(operations?.recentStockMovements ?? []).length === 0 ? (
                  <EmptyState text="No stock movements yet." />
                ) : (
                  <div className="space-y-2">
                    {operations?.recentStockMovements.map((mv) => (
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

              <SectionCard
                title="Upcoming Deliveries"
                action={<Link href="/dashboard/shipments" className="flex items-center gap-0.5 text-xs font-medium text-primary hover:underline">View <ArrowUpRight className="h-3 w-3" /></Link>}
                bodyClassName="p-4"
              >
                {(operations?.upcomingDeliveries ?? []).length === 0 ? (
                  <EmptyState text="No active shipments in transit." />
                ) : (
                  <div className="space-y-2">
                    {operations?.upcomingDeliveries.map((s) => (
                      <DetailRow
                        key={s.id}
                        title={s.shipmentNumber}
                        subtitle={`${s.carrier}${s.salesOrder?.customer?.name ? ` · ${s.salesOrder.customer.name}` : ""}`}
                        status={s.status}
                      />
                    ))}
                  </div>
                )}
              </SectionCard>

              <SectionCard
                title="Low Stock Alerts"
                action={<Link href="/dashboard/inventory" className="flex items-center gap-0.5 text-xs font-medium text-primary hover:underline">View <ArrowUpRight className="h-3 w-3" /></Link>}
                bodyClassName="p-4"
              >
                {(operations?.lowStockAlerts ?? []).length === 0 ? (
                  <EmptyState text="All products above minimum threshold." />
                ) : (
                  <div className="space-y-2">
                    {operations?.lowStockAlerts.map((item) => (
                      <DetailRow key={item.productId} title={item.name} subtitle={item.sku} status={`${item.totalStock} / ${item.minStockLevel} ${item.unit}`} />
                    ))}
                  </div>
                )}
              </SectionCard>
            </div>
          </div>

          {/* 5. Organization Overview */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Organization Overview
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {orgCards.map((card) => (
                <StatCard key={card.label} label={card.label} value={card.value} icon={card.icon} tone={card.tone} isLoading={isLoading} />
              ))}
            </div>
            <div className="grid gap-5 lg:grid-cols-2">
              <SectionCard
                title="Team Member Activity"
                action={<Link href="/dashboard/team" className="flex items-center gap-0.5 text-xs font-medium text-primary hover:underline">Manage <ArrowUpRight className="h-3 w-3" /></Link>}
                bodyClassName="p-0"
              >
                {(organization?.teamMemberActivity ?? []).length === 0 ? (
                  <div className="p-5">
                    <EmptyState text="No team members yet." />
                  </div>
                ) : (
                  <div className="max-h-72 overflow-auto">
                    <table className="w-full text-xs">
                      <thead className="sticky top-0 bg-muted/60 text-muted-foreground backdrop-blur">
                        <tr>
                          <th className="px-4 py-2 text-left font-medium">Member</th>
                          <th className="px-4 py-2 text-left font-medium">Role</th>
                          <th className="px-4 py-2 text-right font-medium">Actions</th>
                          <th className="px-4 py-2 text-right font-medium">Last Active</th>
                        </tr>
                      </thead>
                      <tbody>
                        {organization?.teamMemberActivity.map((m) => (
                          <tr key={m.userId} className="border-t border-border">
                            <td className="px-4 py-2">
                              <p className="font-medium">{m.name}</p>
                              <p className="text-[11px] text-muted-foreground">{m.email}</p>
                            </td>
                            <td className="px-4 py-2">
                              <StatusBadge status={m.role} />
                            </td>
                            <td className="num px-4 py-2 text-right">{m.actionCount}</td>
                            <td className="px-4 py-2 text-right text-muted-foreground">
                              {m.lastActiveAt ? new Date(m.lastActiveAt).toLocaleDateString() : "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </SectionCard>

              <SectionCard title="Recent Team & Organization Activity" bodyClassName="p-4">
                {organizationActivities.length === 0 ? (
                  <EmptyState text="No organization activity yet." />
                ) : (
                  <div className="space-y-2">
                    {organizationActivities.map((act) => (
                      <DetailRow
                        key={act.id}
                        title={act.action.replace(/_/g, " ")}
                        subtitle={`${act.entityType} · ${act.user?.name ?? "System"}`}
                        trailing={<span className="shrink-0 text-[11px] text-muted-foreground">{new Date(act.createdAt).toLocaleDateString()}</span>}
                      />
                    ))}
                  </div>
                )}
              </SectionCard>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
