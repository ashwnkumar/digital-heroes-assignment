import { describe, expect, it } from "vitest";
import {
  clampElementPositionToZone,
  isElementInsidePrintableZone,
  type DesignerTextElement,
  type PrintableZone,
} from "@/lib/designer";

const ZONE: PrintableZone = {
  x_mm: 10,
  y_mm: 20,
  width_mm: 100,
  height_mm: 80,
};

const ELEMENT: Pick<
  DesignerTextElement,
  "xMm" | "yMm" | "widthMm" | "heightMm" | "rotation"
> = {
  xMm: 20,
  yMm: 30,
  widthMm: 30,
  heightMm: 12,
  rotation: 0,
};

describe("designer printable-zone bounds", () => {
  it("recognizes elements inside the printable zone", () => {
    expect(isElementInsidePrintableZone(ELEMENT, ZONE)).toBe(true);
  });

  it("clamps moved elements to the zone edges", () => {
    const position = clampElementPositionToZone(
      { ...ELEMENT, xMm: 200, yMm: -10 },
      ZONE
    );

    expect(position).toEqual({ xMm: 80, yMm: 20 });
    expect(
      isElementInsidePrintableZone({ ...ELEMENT, ...position }, ZONE)
    ).toBe(true);
  });

  it("includes rotated extents when validating and clamping", () => {
    const rotated = { ...ELEMENT, rotation: 90 };
    const position = clampElementPositionToZone(
      { ...rotated, xMm: 0, yMm: 200 },
      ZONE
    );
    const bounded = { ...rotated, ...position };

    expect(position).toEqual({ xMm: 22, yMm: 70 });
    expect(isElementInsidePrintableZone(bounded, ZONE)).toBe(true);
    expect(
      isElementInsidePrintableZone(
        { ...ELEMENT, widthMm: 100, heightMm: 60, rotation: 45 },
        ZONE
      )
    ).toBe(false);
  });
});
