import Decimal from "decimal.js";
import { Prisma } from "@prisma/client";

Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });

export type DecimalInput = Decimal | Prisma.Decimal | string | number;

export const toDecimal = (value: DecimalInput | null | undefined): Decimal => {
  if (value === null || value === undefined || value === "") {
    return new Decimal(0);
  }
  return new Decimal(value.toString());
};

export const toFixedMoney = (value: DecimalInput): string => {
  return toDecimal(value).toFixed(2);
};

export const toPrismaDecimal = (value: DecimalInput): Prisma.Decimal => {
  return new Prisma.Decimal(toDecimal(value).toFixed(2));
};

export const addMoney = (...values: DecimalInput[]): Decimal => {
  return values.reduce<Decimal>((acc, val) => acc.plus(toDecimal(val)), new Decimal(0));
};

export const subMoney = (a: DecimalInput, b: DecimalInput): Decimal => {
  return toDecimal(a).minus(toDecimal(b));
};

export const mulMoney = (a: DecimalInput, b: DecimalInput): Decimal => {
  return toDecimal(a).times(toDecimal(b));
};

export const calculateOrderTotals = (params: {
  items: Array<{ quantity: number; unitPrice: DecimalInput }>;
  taxRate?: DecimalInput;
  shippingCost?: DecimalInput;
  discountAmount?: DecimalInput;
}) => {
  let subtotal = new Decimal(0);
  const itemTotals = params.items.map((item) => {
    const lineTotal = mulMoney(item.quantity, item.unitPrice);
    subtotal = subtotal.plus(lineTotal);
    return lineTotal;
  });

  const discount = toDecimal(params.discountAmount ?? 0);
  const taxableAmount = Decimal.max(subtotal.minus(discount), new Decimal(0));
  const taxRate = toDecimal(params.taxRate ?? 0);
  const taxAmount = taxableAmount.times(taxRate).dividedBy(100);
  const shippingCost = toDecimal(params.shippingCost ?? 0);
  const grandTotal = taxableAmount.plus(taxAmount).plus(shippingCost);

  return {
    itemTotals: itemTotals.map((t) => toPrismaDecimal(t)),
    subtotal: toPrismaDecimal(subtotal),
    discountAmount: toPrismaDecimal(discount),
    taxRate: toPrismaDecimal(taxRate),
    taxAmount: toPrismaDecimal(taxAmount),
    shippingCost: toPrismaDecimal(shippingCost),
    grandTotal: toPrismaDecimal(grandTotal),
  };
};
