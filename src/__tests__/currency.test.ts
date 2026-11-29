import { describe, expect, it } from "vitest";
import { formatInr } from "@/lib/currency";

describe("formatInr", () => {
  it("formats rupee amounts with Indian grouping and paise", () => {
    expect(formatInr(1234.5)).toContain("₹");
    expect(formatInr(1234.5)).toContain("1,234.50");
  });
});
