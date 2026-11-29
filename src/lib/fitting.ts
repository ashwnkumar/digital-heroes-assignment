import type { TemplatePlaceholder } from "@/types/database";

const MM_PER_POINT = 25.4 / 72;

export type TextWidthMeasurer = (
  text: string,
  fontFamily: string,
  fontSizePt: number
) => number;

export interface FitPlaceholderTextInput {
  placeholder: Pick<
    TemplatePlaceholder,
    | "width_mm"
    | "min_font_pt"
    | "max_font_pt"
    | "default_font_pt"
    | "shrink_to_fit"
    | "tracking_em"
    | "font_family"
  >;
  text: string;
  measureTextWidthMm: TextWidthMeasurer;
  requestedFontPt?: number;
}

export interface FitPlaceholderTextResult {
  fontSizePt: number;
  trackingEm: number;
  textWidthMm: number;
  fitsWidth: boolean;
}

/**
 * Fits one line of text into a template placeholder.
 * The measurer must return the glyph advance in millimetres at the given point size.
 */
export function fitPlaceholderText({
  placeholder,
  text,
  measureTextWidthMm,
  requestedFontPt = placeholder.default_font_pt,
}: FitPlaceholderTextInput): FitPlaceholderTextResult {
  const {
    width_mm: widthMm,
    min_font_pt: minFontPt,
    max_font_pt: maxFontPt,
    shrink_to_fit: shrinkToFit,
    tracking_em: trackingEm,
    font_family: fontFamily,
  } = placeholder;

  if (!Number.isFinite(widthMm) || widthMm <= 0) {
    throw new RangeError("Placeholder width must be a positive finite number.");
  }
  if (
    !Number.isFinite(minFontPt) ||
    !Number.isFinite(maxFontPt) ||
    minFontPt <= 0 ||
    maxFontPt < minFontPt
  ) {
    throw new RangeError("Placeholder font bounds must be finite and valid.");
  }
  if (!Number.isFinite(trackingEm)) {
    throw new RangeError("Placeholder tracking must be finite.");
  }
  if (!fontFamily.trim()) {
    throw new TypeError("Placeholder font family is required.");
  }
  if (!Number.isFinite(requestedFontPt) || requestedFontPt <= 0) {
    throw new RangeError("Requested font size must be a positive finite number.");
  }

  const initialFontPt = clamp(requestedFontPt, minFontPt, maxFontPt);
  const initialWidthMm = measureWidth(text, fontFamily, initialFontPt, measureTextWidthMm, trackingEm);

  if (initialWidthMm <= widthMm || !shrinkToFit) {
    return {
      fontSizePt: initialFontPt,
      trackingEm,
      textWidthMm: initialWidthMm,
      fitsWidth: initialWidthMm <= widthMm,
    };
  }

  const minimumWidthMm = measureWidth(text, fontFamily, minFontPt, measureTextWidthMm, trackingEm);
  if (minimumWidthMm > widthMm) {
    return {
      fontSizePt: minFontPt,
      trackingEm,
      textWidthMm: minimumWidthMm,
      fitsWidth: false,
    };
  }

  let low = minFontPt;
  let high = initialFontPt;

  for (let iteration = 0; iteration < 24; iteration += 1) {
    const midpoint = (low + high) / 2;
    const midpointWidthMm = measureWidth(text, fontFamily, midpoint, measureTextWidthMm, trackingEm);

    if (midpointWidthMm <= widthMm) {
      low = midpoint;
    } else {
      high = midpoint;
    }
  }

  const fittedFontPt = Math.max(minFontPt, Math.floor(low * 100) / 100);
  const fittedWidthMm = measureWidth(text, fontFamily, fittedFontPt, measureTextWidthMm, trackingEm);

  return {
    fontSizePt: fittedFontPt,
    trackingEm,
    textWidthMm: fittedWidthMm,
    fitsWidth: fittedWidthMm <= widthMm,
  };
}

function measureWidth(
  text: string,
  fontFamily: string,
  fontSizePt: number,
  measureTextWidthMm: TextWidthMeasurer,
  trackingEm: number
): number {
  const glyphWidthMm = measureTextWidthMm(text, fontFamily, fontSizePt);
  if (!Number.isFinite(glyphWidthMm) || glyphWidthMm < 0) {
    throw new RangeError("Text measurer must return a finite non-negative width.");
  }

  const characterCount = Array.from(text).length;
  const trackingWidthMm =
    Math.max(0, characterCount - 1) * trackingEm * fontSizePt * MM_PER_POINT;
  return Math.max(0, glyphWidthMm + trackingWidthMm);
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}
