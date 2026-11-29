export const MAX_FINISHED_ARTWORK_BYTES = 25 * 1024 * 1024;

export type ArtworkFormat = "pdf" | "svg" | "ai" | "png";

const MIME_TYPES_BY_FORMAT: Record<ArtworkFormat, readonly string[]> = {
  pdf: ["application/pdf"],
  svg: ["image/svg+xml"],
  ai: [
    "application/illustrator",
    "application/postscript",
    "application/pdf",
    "application/vnd.adobe.illustrator",
  ],
  png: ["image/png"],
};

const FORMAT_BY_EXTENSION: Record<string, ArtworkFormat> = {
  ai: "ai",
  pdf: "pdf",
  png: "png",
  svg: "svg",
};

export function validateFinishedArtwork(file: {
  name: string;
  size: number;
  type: string;
}): { format: ArtworkFormat; error: null } | { format: null; error: string } {
  if (file.size === 0) {
    return { format: null, error: "The selected artwork file is empty." };
  }
  if (file.size > MAX_FINISHED_ARTWORK_BYTES) {
    return { format: null, error: "Finished artwork files must be 25 MB or smaller." };
  }

  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  const format = FORMAT_BY_EXTENSION[extension];
  if (!format) {
    return { format: null, error: "Choose a PDF, SVG, AI, or PNG artwork file." };
  }
  if (!MIME_TYPES_BY_FORMAT[format].includes(file.type.toLowerCase())) {
    return {
      format: null,
      error: `The ${extension.toUpperCase()} file type does not match its content type.`,
    };
  }

  return { format, error: null };
}
