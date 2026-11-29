import { describe, expect, it } from "vitest";
import {
  MAX_FINISHED_ARTWORK_BYTES,
  validateFinishedArtwork,
} from "@/lib/artwork";

describe("finished artwork validation", () => {
  it.each([
    ["race-proof.pdf", "application/pdf", "pdf"],
    ["logo.svg", "image/svg+xml", "svg"],
    ["editable.ai", "application/postscript", "ai"],
    ["preview.png", "image/png", "png"],
  ] as const)("accepts supported %s uploads", (name, type, format) => {
    expect(validateFinishedArtwork({ name, type, size: 1024 })).toEqual({
      format,
      error: null,
    });
  });

  it("rejects unsupported, mismatched, empty, and oversized files", () => {
    expect(
      validateFinishedArtwork({
        name: "artwork.jpg",
        type: "image/jpeg",
        size: 1024,
      }).error
    ).toContain("Choose a PDF");
    expect(
      validateFinishedArtwork({
        name: "artwork.pdf",
        type: "image/png",
        size: 1024,
      }).error
    ).toContain("does not match");
    expect(
      validateFinishedArtwork({
        name: "empty.png",
        type: "image/png",
        size: 0,
      }).error
    ).toContain("empty");
    expect(
      validateFinishedArtwork({
        name: "large.pdf",
        type: "application/pdf",
        size: MAX_FINISHED_ARTWORK_BYTES + 1,
      }).error
    ).toContain("25 MB");
  });
});
