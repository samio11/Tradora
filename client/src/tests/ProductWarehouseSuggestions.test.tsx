import { fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { useGetInventoryQueryMock } = vi.hoisted(() => ({
  useGetInventoryQueryMock: vi.fn(),
}));

vi.mock("@/store/api/tradoraApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/store/api/tradoraApi")>()),
  useGetInventoryQuery: useGetInventoryQueryMock,
}));

import { ProductWarehouseSuggestions } from "@/app/dashboard/sales-orders/ProductWarehouseSuggestions";
import type { Warehouse } from "@/types";

const activeWarehouse: Warehouse = {
  id: "warehouse-active",
  name: "Dhaka Central Hub",
  code: "DHK-01",
  country: "Bangladesh",
  isActive: true,
};
const inactiveWarehouse: Warehouse = {
  id: "warehouse-inactive",
  name: "Inactive warehouse",
  code: "DHK-02",
  country: "Bangladesh",
  isActive: false,
};

describe("ProductWarehouseSuggestions", () => {
  beforeEach(() => {
    useGetInventoryQueryMock.mockReset();
  });

  it("shows available stock by active warehouse and selects the chosen warehouse", () => {
    useGetInventoryQueryMock.mockReturnValue({
      currentData: {
        data: [
          {
            warehouseId: activeWarehouse.id,
            warehouse: { name: activeWarehouse.name },
            availableQuantity: 12,
            product: { unit: "pcs" },
          },
          {
            warehouseId: inactiveWarehouse.id,
            warehouse: { name: inactiveWarehouse.name },
            availableQuantity: 50,
            product: { unit: "pcs" },
          },
        ],
      },
      isFetching: false,
      isError: false,
      refetch: vi.fn(),
    });
    const onSelectWarehouse = vi.fn();

    render(
      <ProductWarehouseSuggestions
        productId="product-1"
        quantity={15}
        warehouses={[activeWarehouse, inactiveWarehouse]}
        selectedWarehouseId=""
        onSelectWarehouse={onSelectWarehouse}
      />
    );

    const suggestion = screen.getByRole("button", {
      name: "Dhaka Central Hub · 12 pcs · short 3",
    });
    expect(suggestion).toBeInTheDocument();
    expect(screen.queryByText(/Inactive warehouse/)).not.toBeInTheDocument();

    fireEvent.click(suggestion);
    expect(onSelectWarehouse).toHaveBeenCalledWith(activeWarehouse.id);
  });

  it("offers a retry when inventory lookup fails", () => {
    const refetch = vi.fn();
    useGetInventoryQueryMock.mockReturnValue({
      currentData: undefined,
      isFetching: false,
      isError: true,
      refetch,
    });

    render(
      <ProductWarehouseSuggestions
        productId="product-1"
        quantity={1}
        warehouses={[activeWarehouse]}
        selectedWarehouseId=""
        onSelectWarehouse={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});
