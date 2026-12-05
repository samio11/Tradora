import { Router } from "express";
import {
  authenticate,
  requireOrg,
  requirePermission,
} from "../../app/middlewares/auth.middleware";
import { validateRequest } from "../../app/middlewares/validateRequest";
import { transactionsController } from "./transactions.controller";
import {
  createTransactionSchema,
  updateTransactionSchema,
} from "./transactions.validation";

const router = Router();
router.use(authenticate, requireOrg);

router.post(
  "/",
  requirePermission("transaction:write"),
  validateRequest(createTransactionSchema),
  transactionsController.create
);
router.get("/", requirePermission("transaction:read"), transactionsController.list);
router.get("/summary", requirePermission("transaction:read"), transactionsController.summary);
router.patch(
  "/:id",
  requirePermission("transaction:write"),
  validateRequest(updateTransactionSchema),
  transactionsController.update
);
router.delete("/:id", requirePermission("transaction:write"), transactionsController.remove);

export const transactionsRoutes = router;
