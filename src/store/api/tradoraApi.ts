import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import { API_BASE_URL } from "@/lib/constants";
import type { RootState } from "../store";
import {
  ActivityItem,
  AIConversation,
  ApiResponse,
  AuthUser,
  Category,
  Customer,
  DocumentRecord,
  InventoryItem,
  InventoryValuation,
  Invitation,
  LowStockAlertItem,
  NotificationItem,
  Organization,
  OrganizationMembership,
  OrgMember,
  Product,
  PurchaseOrder,
  ReorderSuggestion,
  SalesOrder,
  Shipment,
  StockMovement,
  Supplier,
  SupplierPerformanceItem,
  Transaction,
  TransactionSummary,
  TaskRecord,
  Warehouse,
  WarehouseDetail,
} from "@/types";

export const getErrorMessage = (err: unknown, fallback = "Operation failed"): string => {
  if (!err || typeof err !== "object") return fallback;
  const e = err as {
    data?: { message?: string; errorSources?: Array<{ path?: string; message?: string }> };
    message?: string;
    error?: string;
  };
  const firstSource = e.data?.errorSources?.[0];
  if (e.data?.message === "Validation Error" && firstSource?.message) {
    return firstSource.path ? `${firstSource.path}: ${firstSource.message}` : firstSource.message;
  }
  return e.data?.message || firstSource?.message || e.message || e.error || fallback;
};

