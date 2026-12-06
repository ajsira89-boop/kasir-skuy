import { describe, expect, it } from "vitest";
import {
  calculateOrderTotals,
  formatCompactRupiah,
  formatRupiah,
} from "@/lib/format";

describe("format utilities", () => {
  it("formats Indonesian Rupiah without spaces and with dot separators", () => {
    expect(formatRupiah(0)).toBe("Rp0");
    expect(formatRupiah(24000)).toBe("Rp24.000");
    expect(formatRupiah(1518000)).toBe("Rp1.518.000");
    expect(formatRupiah(-5000)).toBe("-Rp5.000");
  });

  it("formats compact chart values accurately", () => {
    expect(formatCompactRupiah(0)).toBe("0");
    expect(formatCompactRupiah(132000)).toBe("132 rb");
    expect(formatCompactRupiah(338800)).toBe("338,8 rb");
    expect(formatCompactRupiah(1500000)).toBe("1,5 jt");
  });

  it("calculates subtotal, clamped discount, 10% tax, and grand total", () => {
    const result = calculateOrderTotals(
      [
        { unitPrice: 24000, quantity: 2 },
        { unitPrice: 28000, quantity: 1 },
        { unitPrice: 22000, quantity: 1 },
        { unitPrice: 20000, quantity: 1 },
      ],
      0,
      10
    );

    expect(result.subtotal).toBe(118000);
    expect(result.discount).toBe(0);
    expect(result.taxAmount).toBe(11800);
    expect(result.total).toBe(129800);
    expect(result.totalItems).toBe(5);
  });

  it("clamps discount so it never exceeds subtotal", () => {
    const result = calculateOrderTotals(
      [{ unitPrice: 24000, quantity: 1 }],
      50000,
      10
    );
    expect(result.discount).toBe(24000);
    expect(result.taxAmount).toBe(0);
    expect(result.total).toBe(0);
  });
});
