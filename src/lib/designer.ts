import type { PrintTemplate, TemplatePlaceholder } from "@/types/database";

export interface DesignerTextElement {
  id: string;
  label: string;
  text: string;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  fontSizePt: number;
  minFontPt: number;
  maxFontPt: number;
  shrinkToFit: boolean;
  trackingEm: number;
  align: TemplatePlaceholder["align"];
  color: string;
  fontFamily: string;
  rotation: number;
  fitsWidth: boolean;
}

export interface PrintableZone {
  x_mm: number;
  y_mm: number;
  width_mm: number;
  height_mm: number;
}

export function createDesignerElements(template: PrintTemplate): DesignerTextElement[] {
  return template.placeholders.map((placeholder) => ({
    id: placeholder.key,
    label: placeholder.label,
    text: placeholder.sample_text,
    xMm: placeholder.x_mm,
    yMm: placeholder.y_mm,
    widthMm: placeholder.width_mm,
    heightMm: placeholder.height_mm,
    fontSizePt: placeholder.default_font_pt,
    minFontPt: placeholder.min_font_pt,
    maxFontPt: placeholder.max_font_pt,
    shrinkToFit: placeholder.shrink_to_fit,
    trackingEm: placeholder.tracking_em,
    align: placeholder.align,
    color: placeholder.color,
    fontFamily: placeholder.font_family,
    rotation: 0,
    fitsWidth: true,
  }));
}

export function isElementInsidePrintableZone(
  element: Pick<DesignerTextElement, "xMm" | "yMm" | "widthMm" | "heightMm" | "rotation">,
  zone: PrintableZone
): boolean {
  const bounds = rotatedBounds(element.widthMm, element.heightMm, element.rotation);
  const epsilon = 0.001;

  return (
    bounds.width <= zone.width_mm + epsilon &&
    bounds.height <= zone.height_mm + epsilon &&
    element.xMm + bounds.minX >= zone.x_mm - epsilon &&
    element.yMm + bounds.minY >= zone.y_mm - epsilon &&
    element.xMm + bounds.maxX <= zone.x_mm + zone.width_mm + epsilon &&
    element.yMm + bounds.maxY <= zone.y_mm + zone.height_mm + epsilon
  );
}

export function clampElementPositionToZone(
  element: Pick<DesignerTextElement, "xMm" | "yMm" | "widthMm" | "heightMm" | "rotation">,
  zone: PrintableZone
): Pick<DesignerTextElement, "xMm" | "yMm"> {
  const bounds = rotatedBounds(element.widthMm, element.heightMm, element.rotation);
  const minimumX = zone.x_mm - bounds.minX;
  const maximumX = zone.x_mm + zone.width_mm - bounds.maxX;
  const minimumY = zone.y_mm - bounds.minY;
  const maximumY = zone.y_mm + zone.height_mm - bounds.maxY;

  return {
    xMm: clamp(element.xMm, minimumX, maximumX),
    yMm: clamp(element.yMm, minimumY, maximumY),
  };
}

export function getDesignerReadinessScore(elements: DesignerTextElement[]): number {
  if (elements.length === 0) return 0;

  const penalties = elements.reduce((score, element) => {
    if (!element.text.trim()) return score + 10;
    if (!element.fitsWidth) return score + 15;
    return score;
  }, 0);

  return Math.max(0, 100 - penalties);
}

function rotatedBounds(width: number, height: number, rotation: number) {
  const radians = (rotation * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const corners = [
    { x: 0, y: 0 },
    { x: width * cos, y: width * sin },
    { x: -height * sin, y: height * cos },
    { x: width * cos - height * sin, y: width * sin + height * cos },
  ];
  const xs = corners.map((corner) => corner.x);
  const ys = corners.map((corner) => corner.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  return {
    minX,
    maxX,
    minY,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

function clamp(value: number, minimum: number, maximum: number) {
  if (minimum > maximum) return (minimum + maximum) / 2;
  return Math.max(minimum, Math.min(maximum, value));
}