export const tradoraApi = createApi({
  reducerPath: "tradoraApi",
  baseQuery: fetchBaseQuery({
    baseUrl: API_BASE_URL,
    credentials: "include",
    prepareHeaders: (headers, { getState }) => {
      const state = getState() as RootState;
      const orgId =
        state.app.activeOrganizationId ||
        (typeof window !== "undefined" ? localStorage.getItem("tradora_active_org") : null);
      if (orgId) {
        headers.set("x-organization-id", orgId);
      }
      return headers;
    },
  }),
  tagTypes: [
    "Auth",
    "Organizations",
    "Team",
    "Tasks",
    "Suppliers",
    "Customers",
    "Categories",
    "Products",
    "Warehouses",
    "Inventory",
    "PurchaseOrders",
    "SalesOrders",
    "Shipments",
    "Transactions",
    "Analytics",
    "Notifications",
    "Documents",
    "AI",
  ],
  endpoints: (builder) => ({
    // Auth
    getMe: builder.query<
      ApiResponse<{
        user: AuthUser;
        activeOrganization: Organization | null;
        organizations: OrganizationMembership[];
      }>,
      void
    >({
      query: () => "/auth/me",
      providesTags: ["Auth", "Organizations"],
    }),
    login: builder.mutation<ApiResponse<unknown>, { email: string; password: string }>({
      query: (body) => ({ url: "/auth/login", method: "POST", body }),
      invalidatesTags: ["Auth", "Organizations"],
    }),
    register: builder.mutation<
      ApiResponse<unknown>,
      { name: string; email: string; password: string; phone?: string; preferredLanguage?: string }
    >({
      query: (body) => ({ url: "/auth/register", method: "POST", body }),
      invalidatesTags: ["Auth"],
    }),
    logout: builder.mutation<ApiResponse<null>, void>({
      query: () => ({ url: "/auth/logout", method: "POST" }),
      invalidatesTags: ["Auth", "Organizations", "Analytics"],
    }),

    // Organizations
    getOrganizations: builder.query<ApiResponse<OrganizationMembership[]>, void>({
      query: () => "/organizations",
      providesTags: ["Organizations"],
    }),
    createOrganization: builder.mutation<ApiResponse<Organization>, Record<string, unknown>>({
      query: (body) => ({ url: "/organizations", method: "POST", body }),
      invalidatesTags: ["Organizations", "Auth", "Analytics"],
    }),
    updateOrganization: builder.mutation<
      ApiResponse<Organization>,
      { id: string; body: Record<string, unknown> }
    >({
      query: ({ id, body }) => ({ url: `/organizations/${id}`, method: "PATCH", body }),
      invalidatesTags: ["Organizations", "Auth", "Analytics"],
    }),
    uploadOrganizationLogo: builder.mutation<
      ApiResponse<Organization>,
      { id: string; formData: FormData }
    >({
      query: ({ id, formData }) => ({
        url: `/organizations/${id}/logo`,
        method: "POST",
        body: formData,
      }),
      invalidatesTags: ["Organizations", "Auth"],
    }),
    switchOrganization: builder.mutation<ApiResponse<unknown>, string>({
      query: (id) => ({ url: `/organizations/${id}/switch`, method: "POST" }),
      invalidatesTags: [
        "Auth",
        "Organizations",
        "Team",
        "Tasks",
        "Suppliers",
        "Customers",
        "Categories",
        "Products",
        "Warehouses",
        "Inventory",
        "PurchaseOrders",
        "SalesOrders",
        "Shipments",
        "Transactions",
        "Analytics",
        "Notifications",
        "Documents",
        "AI",
      ],
    }),
    deleteOrganization: builder.mutation<ApiResponse<Organization>, string>({
      query: (id) => ({ url: `/organizations/${id}`, method: "DELETE" }),
      invalidatesTags: ["Organizations", "Auth"],
    }),

    // Users & Team
    updateProfile: builder.mutation<ApiResponse<AuthUser>, FormData | Record<string, unknown>>({
      query: (body) => ({ url: "/users/profile", method: "PATCH", body }),
      invalidatesTags: ["Auth", "Team"],
    }),
    getMembers: builder.query<ApiResponse<OrgMember[]>, void>({
      query: () => "/users/members",
      providesTags: ["Team"],
    }),
    getInvitations: builder.query<ApiResponse<Invitation[]>, void>({
      query: () => "/users/invitations",
      providesTags: ["Team"],
    }),
    inviteMember: builder.mutation<ApiResponse<Invitation>, { email: string; role: string }>({
      query: (body) => ({ url: "/users/invitations", method: "POST", body }),
      invalidatesTags: ["Team"],
    }),
    acceptInvitation: builder.mutation<ApiResponse<unknown>, { token: string }>({
      query: (body) => ({ url: "/users/invitations/accept", method: "POST", body }),
      invalidatesTags: ["Auth", "Organizations", "Team"],
    }),
    cancelInvitation: builder.mutation<ApiResponse<unknown>, string>({
      query: (id) => ({ url: `/users/invitations/${id}`, method: "DELETE" }),
      invalidatesTags: ["Team"],
    }),
    updateMemberRole: builder.mutation<
      ApiResponse<OrgMember>,
      { memberId: string; role: string }
    >({
      query: ({ memberId, role }) => ({
        url: `/users/members/${memberId}/role`,
        method: "PATCH",
        body: { role },
      }),
      invalidatesTags: ["Team"],
    }),
    removeMember: builder.mutation<ApiResponse<null>, string>({
      query: (memberId) => ({ url: `/users/members/${memberId}`, method: "DELETE" }),
      invalidatesTags: ["Team"],
    }),
    getTasks: builder.query<ApiResponse<TaskRecord[]>, Record<string, unknown> | void>({
      query: (params) => ({ url: "/tasks", params: params ?? {} }),
      providesTags: ["Tasks"],
    }),
    createTask: builder.mutation<
      ApiResponse<TaskRecord>,
      { title: string; description?: string; assignedToId: string; dueDate?: string | null }
    >({
      query: (body) => ({ url: "/tasks", method: "POST", body }),
      invalidatesTags: ["Tasks", "Analytics", "Notifications"],
    }),
    updateTask: builder.mutation<
      ApiResponse<TaskRecord>,
      { id: string; body: Partial<Pick<TaskRecord, "title" | "description" | "status" | "assignedToId" | "dueDate">> }
    >({
      query: ({ id, body }) => ({ url: `/tasks/${id}`, method: "PATCH", body }),
      invalidatesTags: ["Tasks", "Analytics"],
    }),

    // Suppliers
    getSuppliers: builder.query<ApiResponse<Supplier[]>, Record<string, unknown> | void>({
      query: (params) => ({ url: "/suppliers", params: params ?? {} }),
      providesTags: ["Suppliers"],
    }),
    getSupplierById: builder.query<ApiResponse<Supplier>, string>({
      query: (id) => `/suppliers/${id}`,
      providesTags: ["Suppliers"],
    }),
    createSupplier: builder.mutation<ApiResponse<Supplier>, Record<string, unknown>>({
      query: (body) => ({ url: "/suppliers", method: "POST", body }),
      invalidatesTags: ["Suppliers", "Analytics"],
    }),
    updateSupplier: builder.mutation<
      ApiResponse<Supplier>,
      { id: string; body: Record<string, unknown> }
    >({
      query: ({ id, body }) => ({ url: `/suppliers/${id}`, method: "PATCH", body }),
      invalidatesTags: ["Suppliers", "Analytics"],
    }),
    deleteSupplier: builder.mutation<ApiResponse<Supplier>, string>({
      query: (id) => ({ url: `/suppliers/${id}`, method: "DELETE" }),
      invalidatesTags: ["Suppliers", "Analytics"],
    }),

    // Customers
    getCustomers: builder.query<ApiResponse<Customer[]>, Record<string, unknown> | void>({
      query: (params) => ({ url: "/customers", params: params ?? {} }),
      providesTags: ["Customers"],
    }),
    getCustomerById: builder.query<ApiResponse<Customer>, string>({
      query: (id) => `/customers/${id}`,
      providesTags: ["Customers"],
    }),
    createCustomer: builder.mutation<ApiResponse<Customer>, Record<string, unknown>>({
      query: (body) => ({ url: "/customers", method: "POST", body }),
      invalidatesTags: ["Customers", "Analytics"],
    }),
    updateCustomer: builder.mutation<
      ApiResponse<Customer>,
      { id: string; body: Record<string, unknown> }
    >({
      query: ({ id, body }) => ({ url: `/customers/${id}`, method: "PATCH", body }),
      invalidatesTags: ["Customers", "Analytics"],
    }),
    deleteCustomer: builder.mutation<ApiResponse<Customer>, string>({
      query: (id) => ({ url: `/customers/${id}`, method: "DELETE" }),
      invalidatesTags: ["Customers", "Analytics"],
    }),

    // Categories
    getCategories: builder.query<ApiResponse<Category[]>, Record<string, unknown> | void>({
      query: (params) => ({ url: "/categories", params: params ?? {} }),
      providesTags: ["Categories"],
    }),
    createCategory: builder.mutation<ApiResponse<Category>, Record<string, unknown>>({
      query: (body) => ({ url: "/categories", method: "POST", body }),
      invalidatesTags: ["Categories"],
    }),
    updateCategory: builder.mutation<
      ApiResponse<Category>,
      { id: string; body: Record<string, unknown> }
    >({
      query: ({ id, body }) => ({ url: `/categories/${id}`, method: "PATCH", body }),
      invalidatesTags: ["Categories", "Products"],
    }),
    deleteCategory: builder.mutation<ApiResponse<Category>, string>({
      query: (id) => ({ url: `/categories/${id}`, method: "DELETE" }),
      invalidatesTags: ["Categories", "Products"],
    }),

    // Products
    getProducts: builder.query<ApiResponse<Product[]>, Record<string, unknown> | void>({
      query: (params) => ({ url: "/products", params: params ?? {} }),
      providesTags: ["Products"],
    }),
    createProduct: builder.mutation<ApiResponse<Product>, FormData | Record<string, unknown>>({
      query: (body) => ({ url: "/products", method: "POST", body }),
      invalidatesTags: ["Products", "Analytics", "Inventory"],
    }),
    updateProduct: builder.mutation<
      ApiResponse<Product>,
      { id: string; body: FormData | Record<string, unknown> }
    >({
      query: ({ id, body }) => ({ url: `/products/${id}`, method: "PATCH", body }),
      invalidatesTags: ["Products", "Analytics", "Inventory"],
    }),
    deleteProduct: builder.mutation<ApiResponse<Product>, string>({
      query: (id) => ({ url: `/products/${id}`, method: "DELETE" }),
      invalidatesTags: ["Products", "Analytics", "Inventory"],
    }),

    // Warehouses
    getWarehouses: builder.query<ApiResponse<Warehouse[]>, Record<string, unknown> | void>({
      query: (params) => ({ url: "/warehouses", params: params ?? {} }),
      providesTags: ["Warehouses"],
    }),
    getWarehouseById: builder.query<ApiResponse<WarehouseDetail>, string>({
      query: (id) => `/warehouses/${id}`,
      providesTags: ["Warehouses", "Inventory"],
    }),
    createWarehouse: builder.mutation<ApiResponse<Warehouse>, Record<string, unknown>>({
      query: (body) => ({ url: "/warehouses", method: "POST", body }),
      invalidatesTags: ["Warehouses", "Analytics", "Inventory"],
    }),
    updateWarehouse: builder.mutation<
      ApiResponse<Warehouse>,
      { id: string; body: Record<string, unknown> }
    >({
      query: ({ id, body }) => ({ url: `/warehouses/${id}`, method: "PATCH", body }),
      invalidatesTags: ["Warehouses", "Analytics"],
    }),
    deleteWarehouse: builder.mutation<ApiResponse<Warehouse>, string>({
      query: (id) => ({ url: `/warehouses/${id}`, method: "DELETE" }),
      invalidatesTags: ["Warehouses", "Analytics"],
    }),

    // Inventory
    getInventory: builder.query<ApiResponse<InventoryItem[]>, Record<string, unknown> | void>({
      query: (params) => ({ url: "/inventory", params: params ?? {} }),
      providesTags: ["Inventory"],
    }),
    getStockMovements: builder.query<ApiResponse<StockMovement[]>, Record<string, unknown> | void>({
      query: (params) => ({ url: "/inventory/movements", params: params ?? {} }),
      providesTags: ["Inventory"],
    }),
    getInventoryValuation: builder.query<ApiResponse<InventoryValuation>, void>({
      query: () => "/inventory/valuation",
      providesTags: ["Inventory"],
    }),
    getLowStockAlerts: builder.query<ApiResponse<LowStockAlertItem[]>, void>({
      query: () => "/inventory/alerts",
      providesTags: ["Inventory"],
    }),
    adjustStock: builder.mutation<ApiResponse<unknown>, Record<string, unknown>>({
      query: (body) => ({ url: "/inventory/adjustments", method: "POST", body }),
      invalidatesTags: ["Inventory", "Products", "Warehouses", "Analytics", "Notifications"],
    }),
    transferStock: builder.mutation<ApiResponse<unknown>, Record<string, unknown>>({
      query: (body) => ({ url: "/inventory/transfers", method: "POST", body }),
      invalidatesTags: ["Inventory", "Warehouses", "Analytics"],
    }),

    // Procurement
    getReorderSuggestions: builder.query<ApiResponse<ReorderSuggestion[]>, void>({
      query: () => "/procurement/reorder-suggestions",
      providesTags: ["Inventory", "PurchaseOrders"],
    }),
    getSupplierPerformance: builder.query<ApiResponse<SupplierPerformanceItem[]>, void>({
      query: () => "/procurement/supplier-performance",
      providesTags: ["Suppliers", "PurchaseOrders"],
    }),
    generateProcurementPO: builder.mutation<ApiResponse<PurchaseOrder>, Record<string, unknown>>({
      query: (body) => ({ url: "/procurement/generate-po", method: "POST", body }),
      invalidatesTags: ["PurchaseOrders", "Analytics"],
    }),

    // Purchase Orders
    getPurchaseOrders: builder.query<ApiResponse<PurchaseOrder[]>, Record<string, unknown> | void>({
      query: (params) => ({ url: "/purchase-orders", params: params ?? {} }),
      providesTags: ["PurchaseOrders"],
    }),
    getPurchaseOrderById: builder.query<ApiResponse<PurchaseOrder>, string>({
      query: (id) => `/purchase-orders/${id}`,
      providesTags: ["PurchaseOrders"],
    }),
    createPurchaseOrder: builder.mutation<ApiResponse<PurchaseOrder>, Record<string, unknown>>({
      query: (body) => ({ url: "/purchase-orders", method: "POST", body }),
      invalidatesTags: ["PurchaseOrders", "Analytics"],
    }),
    updatePurchaseOrder: builder.mutation<
      ApiResponse<PurchaseOrder>,
      { id: string; body: Record<string, unknown> }
    >({
      query: ({ id, body }) => ({ url: `/purchase-orders/${id}`, method: "PATCH", body }),
      invalidatesTags: ["PurchaseOrders", "Analytics"],
    }),
    receivePurchaseOrder: builder.mutation<
      ApiResponse<PurchaseOrder>,
      { id: string; body: Record<string, unknown> }
    >({
      query: ({ id, body }) => ({ url: `/purchase-orders/${id}/receive`, method: "POST", body }),
      invalidatesTags: [
        "PurchaseOrders",
        "Inventory",
        "Products",
        "Warehouses",
        "Transactions",
        "Analytics",
        "Notifications",
      ],
    }),
    deletePurchaseOrder: builder.mutation<ApiResponse<PurchaseOrder>, string>({
      query: (id) => ({ url: `/purchase-orders/${id}`, method: "DELETE" }),
      invalidatesTags: ["PurchaseOrders", "Analytics"],
    }),

    // Sales Orders
    getSalesOrders: builder.query<ApiResponse<SalesOrder[]>, Record<string, unknown> | void>({
      query: (params) => ({ url: "/sales-orders", params: params ?? {} }),
      providesTags: ["SalesOrders"],
    }),
    getSalesOrderById: builder.query<ApiResponse<SalesOrder>, string>({
      query: (id) => `/sales-orders/${id}`,
      providesTags: ["SalesOrders"],
    }),
    createSalesOrder: builder.mutation<ApiResponse<SalesOrder>, Record<string, unknown>>({
      query: (body) => ({ url: "/sales-orders", method: "POST", body }),
      invalidatesTags: [
        "SalesOrders",
        "Inventory",
        "Products",
        "Transactions",
        "Analytics",
        "Notifications",
      ],
    }),
    updateSalesOrder: builder.mutation<
      ApiResponse<SalesOrder>,
      { id: string; body: Record<string, unknown> }
    >({
      query: ({ id, body }) => ({ url: `/sales-orders/${id}`, method: "PATCH", body }),
      invalidatesTags: [
        "SalesOrders",
        "Inventory",
        "Products",
        "Transactions",
        "Analytics",
        "Notifications",
      ],
    }),
    deleteSalesOrder: builder.mutation<ApiResponse<SalesOrder>, string>({
      query: (id) => ({ url: `/sales-orders/${id}`, method: "DELETE" }),
      invalidatesTags: ["SalesOrders", "Analytics"],
    }),

    // Shipments
    getShipments: builder.query<ApiResponse<Shipment[]>, Record<string, unknown> | void>({
      query: (params) => ({ url: "/shipments", params: params ?? {} }),
      providesTags: ["Shipments"],
    }),
    getShipmentById: builder.query<ApiResponse<Shipment>, string>({
      query: (id) => `/shipments/${id}`,
      providesTags: ["Shipments"],
    }),
    createShipment: builder.mutation<ApiResponse<Shipment>, Record<string, unknown>>({
      query: (body) => ({ url: "/shipments", method: "POST", body }),
      invalidatesTags: ["Shipments", "SalesOrders", "Analytics", "Transactions"],
    }),
    updateShipment: builder.mutation<
      ApiResponse<Shipment>,
      { id: string; body: Record<string, unknown> }
    >({
      query: ({ id, body }) => ({ url: `/shipments/${id}`, method: "PATCH", body }),
      invalidatesTags: ["Shipments", "SalesOrders", "Analytics", "Notifications"],
    }),

    // Transactions
    getTransactions: builder.query<ApiResponse<Transaction[]>, Record<string, unknown> | void>({
      query: (params) => ({ url: "/transactions", params: params ?? {} }),
      providesTags: ["Transactions"],
    }),
    getTransactionSummary: builder.query<
      ApiResponse<TransactionSummary>,
      Record<string, unknown> | void
    >({
      query: (params) => ({ url: "/transactions/summary", params: params ?? {} }),
      providesTags: ["Transactions"],
    }),
    createTransaction: builder.mutation<ApiResponse<Transaction>, Record<string, unknown>>({
      query: (body) => ({ url: "/transactions", method: "POST", body }),
      invalidatesTags: ["Transactions", "Analytics"],
    }),
    updateTransaction: builder.mutation<
      ApiResponse<Transaction>,
      { id: string; body: Record<string, unknown> }
    >({
      query: ({ id, body }) => ({ url: `/transactions/${id}`, method: "PATCH", body }),
      invalidatesTags: ["Transactions", "Analytics"],
    }),
    deleteTransaction: builder.mutation<ApiResponse<null>, string>({
      query: (id) => ({ url: `/transactions/${id}`, method: "DELETE" }),
      invalidatesTags: ["Transactions", "Analytics"],
    }),

    // Analytics & Notifications
    getDashboard: builder.query<ApiResponse<Record<string, unknown>>, Record<string, unknown> | void>({
      query: (params) => ({ url: "/analytics/dashboard", params: params ?? {} }),
      providesTags: ["Analytics"],
    }),
    getActivities: builder.query<
      ApiResponse<ActivityItem[]>,
      Record<string, unknown> | void
    >({
      query: (params) => ({ url: "/analytics/activities", params: params ?? {} }),
      providesTags: ["Analytics"],
    }),
    getNotifications: builder.query<
      ApiResponse<{ items: NotificationItem[]; unreadCount: number }>,
      Record<string, unknown> | void
    >({
      query: (params) => ({ url: "/analytics/notifications", params: params ?? {} }),
      providesTags: ["Notifications"],
    }),
    markNotificationRead: builder.mutation<ApiResponse<NotificationItem>, string>({
      query: (id) => ({ url: `/analytics/notifications/${id}/read`, method: "PATCH" }),
      invalidatesTags: ["Notifications"],
    }),
    markAllNotificationsRead: builder.mutation<ApiResponse<unknown>, void>({
      query: () => ({ url: "/analytics/notifications/read-all", method: "PATCH" }),
      invalidatesTags: ["Notifications"],
    }),

    // AI Assistant & Documents
    getDocuments: builder.query<ApiResponse<DocumentRecord[]>, Record<string, unknown> | void>({
      query: (params) => ({ url: "/ai/documents", params: params ?? {} }),
      providesTags: ["Documents"],
    }),
    uploadDocument: builder.mutation<ApiResponse<DocumentRecord>, FormData>({
      query: (formData) => ({ url: "/ai/documents", method: "POST", body: formData }),
      invalidatesTags: ["Documents", "AI"],
    }),
    reprocessDocument: builder.mutation<ApiResponse<DocumentRecord>, string>({
      query: (id) => ({ url: `/ai/documents/${id}/reprocess`, method: "POST" }),
      invalidatesTags: ["Documents", "AI"],
    }),
    deleteDocument: builder.mutation<ApiResponse<null>, string>({
      query: (id) => ({ url: `/ai/documents/${id}`, method: "DELETE" }),
      invalidatesTags: ["Documents", "AI"],
    }),
    getConversations: builder.query<ApiResponse<AIConversation[]>, void>({
      query: () => "/ai/conversations",
      providesTags: ["AI"],
    }),
    getConversationById: builder.query<ApiResponse<AIConversation>, string>({
      query: (id) => `/ai/conversations/${id}`,
      providesTags: ["AI"],
    }),
    deleteConversation: builder.mutation<ApiResponse<null>, string>({
      query: (id) => ({ url: `/ai/conversations/${id}`, method: "DELETE" }),
      invalidatesTags: ["AI"],
    }),
    askAi: builder.mutation<
      ApiResponse<{
        conversationId: string;
        message: unknown;
        answer: string;
        sources: Array<Record<string, unknown>>;
        model: string;
        provider: string;
      }>,
      { question: string; conversationId?: string }
    >({
      query: (body) => ({ url: "/ai/chat", method: "POST", body }),
      invalidatesTags: ["AI"],
    }),
  }),
});

