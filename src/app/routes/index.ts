import { Router } from "express";
import { aiAssistantRoutes } from "../../modules/ai-assistant/ai-assistant.routes";
import { analyticsRoutes } from "../../modules/analytics/analytics.routes";
import { categoriesRoutes } from "../../modules/categories/categories.routes";
import { customersRoutes } from "../../modules/customers/customers.routes";
import { inventoryRoutes } from "../../modules/inventory/inventory.routes";
import { organizationsRoutes } from "../../modules/organizations/organizations.routes";
import { procurementRoutes } from "../../modules/procurement/procurement.routes";
import { productsRoutes } from "../../modules/products/products.routes";
import { purchaseOrdersRoutes } from "../../modules/purchase-orders/purchase-orders.routes";
import { salesOrdersRoutes } from "../../modules/sales-orders/sales-orders.routes";
import { shipmentsRoutes } from "../../modules/shipments/shipments.routes";
import { suppliersRoutes } from "../../modules/suppliers/suppliers.routes";
import { transactionsRoutes } from "../../modules/transactions/transactions.routes";
import { tasksRoutes } from "../../modules/tasks/tasks.routes";
import { usersRoutes } from "../../modules/users/users.routes";
import { warehousesRoutes } from "../../modules/warehouses/warehouses.routes";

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
