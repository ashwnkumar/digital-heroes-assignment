import { describe, expect, it } from "vitest";
import { formatGbp } from "@/lib/currency";

describe("formatGbp", () => {
  it("formats pound amounts with UK grouping and pence", () => {
    expect(formatGbp(1234.5)).toContain(String.fromCharCode(163));
    expect(formatGbp(1234.5)).toContain("1,234.50");
  });
});