export const {
  useGetMeQuery,
  useLoginMutation,
  useRegisterMutation,
  useLogoutMutation,
  useGetOrganizationsQuery,
  useCreateOrganizationMutation,
  useUpdateOrganizationMutation,
  useUploadOrganizationLogoMutation,
  useSwitchOrganizationMutation,
  useDeleteOrganizationMutation,
  useUpdateProfileMutation,
  useGetMembersQuery,
  useGetInvitationsQuery,
  useInviteMemberMutation,
  useAcceptInvitationMutation,
  useCancelInvitationMutation,
  useUpdateMemberRoleMutation,
  useRemoveMemberMutation,
  useGetTasksQuery,
  useCreateTaskMutation,
  useUpdateTaskMutation,
  useGetSuppliersQuery,
  useGetSupplierByIdQuery,
  useCreateSupplierMutation,
  useUpdateSupplierMutation,
  useDeleteSupplierMutation,
  useGetCustomersQuery,
  useGetCustomerByIdQuery,
  useCreateCustomerMutation,
  useUpdateCustomerMutation,
  useDeleteCustomerMutation,
  useGetCategoriesQuery,
  useCreateCategoryMutation,
  useUpdateCategoryMutation,
  useDeleteCategoryMutation,
  useGetProductsQuery,
  useCreateProductMutation,
  useUpdateProductMutation,
  useDeleteProductMutation,
  useGetWarehousesQuery,
  useGetWarehouseByIdQuery,
  useCreateWarehouseMutation,
  useUpdateWarehouseMutation,
  useDeleteWarehouseMutation,
  useGetInventoryQuery,
  useGetStockMovementsQuery,
  useGetInventoryValuationQuery,
  useGetLowStockAlertsQuery,
  useAdjustStockMutation,
  useTransferStockMutation,
  useGetReorderSuggestionsQuery,
  useGetSupplierPerformanceQuery,
  useGenerateProcurementPOMutation,
  useGetPurchaseOrdersQuery,
  useGetPurchaseOrderByIdQuery,
  useCreatePurchaseOrderMutation,
  useUpdatePurchaseOrderMutation,
  useReceivePurchaseOrderMutation,
  useDeletePurchaseOrderMutation,
  useGetSalesOrdersQuery,
  useGetSalesOrderByIdQuery,
  useCreateSalesOrderMutation,
  useUpdateSalesOrderMutation,
  useDeleteSalesOrderMutation,
  useGetShipmentsQuery,
  useGetShipmentByIdQuery,
  useCreateShipmentMutation,
  useUpdateShipmentMutation,
  useGetTransactionsQuery,
  useGetTransactionSummaryQuery,
  useCreateTransactionMutation,
  useUpdateTransactionMutation,
  useDeleteTransactionMutation,
  useGetDashboardQuery,
  useGetActivitiesQuery,
  useGetNotificationsQuery,
  useMarkNotificationReadMutation,
  useMarkAllNotificationsReadMutation,
  useGetDocumentsQuery,
  useUploadDocumentMutation,
  useReprocessDocumentMutation,
  useDeleteDocumentMutation,
  useGetConversationsQuery,
  useGetConversationByIdQuery,
  useDeleteConversationMutation,
  useAskAiMutation,
} = tradoraApi;
