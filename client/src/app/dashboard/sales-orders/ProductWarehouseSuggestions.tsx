"use client";

import { Button } from "@/components/ui/button";
import { useGetInventoryQuery } from "@/store/api/tradoraApi";
import type { Warehouse } from "@/types";

interface ProductWarehouseSuggestionsProps {
  productId: string;
  quantity: number;
  warehouses: Warehouse[];
  selectedWarehouseId: string;
  onSelectWarehouse: (warehouseId: string) => void;
}

export function ProductWarehouseSuggestions({
  productId,
  quantity,
  warehouses,
  selectedWarehouseId,
  onSelectWarehouse,
}: ProductWarehouseSuggestionsProps) {
  const {
    currentData: inventoryData,
    isFetching,
    isError,
    refetch,
  } = useGetInventoryQuery({ productId, limit: 100 }, { skip: !productId });

  if (!productId) return null;

  const activeWarehouseIds = new Set(
    warehouses.filter((warehouse) => warehouse.isActive).map((warehouse) => warehouse.id)
  );
  const stockByWarehouse = (inventoryData?.data ?? [])
    .filter(
      (inventory) =>
        activeWarehouseIds.has(inventory.warehouseId) && inventory.availableQuantity > 0
    )
    .sort((a, b) => b.availableQuantity - a.availableQuantity);

  return (
    <div className="mt-1 space-y-1">
      <p className="text-[10px] text-muted-foreground">Available stock by warehouse</p>
      {isFetching && !inventoryData && (
        <p className="text-[10px] text-muted-foreground">Checking inventory...</p>
      )}
      {isError && !inventoryData && (
        <p className="text-[10px] text-destructive">
          Could not load stock.{" "}
          <Button
            type="button"
            variant="link"
            className="h-auto p-0 text-[10px]"
            onClick={() => void refetch()}
          >
            Try again
          </Button>
        </p>
      )}
      {inventoryData && !isFetching && stockByWarehouse.length === 0 && (
        <p className="text-[10px] text-muted-foreground">
          No stock in active warehouses. You can save this as a draft, but stock is required to
          confirm it.
        </p>
      )}
      {stockByWarehouse.length > 0 && (
        <div className="flex max-h-20 flex-wrap gap-1 overflow-y-auto">
          {stockByWarehouse.map((inventory) => {
            const shortage = Math.max(0, quantity - inventory.availableQuantity);
            return (
              <Button
                key={inventory.warehouseId}
                type="button"
                size="sm"
                variant={
                  selectedWarehouseId === inventory.warehouseId ? "default" : "outline"
                }
                className="h-6 px-2 text-[10px]"
                aria-pressed={selectedWarehouseId === inventory.warehouseId}
                onClick={() => onSelectWarehouse(inventory.warehouseId)}
              >
                {inventory.warehouse.name} · {inventory.availableQuantity}{" "}
                {inventory.product.unit}
                {shortage > 0 ? ` · short ${shortage}` : ""}
              </Button>
            );
          })}
        </div>
      )}
    </div>
  );
}
