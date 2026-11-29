import { describe, expect, it, vi } from "vitest";
import {
  fitPlaceholderText,
  type FitPlaceholderTextInput,
} from "@/lib/fitting";

const BASE_PLACEHOLDER: FitPlaceholderTextInput["placeholder"] = {
  width_mm: 30,
  min_font_pt: 8,
  max_font_pt: 24,
  default_font_pt: 20,
  shrink_to_fit: true,
  tracking_em: 0,
  font_family: "Test Sans",
};

const linearMeasurer = (text: string, _fontFamily: string, fontSizePt: number) =>
  Array.from(text).length * fontSizePt * 0.08;

describe("fitPlaceholderText", () => {
  it("clamps requested font size to the template maximum", () => {
    const result = fitPlaceholderText({
      placeholder: BASE_PLACEHOLDER,
      text: "OK",
      requestedFontPt: 100,
      measureTextWidthMm: linearMeasurer,
    });

    expect(result.fontSizePt).toBe(24);
    expect(result.fitsWidth).toBe(true);
  });

  it("shrinks text to fit while respecting tracking", () => {
    const result = fitPlaceholderText({
      placeholder: { ...BASE_PLACEHOLDER, width_mm: 10, tracking_em: 0.1 },
      text: "LONG LABEL",
      measureTextWidthMm: linearMeasurer,
    });

    expect(result.fontSizePt).toBeGreaterThanOrEqual(BASE_PLACEHOLDER.min_font_pt);
    expect(result.fontSizePt).toBeLessThan(BASE_PLACEHOLDER.default_font_pt);
    expect(result.textWidthMm).toBeLessThanOrEqual(10);
    expect(result.trackingEm).toBe(0.1);
    expect(result.fitsWidth).toBe(true);
  });

  it("reports overflow when text cannot fit at the minimum font size", () => {
    const result = fitPlaceholderText({
      placeholder: { ...BASE_PLACEHOLDER, width_mm: 1 },
      text: "A very long label",
      measureTextWidthMm: linearMeasurer,
    });

    expect(result.fontSizePt).toBe(BASE_PLACEHOLDER.min_font_pt);
    expect(result.fitsWidth).toBe(false);
  });

  it("does not shrink when the placeholder disables shrink-to-fit", () => {
    const result = fitPlaceholderText({
      placeholder: { ...BASE_PLACEHOLDER, width_mm: 2, shrink_to_fit: false },
      text: "A long label",
      measureTextWidthMm: linearMeasurer,
    });

    expect(result.fontSizePt).toBe(BASE_PLACEHOLDER.default_font_pt);
    expect(result.fitsWidth).toBe(false);
  });

  it("rejects invalid placeholder bounds and invalid measurements", () => {
    const measure = vi.fn(() => Number.NaN);

    expect(() =>
      fitPlaceholderText({
        placeholder: { ...BASE_PLACEHOLDER, min_font_pt: 30 },
        text: "Hi",
        measureTextWidthMm: linearMeasurer,
      })
    ).toThrow(RangeError);

    expect(() =>
      fitPlaceholderText({
        placeholder: BASE_PLACEHOLDER,
        text: "Hi",
        measureTextWidthMm: measure,
      })
    ).toThrow(RangeError);
  });
});
