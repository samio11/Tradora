import { Router } from "express";
import { aiAssistantRoutes } from "../../modules/ai-assistant/ai-assistant.routes.js";
import { analyticsRoutes } from "../../modules/analytics/analytics.routes.js";
import { categoriesRoutes } from "../../modules/categories/categories.routes.js";
import { customersRoutes } from "../../modules/customers/customers.routes.js";
import { inventoryRoutes } from "../../modules/inventory/inventory.routes.js";
import { organizationsRoutes } from "../../modules/organizations/organizations.routes.js";
import { procurementRoutes } from "../../modules/procurement/procurement.routes.js";
import { productsRoutes } from "../../modules/products/products.routes.js";
import { purchaseOrdersRoutes } from "../../modules/purchase-orders/purchase-orders.routes.js";
import { salesOrdersRoutes } from "../../modules/sales-orders/sales-orders.routes.js";
import { shipmentsRoutes } from "../../modules/shipments/shipments.routes.js";
import { suppliersRoutes } from "../../modules/suppliers/suppliers.routes.js";
import { transactionsRoutes } from "../../modules/transactions/transactions.routes.js";
import { tasksRoutes } from "../../modules/tasks/tasks.routes.js";
import { usersRoutes } from "../../modules/users/users.routes.js";
import { warehousesRoutes } from "../../modules/warehouses/warehouses.routes.js";

export const rootRouter = Router();

const moduleRoutes = [
  { path: "/organizations", element: organizationsRoutes },
  { path: "/users", element: usersRoutes },
  { path: "/suppliers", element: suppliersRoutes },
  { path: "/customers", element: customersRoutes },
  { path: "/categories", element: categoriesRoutes },
  { path: "/products", element: productsRoutes },
  { path: "/warehouses", element: warehousesRoutes },
  { path: "/inventory", element: inventoryRoutes },
  { path: "/procurement", element: procurementRoutes },
  { path: "/purchase-orders", element: purchaseOrdersRoutes },
  { path: "/sales-orders", element: salesOrdersRoutes },
  { path: "/shipments", element: shipmentsRoutes },
  { path: "/transactions", element: transactionsRoutes },
  { path: "/tasks", element: tasksRoutes },
  { path: "/analytics", element: analyticsRoutes },
  { path: "/ai", element: aiAssistantRoutes },
];

moduleRoutes.forEach((route) => rootRouter.use(route.path, route.element));
