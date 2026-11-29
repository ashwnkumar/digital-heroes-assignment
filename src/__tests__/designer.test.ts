import { describe, expect, it } from "vitest";
import {
  applyCsvRowToElements,
  clampDragPositionToZone,
  clampElementPositionToZone,
  isElementInsidePrintableZone,
  type DesignerImageElement,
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

const TEXT_ELEMENT: DesignerTextElement = {
  id: "runner_name",
  label: "Participant name",
  text: "DEFAULT NAME",
  xMm: 20,
  yMm: 30,
  widthMm: 30,
  heightMm: 12,
  fontSizePt: 18,
  minFontPt: 8,
  maxFontPt: 24,
  shrinkToFit: true,
  trackingEm: 0.02,
  align: "center",
  color: "#14161a",
  fontFamily: "Test Sans",
  rotation: 0,
  fitsWidth: true,
};

const IMAGE_ELEMENT: DesignerImageElement = {
  id: "image-logo",
  label: "logo.png",
  src: "data:image/png;base64,",
  xMm: 100,
  yMm: 80,
  widthMm: 50,
  heightMm: 25,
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

  it("clamps uploaded image positions within the printable zone", () => {
    const position = clampElementPositionToZone(IMAGE_ELEMENT, ZONE);

    expect(position).toEqual({ xMm: 60, yMm: 75 });
    expect(
      isElementInsidePrintableZone({ ...IMAGE_ELEMENT, ...position }, ZONE)
    ).toBe(true);
  });

  it("uses the proposed pointer position when bounding a canvas drag", () => {
    expect(
      clampDragPositionToZone({ x: 40, y: 55 }, IMAGE_ELEMENT, 2, ZONE)
    ).toEqual({ x: 40, y: 55 });
    expect(
      clampDragPositionToZone({ x: 300, y: 300 }, IMAGE_ELEMENT, 2, ZONE)
    ).toEqual({ x: 120, y: 150 });
  });
});

describe("CSV row-to-canvas preview", () => {
  it("uses mapped values for preview without mutating the saved editor text", () => {
    const preview = applyCsvRowToElements(
      [TEXT_ELEMENT],
      { runner_name: "name" },
      { name: "Maya Vandenberg" },
      (text, _fontFamily, sizePt) => Array.from(text).length * sizePt * 0.04
    );

    expect(preview[0].text).toBe("Maya Vandenberg");
    expect(preview[0].fontSizePt).toBeLessThanOrEqual(TEXT_ELEMENT.fontSizePt);
    expect(preview[0].fitsWidth).toBe(true);
    expect(TEXT_ELEMENT.text).toBe("DEFAULT NAME");
  });

  it("leaves unbound fields and missing mapped values unchanged", () => {
    const preview = applyCsvRowToElements(
      [TEXT_ELEMENT],
      { runner_name: "name" },
      {},
      () => 1
    );

    expect(preview[0]).toEqual(TEXT_ELEMENT);
  });
});
