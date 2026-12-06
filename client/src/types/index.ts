import { OrgRole } from "@/lib/constants";

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  meta?: PaginationMeta;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image?: string | null;
  phone?: string | null;
  preferredLanguage: "en" | "bn" | string;
  preferredTheme: "light" | "dark" | "system" | string;
  activeOrganizationId?: string | null;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  businessType: string;
  country: string;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  zipCode?: string | null;
  phone?: string | null;
  email?: string | null;
  currency: "BDT" | "USD";
  timezone: string;
  logo?: string | null;
  defaultTaxRate: string;
  allowNegativeStock: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OrganizationMembership {
  role: OrgRole;
  joinedAt?: string;
  organization: Organization;
}

export interface OrgMember {
  id: string;
  organizationId: string;
  userId: string;
  role: OrgRole;
  createdAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    image?: string | null;
    phone?: string | null;
    emailVerified: boolean;
  };
}

export interface Invitation {
  id: string;
  email: string;
  role: OrgRole;
  token: string;
  status: "PENDING" | "ACCEPTED" | "EXPIRED" | "CANCELLED";
  expiresAt: string;
  createdAt: string;
  invitedBy?: { id: string; name: string; email: string };
}

export interface Supplier {
  id: string;
  name: string;
  company?: string | null;
  email?: string | null;
  phone?: string | null;
  country: string;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  zipCode?: string | null;
  contactPerson?: string | null;
  registrationNumber?: string | null;
  paymentTerms?: string | null;
  status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
  notes?: string | null;
  createdAt: string;
  _count?: { purchaseOrders: number };
  purchaseOrders?: Array<{
    id: string;
    orderNumber: string;
    status: string;
    currency: "BDT" | "USD";
    grandTotal: string;
    orderDate: string;
  }>;
}

export interface Customer {
  id: string;
  name: string;
  company?: string | null;
  email?: string | null;
  phone?: string | null;
  country: string;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  zipCode?: string | null;
  status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
  notes?: string | null;
  createdAt: string;
  _count?: { salesOrders: number };
  salesOrders?: Array<{
    id: string;
    orderNumber: string;
    status: string;
    paymentStatus: string;
    currency: "BDT" | "USD";
    grandTotal: string;
    paidAmount: string;
    orderDate: string;
  }>;
  paymentSummary?: {
    totalOrderValue: string;
    totalPaid: string;
    outstandingBalance: string;
  };
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  createdAt: string;
  _count?: { products: number };
}

export interface Product {
  id: string;
  categoryId?: string | null;
  name: string;
  sku: string;
  barcode?: string | null;
  description?: string | null;
  unit: string;
  costPrice: string;
  sellingPrice: string;
  minStockLevel: number;
  images: string[];
  status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
  category?: { id: string; name: string } | null;
  totalStock?: number;
  availableStock?: number;
  isLowStock?: boolean;
  createdAt: string;
}

export interface Warehouse {
  id: string;
  name: string;
  code: string;
  location?: string | null;
  address?: string | null;
  city?: string | null;
  country: string;
  managerName?: string | null;
  managerPhone?: string | null;
  capacity?: number | null;
  isActive: boolean;
  totalUnits?: number;
  availableUnits?: number;
  skuCount?: number;
}

export interface InventoryItem {
  id: string;
  productId: string;
  warehouseId: string;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  isLowStock: boolean;
  stockValue: string;
  product: {
    id: string;
    name: string;
    sku: string;
    unit: string;
    costPrice: string;
    sellingPrice: string;
    minStockLevel: number;
    category?: { id: string; name: string } | null;
  };
  warehouse: {
    id: string;
    name: string;
    code: string;
    city?: string | null;
    country: string;
  };
}

export interface StockMovement {
  id: string;
  type: string;
  quantity: number;
  previousQuantity: number;
  newQuantity: number;
  referenceType?: string | null;
  referenceId?: string | null;
  reason?: string | null;
  createdAt: string;
  product: { id: string; name: string; sku: string; unit: string };
  warehouse: { id: string; name: string; code: string };
  targetWarehouse?: { id: string; name: string; code: string } | null;
  createdBy: { id: string; name: string; email: string };
}

export interface PurchaseOrder {
  id: string;
  orderNumber: string;
  supplierId: string;
  warehouseId: string;
  status: string;
  currency: "BDT" | "USD";
  subtotal: string;
  taxRate: string;
  taxAmount: string;
  shippingCost: string;
  grandTotal: string;
  orderDate: string;
  expectedDate?: string | null;
  receivedDate?: string | null;
  notes?: string | null;
  supplier: { id: string; name: string; company?: string | null; email?: string | null; phone?: string | null; address?: string | null };
  warehouse: { id: string; name: string; code: string };
  organization?: Partial<Organization>;
  items?: Array<{
    id: string;
    productId: string;
    quantity: number;
    receivedQuantity: number;
    unitPrice: string;
    totalPrice: string;
    product: { id: string; name: string; sku: string; unit: string };
  }>;
  transactions?: Transaction[];
  _count?: { items: number };
}

export interface SalesOrder {
  id: string;
  orderNumber: string;
  customerId: string;
  warehouseId: string;
  status: string;
  paymentStatus: "UNPAID" | "PARTIAL" | "PAID" | "REFUNDED";
  currency: "BDT" | "USD";
  subtotal: string;
  discountAmount: string;
  taxRate: string;
  taxAmount: string;
  shippingCost: string;
  grandTotal: string;
  paidAmount: string;
  stockDeducted: boolean;
  orderDate: string;
  notes?: string | null;
  customer: { id: string; name: string; company?: string | null; email?: string | null; phone?: string | null; address?: string | null };
  warehouse: { id: string; name: string; code: string };
  organization?: Partial<Organization>;
  items?: Array<{
    id: string;
    productId: string;
    quantity: number;
    unitPrice: string;
    totalPrice: string;
    product: { id: string; name: string; sku: string; unit: string };
  }>;
  shipments?: Shipment[];
  transactions?: Transaction[];
  _count?: { items: number; shipments: number };
}

export interface Shipment {
  id: string;
  shipmentNumber: string;
  salesOrderId: string;
  warehouseId: string;
  carrier: string;
  trackingNumber?: string | null;
  shippingCost: string;
  status: string;
  estimatedDeliveryDate?: string | null;
  actualDeliveryDate?: string | null;
  trackingEvents: Array<{
    status: string;
    location?: string | null;
    note?: string | null;
    timestamp: string;
  }>;
  notes?: string | null;
  createdAt: string;
  salesOrder: {
    id: string;
    orderNumber: string;
    customer?: { id: string; name: string; city?: string | null; country: string };
  };
  warehouse: { id: string; name: string; code: string };
}

export interface Transaction {
  id: string;
  type: "INCOME" | "EXPENSE";
  category: string;
  amount: string;
  currency: "BDT" | "USD";
  paymentMethod: string;
  status: "PENDING" | "COMPLETED" | "FAILED" | "CANCELLED";
  reference?: string | null;
  description?: string | null;
  transactionDate: string;
  purchaseOrder?: { id: string; orderNumber: string } | null;
  salesOrder?: { id: string; orderNumber: string } | null;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface DocumentRecord {
  id: string;
  title: string;
  fileName: string;
  fileType: "PDF" | "DOCX" | "TXT" | "CSV";
  fileSize: number;
  status: "PENDING" | "PROCESSING" | "PROCESSED" | "FAILED";
  chunkCount: number;
  errorMessage?: string | null;
  createdAt: string;
  uploadedBy?: { id: string; name: string; email: string };
}

export interface AIConversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  _count?: { messages: number };
  messages?: AIMessage[];
}

export interface AIMessage {
  id: string;
  role: "USER" | "ASSISTANT";
  content: string;
  sources?: Array<{
    type: "database" | "document";
    label?: string;
    documentId?: string;
    title?: string;
    fileName?: string;
    chunkIndex?: number;
    similarity?: number | null;
  }>;
  createdAt: string;
}

export interface WarehouseDetail extends Warehouse {
  inventories: Array<{
    id: string;
    quantity: number;
    reservedQuantity: number;
    product: {
      id: string;
      name: string;
      sku: string;
      unit: string;
      costPrice: string;
      sellingPrice: string;
      minStockLevel: number;
    };
  }>;
}

export interface InventoryValuation {
  totalUnits: number;
  totalCostValue: string;
  totalRetailValue: string;
  potentialMargin: string;
  byWarehouse: Array<{
    warehouseId: string;
    warehouseName: string;
    units: number;
    costValue: string;
    retailValue: string;
  }>;
}

export interface LowStockAlertItem {
  productId: string;
  name: string;
  sku: string;
  unit: string;
  category?: string | null;
  totalStock: number;
  minStockLevel: number;
  shortfall: number;
  warehouses: Array<{
    warehouseId: string;
    warehouseName: string;
    quantity: number;
  }>;
}

export interface ReorderSuggestion {
  productId: string;
  name: string;
  sku: string;
  unit: string;
  category?: string | null;
  currentStock: number;
  minStockLevel: number;
  suggestedQuantity: number;
  unitCostPrice: string;
  estimatedCost: string;
  preferredSupplier?: {
    id: string;
    name: string;
    company?: string | null;
    country: string;
  } | null;
}

export interface SupplierPerformanceItem {
  supplierId: string;
  name: string;
  company?: string | null;
  country: string;
  status: string;
  totalOrders: number;
  receivedOrders: number;
  completionRate: number;
  totalSpend: string;
}

export interface TransactionSummary {
  startDate: string;
  endDate: string;
  totalIncome: string;
  totalExpense: string;
  netCashFlow: string;
  transactionCount: number;
  byCategory: Record<string, string>;
  byPaymentMethod: Record<string, string>;
}

export interface ActivityItem {
  id: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
  user?: { id: string; name: string; email: string } | null;
}

export interface TaskRecord {
  id: string;
  title: string;
  description?: string | null;
  status: "OPEN" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  dueDate?: string | null;
  assignedToId: string;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  assignedTo: { id: string; name: string; image?: string | null };
  createdBy: { id: string; name: string };
}
