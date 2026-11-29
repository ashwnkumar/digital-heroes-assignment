"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import Papa from "papaparse";
import {
  ArrowRight,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Eye,
  EyeOff,
  ImagePlus,
  Plus,
  RotateCw,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { calculatePrice } from "@/lib/pricing";
import { formatInr } from "@/lib/currency";
import {
  MAX_FINISHED_ARTWORK_BYTES,
  validateFinishedArtwork,
  type ArtworkFormat,
} from "@/lib/artwork";
import { fitPlaceholderText } from "@/lib/fitting";
import { createClient } from "@/lib/supabase/client";
import {
  applyCsvRowToElements,
  clampElementPositionToZone,
  createDesignerElements,
  getDesignerReadinessScore,
  isElementInsidePrintableZone,
  type DesignerImageElement,
  type DesignerTextElement,
} from "@/lib/designer";
import type { PrintTemplate, Product } from "@/types/database";

const DesignerStage = dynamic(
  () => import("./designer-stage").then((module) => module.DesignerStage),
  {
    ssr: false,
    loading: () => (
      <div className="h-[28rem] animate-pulse rounded-md border border-border bg-muted" />
    ),
  }
);

interface DesignerWorkspaceProps {
  product: Product;
  template: PrintTemplate;
  initialConfig: {
    widthMm: number;
    heightMm: number;
    quantity: number;
    materialId: string;
  };
}

const MAX_CSV_BYTES = 5 * 1024 * 1024;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const SUPPORTED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
const MM_PER_CSS_PIXEL = 25.4 / 96;

interface UploadedArtwork {
  path: string;
  fileName: string;
  format: ArtworkFormat;
  size: number;
}

export function DesignerWorkspace({
  product,
  template,
  initialConfig,
}: DesignerWorkspaceProps) {
  const [elements, setElements] = useState(() => createDesignerElements(template));
  const [imageElements, setImageElements] = useState<DesignerImageElement[]>([]);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(
    elements[0]?.id ?? null
  );
  const [preview, setPreview] = useState(false);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRows, setCsvRows] = useState<Record<string, string>[]>([]);
  const [csvMapping, setCsvMapping] = useState<Record<string, string>>({});
  const [csvDataPath, setCsvDataPath] = useState<string | null>(null);
  const [csvRowCount, setCsvRowCount] = useState(0);
  const [csvPreviewRowIndex, setCsvPreviewRowIndex] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [authRequired, setAuthRequired] = useState(false);
  const [imageFiles, setImageFiles] = useState<Record<string, File>>({});
  const [imageStoragePaths, setImageStoragePaths] = useState<Record<string, string>>({});
  const [uploadedArtwork, setUploadedArtwork] = useState<UploadedArtwork | null>(null);
  const [artworkPreviewUrl, setArtworkPreviewUrl] = useState<string | null>(null);
  const [artworkName, setArtworkName] = useState(`${product.name} design`);
  const [isUploadingArtwork, setIsUploadingArtwork] = useState(false);
  const [isSavingDesign, setIsSavingDesign] = useState(false);
  const [isStartingCheckout, setIsStartingCheckout] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const artworkInputRef = useRef<HTMLInputElement>(null);
  const artworkPreviewUrlRef = useRef<string | null>(null);

  const selectedElement = elements.find((element) => element.id === selectedElementId);
  const selectedImage = imageElements.find((element) => element.id === selectedElementId);
  const selectedCsvRow =
    csvPreviewRowIndex === null ? null : csvRows[csvPreviewRowIndex] ?? null;
  const previewElements = useMemo(
    () =>
      selectedCsvRow
        ? applyCsvRowToElements(elements, csvMapping, selectedCsvRow, measureTextWidthMm)
        : elements,
    [csvMapping, elements, selectedCsvRow]
  );
  const selectedCanvasElement = previewElements.find(
    (element) => element.id === selectedElementId
  );
  const previewMode = preview || selectedCsvRow !== null;
  const signInHref = `/login?redirectTo=${encodeURIComponent(
    `/design/${product.slug}?w=${initialConfig.widthMm}&h=${initialConfig.heightMm}&qty=${initialConfig.quantity}&mat=${encodeURIComponent(initialConfig.materialId)}`
  )}`;
  const selectedMaterial = product.materials.find(
    (material) => material.id === initialConfig.materialId
  );
  const price = calculatePrice({
    widthMm: initialConfig.widthMm,
    heightMm: initialConfig.heightMm,
    quantity: initialConfig.quantity,
    ratePerCm2: product.rate_per_cm2,
    minUnitPrice: product.min_unit_price,
    baseSetupFee: product.base_setup_fee,
    materialMultiplier: selectedMaterial?.multiplier ?? 1,
    gstRate: product.gst_rate,
    volumeTiers: product.volume_tiers,
  });
  const gstRatePercent = Math.round(product.gst_rate * 100);
  const updateElement = (
    elementId: string,
    changes: Partial<DesignerTextElement>
  ) => {
    const currentElement = elements.find((element) => element.id === elementId);
    if (!currentElement) return;
    const candidate = { ...currentElement, ...changes };
    if (!isElementInsidePrintableZone(candidate, template.printable_zone)) {
      setMessage("That position or rotation would extend outside the printable area.");
      return;
    }

    setMessage(null);
    setElements((currentElements) =>
      currentElements.map((element) => {
        if (element.id !== elementId) return element;
        const nextElement = { ...element, ...changes };
        const fit = fitPlaceholderText({
          placeholder: {
            width_mm: nextElement.widthMm,
            min_font_pt: nextElement.minFontPt,
            max_font_pt: nextElement.maxFontPt,
            default_font_pt: nextElement.fontSizePt,
            shrink_to_fit: nextElement.shrinkToFit,
            tracking_em: nextElement.trackingEm,
            font_family: nextElement.fontFamily,
          },
          text: nextElement.text,
          requestedFontPt: nextElement.fontSizePt,
          measureTextWidthMm,
        });

        return {
          ...nextElement,
          fontSizePt: fit.fontSizePt,
          fitsWidth: fit.fitsWidth,
        };
      })
    );
  };

  const addTextElement = () => {
    const zone = template.printable_zone;
    const widthMm = Math.min(80, zone.width_mm);
    const heightMm = Math.min(20, zone.height_mm);
    const id = `custom-${crypto.randomUUID()}`;
    const element: DesignerTextElement = {
      id,
      label: "Custom text",
      text: "YOUR TEXT",
      xMm: zone.x_mm + (zone.width_mm - widthMm) / 2,
      yMm: zone.y_mm + (zone.height_mm - heightMm) / 2,
      widthMm,
      heightMm,
      fontSizePt: 18,
      minFontPt: 8,
      maxFontPt: 36,
      shrinkToFit: true,
      trackingEm: 0,
      align: "center",
      color: "#14161a",
      fontFamily: "Space Grotesk",
      rotation: 0,
      fitsWidth: true,
    };

    setElements((current) => [...current, element]);
    setSelectedElementId(id);
    setPreview(false);
  };

  const handleImageUpload = async (file?: File) => {
    setMessage(null);
    if (!file) return;
    if (file.size > MAX_IMAGE_BYTES) {
      setMessage("Logo images must be 5 MB or smaller.");
      return;
    }
    if (!SUPPORTED_IMAGE_TYPES.includes(file.type)) {
      setMessage("Choose a PNG, JPEG, or WebP logo image.");
      return;
    }

    const imageData = await readLocalImage(file);
    if (!imageData) {
      setMessage("That image could not be read. Choose a valid PNG, JPEG, or WebP file.");
      return;
    }

    const zone = template.printable_zone;
    const maxWidthMm = Math.min(50, zone.width_mm);
    const maxHeightMm = Math.min(50, zone.height_mm);
    const fitScale = Math.min(
      maxWidthMm / imageData.width,
      maxHeightMm / imageData.height
    );
    const widthMm = imageData.width * fitScale;
    const heightMm = imageData.height * fitScale;
    const id = `image-${crypto.randomUUID()}`;
    const image: DesignerImageElement = {
      id,
      label: file.name,
      src: imageData.src,
      xMm: zone.x_mm + (zone.width_mm - widthMm) / 2,
      yMm: zone.y_mm + (zone.height_mm - heightMm) / 2,
      widthMm,
      heightMm,
      rotation: 0,
    };

    setImageElements((current) => [...current, image]);
    setImageFiles((current) => ({ ...current, [id]: file }));
    setSelectedElementId(id);
    setCsvPreviewRowIndex(null);
    setPreview(false);
  };

  const updateImageElement = (
    imageId: string,
    changes: Partial<DesignerImageElement>
  ) => {
    const image = imageElements.find((element) => element.id === imageId);
    if (!image) return;
    const candidate = { ...image, ...changes };
    if (!isElementInsidePrintableZone(candidate, template.printable_zone)) {
      setMessage("That image position or size would extend outside the printable area.");
      return;
    }

    setMessage(null);
    setImageElements((current) =>
      current.map((element) =>
        element.id === imageId ? { ...element, ...changes } : element
      )
    );
  };

  const removeSelectedImage = () => {
    if (!selectedImage) return;
    setImageElements((current) =>
      current.filter((element) => element.id !== selectedImage.id)
    );
    setImageFiles((current) => {
      const remaining = { ...current };
      delete remaining[selectedImage.id];
      return remaining;
    });
    setImageStoragePaths((current) => {
      const remaining = { ...current };
      delete remaining[selectedImage.id];
      return remaining;
    });
    setSelectedElementId(elements[0]?.id ?? null);
    setPreview(false);
  };

  useEffect(
    () => () => {
      if (artworkPreviewUrlRef.current) {
        URL.revokeObjectURL(artworkPreviewUrlRef.current);
      }
    },
    []
  );

  const replaceArtworkPreview = (file: File) => {
    if (artworkPreviewUrlRef.current) {
      URL.revokeObjectURL(artworkPreviewUrlRef.current);
    }
    const previewUrl = URL.createObjectURL(file);
    artworkPreviewUrlRef.current = previewUrl;
    setArtworkPreviewUrl(previewUrl);
  };

  const handleFinishedArtworkUpload = async (file?: File) => {
    setMessage(null);
    setAuthRequired(false);
    if (!file) return;

    const validation = validateFinishedArtwork(file);
    if (validation.format === null) {
      setMessage(validation.error);
      return;
    }

    setIsUploadingArtwork(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError && authError.name !== "AuthSessionMissingError") {
        setMessage(`Could not verify your account: ${authError.message}`);
        return;
      }
      if (!user || authError?.name === "AuthSessionMissingError") {
        setAuthRequired(true);
        setMessage("Sign in to upload artwork to your private account storage.");
        return;
      }

      const path = createPrivateArtworkPath(user.id, product.id, "artwork", file.name);
      const { error: uploadError } = await supabase.storage
        .from("artwork-uploads")
        .upload(path, file, {
          cacheControl: "3600",
          contentType: file.type,
          upsert: false,
        });

      if (uploadError) {
        setMessage(`Artwork upload failed: ${uploadError.message}`);
        return;
      }

      replaceArtworkPreview(file);
      setUploadedArtwork({
        path,
        fileName: file.name,
        format: validation.format,
        size: file.size,
      });
      setMessage("Artwork uploaded to private storage.");
    } catch (error) {
      console.error("Artwork upload failed", error);
      setMessage(
        error instanceof Error
          ? `Artwork upload failed: ${error.message}`
          : "Artwork upload failed. Check your connection and try again."
      );
    } finally {
      setIsUploadingArtwork(false);
    }
  };

  const saveDesign = async (continueToCheckout = false) => {
    setMessage(null);
    setAuthRequired(false);
    const name = artworkName.trim();
    if (!name) {
      setMessage("Enter a name for this design before saving.");
      return;
    }

    setIsSavingDesign(true);
    setIsStartingCheckout(continueToCheckout);
    const uploadedImagePaths: string[] = [];
    try {
      const supabase = createClient();
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError && authError.name !== "AuthSessionMissingError") {
        setMessage(`Could not verify your account: ${authError.message}`);
        return;
      }
      if (!user || authError?.name === "AuthSessionMissingError") {
        setAuthRequired(true);
        setMessage("Sign in to save this design to your account.");
        return;
      }

      const savedImages: {
        id: string;
        label: string;
        xMm: number;
        yMm: number;
        widthMm: number;
        heightMm: number;
        rotation: number;
        storagePath: string;
      }[] = [];
      const newImageStoragePaths: Record<string, string> = {};

      for (const image of imageElements) {
        let path = imageStoragePaths[image.id];
        if (!path) {
          const file = imageFiles[image.id];
          if (!file) {
            const cleanupError = await removeUploadedFiles(supabase, uploadedImagePaths);
            setMessage(
              cleanupError
                ? `The image "${image.label}" is no longer available. Temporary uploads could not be cleaned up: ${cleanupError.message}`
                : `The image "${image.label}" is no longer available. Remove and add it again before saving.`
            );
            return;
          }

          path = createPrivateArtworkPath(user.id, product.id, "design-images", file.name);
          const { error: uploadError } = await supabase.storage
            .from("artwork-uploads")
            .upload(path, file, {
              cacheControl: "3600",
              contentType: file.type,
              upsert: false,
            });

          if (uploadError) {
            const cleanupError = await removeUploadedFiles(supabase, uploadedImagePaths);
            setMessage(
              cleanupError
                ? `Could not save image "${image.label}": ${uploadError.message}. Temporary uploads could not be cleaned up: ${cleanupError.message}`
                : `Could not save image "${image.label}": ${uploadError.message}`
            );
            return;
          }

          uploadedImagePaths.push(path);
          newImageStoragePaths[image.id] = path;
        }

        savedImages.push({
          id: image.id,
          label: image.label,
          xMm: image.xMm,
          yMm: image.yMm,
          widthMm: image.widthMm,
          heightMm: image.heightMm,
          rotation: image.rotation,
          storagePath: path,
        });
      }

      const { data: savedDesign, error: saveError } = await supabase
        .from("saved_designs")
        .insert({
          user_id: user.id,
          product_id: product.id,
          template_id: template.id,
          name,
          configuration: {
            width_mm: initialConfig.widthMm,
            height_mm: initialConfig.heightMm,
            orientation:
              initialConfig.widthMm === initialConfig.heightMm
                ? "square"
                : initialConfig.widthMm > initialConfig.heightMm
                  ? "landscape"
                  : "portrait",
            quantity: initialConfig.quantity,
            material_id: initialConfig.materialId,
          },
          design_state: {
            textElements: elements,
            imageElements: savedImages,
            csvMapping,
          },
          csv_data_path: csvDataPath,
          csv_row_count: csvRowCount,
          uploaded_artwork_path: uploadedArtwork?.path ?? null,
          uploaded_artwork_type: uploadedArtwork?.format ?? null,
          preview_url: null,
          readiness_score: getDesignerReadinessScore(elements),
        })
        .select("id")
        .single();

      if (saveError || !savedDesign) {
        const cleanupError = await removeUploadedFiles(supabase, uploadedImagePaths);
        setMessage(
          cleanupError
            ? `Could not save the design: ${saveError?.message ?? "No saved design was returned"}. Temporary image uploads could not be cleaned up: ${cleanupError.message}`
            : `Could not save the design: ${saveError?.message ?? "No saved design was returned"}`
        );
        return;
      }

      setImageStoragePaths((current) => ({ ...current, ...newImageStoragePaths }));
      if (!continueToCheckout) {
        setMessage("Design saved to your account.");
        return;
      }

      let checkoutResponse: Response;
      try {
        checkoutResponse = await fetch("/api/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ savedDesignId: savedDesign.id }),
        });
      } catch (error) {
        console.error("Could not request Stripe checkout", error);
        setMessage("Design saved, but checkout could not be started. Check your connection and try again.");
        return;
      }

      let checkoutResult: unknown;
      try {
        checkoutResult = await checkoutResponse.json();
      } catch (error) {
        console.error("Stripe checkout returned an invalid response", error);
        setMessage("Design saved, but checkout returned an invalid response. Try again.");
        return;
      }

      if (!checkoutResponse.ok || !isCheckoutRedirect(checkoutResult)) {
        setMessage(
          `Design saved, but checkout could not be started: ${
            getCheckoutError(checkoutResult) ?? "Please try again."
          }`
        );
        return;
      }

      window.location.assign(checkoutResult.url);
    } catch (error) {
      console.error("Design save failed", error);
      setMessage(
        error instanceof Error
          ? `Could not save the design: ${error.message}`
          : "Could not save the design. Check your connection and try again."
      );
    } finally {
      setIsSavingDesign(false);
      setIsStartingCheckout(false);
    }
  };

  const nudgeSelected = (xOffset: number, yOffset: number) => {
    if (!selectedElement) return;
    const proposedPosition = {
      ...selectedElement,
      xMm: selectedElement.xMm + xOffset,
      yMm: selectedElement.yMm + yOffset,
    };
    updateElement(
      selectedElement.id,
      clampElementPositionToZone(proposedPosition, template.printable_zone)
    );
  };

  const handleCsvUpload = async (file?: File) => {
    setMessage(null);
    if (!file) return;
    if (file.size > MAX_CSV_BYTES) {
      setMessage("CSV files must be 5 MB or smaller.");
      return;
    }

    const csvText = await file.text();
    const result = Papa.parse<Record<string, string>>(csvText, {
      header: true,
      delimiter: ",",
      skipEmptyLines: "greedy",
    });
    if (result.errors.length > 0) {
      setMessage(`Could not read CSV: ${result.errors[0].message}`);
      return;
    }
    if (!result.meta.fields?.length || result.data.length === 0) {
      setMessage("The CSV needs a header row and at least one data row.");
      return;
    }
    if (result.data.length > 500) {
      setMessage("CSV production merge is limited to 500 rows per order.");
      return;
    }

    const supabase = createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      setAuthRequired(true);
      setMessage("Sign in before uploading CSV data for production.");
      return;
    }

    const csvPath = `${user.id}/csv/${crypto.randomUUID()}.csv`;
    const { error: csvUploadError } = await supabase.storage
      .from("artwork-uploads")
      .upload(csvPath, file, { contentType: "text/csv", upsert: false });
    if (csvUploadError) {
      setMessage(`Could not securely upload the CSV for production: ${csvUploadError.message}`);
      return;
    }

    setCsvHeaders(result.meta.fields);
    setCsvRows(result.data.slice(0, 5));
    setCsvDataPath(csvPath);
    setCsvRowCount(result.data.length);
    setCsvMapping({});
    setCsvPreviewRowIndex(null);
    setMessage(`Loaded ${result.data.length} CSV rows. Showing the first five.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <p className="font-mono text-xs text-muted-foreground">
            TEMPLATE · {template.name}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {template.description ?? "Edit each text field within the marked printable area."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="font-mono text-xs">
            {getDesignerReadinessScore(previewElements)}% ready
          </Badge>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              if (selectedCsvRow !== null) {
                setCsvPreviewRowIndex(null);
                setPreview(false);
              } else {
                setPreview((current) => !current);
              }
            }}
            aria-pressed={previewMode}
          >
            {previewMode ? <EyeOff className="mr-1.5 size-3.5" /> : <Eye className="mr-1.5 size-3.5" />}
            {previewMode ? "Edit design" : "Proof preview"}
          </Button>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(18rem,0.8fr)]">
        <section aria-label="Design canvas" className="min-w-0 space-y-3">
          <DesignerStage
            product={product}
            template={template}
            elements={previewElements}
            imageElements={imageElements}
            selectedElementId={selectedElementId}
            preview={previewMode}
            onSelect={setSelectedElementId}
            onElementChange={updateElement}
            onImageChange={updateImageElement}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-mono text-[11px] text-muted-foreground">
              Drag, resize, or rotate artwork. All elements stay inside the printable zone.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={previewMode}
              onClick={addTextElement}
            >
              <Plus className="mr-1.5 size-3.5" />
              Add text
            </Button>
          </div>
        </section>

        <aside className="space-y-5">
          <section className="space-y-2 rounded-lg border border-border bg-card p-4">
            <h2 className="font-heading text-sm font-semibold">Text elements</h2>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
              {elements.map((element) => (
                <Button
                  key={element.id}
                  type="button"
                  variant={selectedElementId === element.id ? "secondary" : "outline"}
                  className="min-h-11 justify-start"
                  aria-pressed={selectedElementId === element.id}
                  onClick={() => {
                    setSelectedElementId(element.id);
                    setPreview(false);
                  }}
                >
                  <span className="truncate">{element.label}</span>
                  {!element.fitsWidth && (
                    <span className="ml-auto font-mono text-[10px] text-destructive">
                      overflow
                    </span>
                  )}
                </Button>
              ))}
            </div>
          </section>

          <section className="space-y-3 rounded-lg border border-border bg-card p-4">
            <div>
              <h2 className="font-heading text-sm font-semibold">Logo / image</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                PNG, JPEG, or WebP · up to 5 MB · local canvas preview only.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              className="min-h-11 w-full"
              disabled={previewMode}
              onClick={() => imageInputRef.current?.click()}
            >
              <ImagePlus className="mr-1.5 size-4" />
              Add logo / image
            </Button>
            <input
              ref={imageInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              disabled={previewMode}
              onChange={(event) => {
                const input = event.currentTarget;
                void handleImageUpload(input.files?.[0]).finally(() => {
                  input.value = "";
                });
              }}
            />
            {imageElements.length > 0 && (
              <div className="space-y-2">
                {imageElements.map((image) => (
                  <Button
                    key={image.id}
                    type="button"
                    variant={selectedImage?.id === image.id ? "secondary" : "outline"}
                    className="min-h-11 w-full justify-start"
                    aria-pressed={selectedImage?.id === image.id}
                    onClick={() => {
                      setSelectedElementId(image.id);
                      setPreview(false);
                    }}
                  >
                    <span className="truncate">{image.label}</span>
                  </Button>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3 rounded-lg border border-border bg-card p-4">
            <div>
              <h2 className="font-heading text-sm font-semibold">Finished artwork</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                PDF, SVG, AI, or PNG · up to {MAX_FINISHED_ARTWORK_BYTES / (1024 * 1024)} MB · uploaded privately to your account.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              className="min-h-11 w-full"
              disabled={isUploadingArtwork}
              onClick={() => artworkInputRef.current?.click()}
            >
              <Upload className="mr-1.5 size-4" />
              {isUploadingArtwork ? "Uploading artwork…" : "Upload finished artwork"}
            </Button>
            <input
              ref={artworkInputRef}
              type="file"
              accept=".pdf,.svg,.ai,.png,application/pdf,image/svg+xml,image/png,application/postscript,application/illustrator,application/vnd.adobe.illustrator"
              className="sr-only"
              disabled={isUploadingArtwork}
              onChange={(event) => {
                const input = event.currentTarget;
                void handleFinishedArtworkUpload(input.files?.[0]).finally(() => {
                  input.value = "";
                });
              }}
            />
            {uploadedArtwork && (
              <div className="space-y-2 rounded-md border border-border p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{uploadedArtwork.fileName}</p>
                    <p className="font-mono text-[10px] text-muted-foreground">
                      {(uploadedArtwork.size / (1024 * 1024)).toFixed(2)} MB · private upload
                    </p>
                  </div>
                  <Badge variant="outline" className="font-mono text-[10px]">
                    {uploadedArtwork.format.toUpperCase()}
                  </Badge>
                </div>
                {artworkPreviewUrl && uploadedArtwork.format !== "ai" ? (
                  uploadedArtwork.format === "pdf" ? (
                    <iframe
                      title={`Preview of ${uploadedArtwork.fileName}`}
                      src={artworkPreviewUrl}
                      className="h-64 w-full rounded-md border border-border bg-white"
                    />
                  ) : (
                    <div className="flex h-48 items-center justify-center overflow-hidden rounded-md border border-border bg-white p-2">
                      {/* Image context prevents SVG preview scripts from executing. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={artworkPreviewUrl}
                        alt={`Preview of ${uploadedArtwork.fileName}`}
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                  )
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Illustrator files are stored as supplied; a browser preview is not available.
                  </p>
                )}
              </div>
            )}
          </section>

          <section className="space-y-4 rounded-lg border border-border bg-card p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-heading text-sm font-semibold">
                {selectedImage ? "Selected image" : "Selected text"}
              </h2>
              <span className="font-mono text-[10px] text-muted-foreground">
                {selectedImage?.label ?? selectedElement?.label ?? "Nothing selected"}
              </span>
              {selectedImage && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Remove selected image"
                  disabled={previewMode}
                  onClick={removeSelectedImage}
                >
                  <Trash2 />
                </Button>
              )}
            </div>

            {selectedImage ? (
              <p className="text-sm text-muted-foreground">
                Drag or use the canvas handles to position and size this image within the printable area.
              </p>
            ) : selectedElement && selectedCanvasElement ? (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="designer-text">Text content</Label>
                  <Input
                    id="designer-text"
                    value={selectedCanvasElement.text}
                    disabled={previewMode}
                    onChange={(event) =>
                      updateElement(selectedElement.id, { text: event.target.value })
                    }
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="designer-font">Typeface</Label>
                    <select
                      id="designer-font"
                      value={selectedCanvasElement.fontFamily}
                      disabled={previewMode}
                      onChange={(event) =>
                        updateElement(selectedElement.id, { fontFamily: event.target.value })
                      }
                      className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option>Space Grotesk</option>
                      <option>IBM Plex Mono</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="designer-font-size">Size (pt)</Label>
                    <Input
                      id="designer-font-size"
                      type="number"
                      min={selectedCanvasElement.minFontPt}
                      max={selectedCanvasElement.maxFontPt}
                      value={selectedCanvasElement.fontSizePt}
                      disabled={previewMode}
                      onChange={(event) => {
                        const value = Number(event.target.value);
                        if (Number.isFinite(value) && value > 0) {
                          updateElement(selectedElement.id, { fontSizePt: value });
                        }
                      }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-[1fr_auto] items-end gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="designer-rotation">Rotation (degrees)</Label>
                    <Input
                      id="designer-rotation"
                      type="number"
                      min={-180}
                      max={180}
                      value={selectedCanvasElement.rotation}
                      disabled={previewMode}
                      onChange={(event) => {
                        const value = Number(event.target.value);
                        if (Number.isFinite(value)) {
                          updateElement(selectedElement.id, {
                            rotation: Math.max(-180, Math.min(180, value)),
                          });
                        }
                      }}
                    />
                  </div>
                  <div className="flex gap-1">
                    <Button type="button" variant="outline" size="icon-sm" aria-label="Move left" disabled={previewMode} onClick={() => nudgeSelected(-1, 0)}>
                      <ArrowLeft />
                    </Button>
                    <Button type="button" variant="outline" size="icon-sm" aria-label="Move up" disabled={previewMode} onClick={() => nudgeSelected(0, -1)}>
                      <ArrowUp />
                    </Button>
                    <Button type="button" variant="outline" size="icon-sm" aria-label="Move down" disabled={previewMode} onClick={() => nudgeSelected(0, 1)}>
                      <ArrowDown />
                    </Button>
                    <Button type="button" variant="outline" size="icon-sm" aria-label="Rotate right" disabled={previewMode} onClick={() => updateElement(selectedElement.id, { rotation: (selectedElement.rotation + 5) % 360 })}>
                      <RotateCw />
                    </Button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="designer-color">Text color</Label>
                  <Input
                    id="designer-color"
                    type="color"
                    value={selectedCanvasElement.color}
                    disabled={previewMode}
                    onChange={(event) =>
                      updateElement(selectedElement.id, { color: event.target.value })
                    }
                    className="h-10 w-16 p-1"
                  />
                </div>

                {!selectedCanvasElement.fitsWidth && (
                  <p role="status" className="text-xs text-destructive">
                    This text exceeds its box at the minimum font size. Shorten it or widen the box.
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Select a text element on the canvas to edit it.
              </p>
            )}
          </section>

          {product.supports_csv_merge && (
            <section className="space-y-4 rounded-lg border border-border bg-card p-4">
              <div>
                <h2 className="font-heading text-sm font-semibold">Variable-data CSV</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Map columns to template fields. A preview is shown locally; row data is not uploaded.
                </p>
              </div>
              <Label
                htmlFor="designer-csv"
                className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-border px-3 py-2 text-sm hover:border-[var(--brand)]"
              >
                <Upload className="size-4" />
                Choose CSV (up to 5 MB)
              </Label>
              <input
                id="designer-csv"
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                onChange={(event) => void handleCsvUpload(event.target.files?.[0])}
              />

              {csvHeaders.length > 0 && (
                <div className="space-y-3">
                  {template.placeholders.map((placeholder) => (
                    <div key={placeholder.key} className="grid grid-cols-2 items-center gap-2">
                      <Label htmlFor={`csv-map-${placeholder.key}`} className="truncate text-xs">
                        {placeholder.label}
                      </Label>
                      <select
                        id={`csv-map-${placeholder.key}`}
                        value={csvMapping[placeholder.key] ?? ""}
                        onChange={(event) =>
                          setCsvMapping((current) => ({
                            ...current,
                            [placeholder.key]: event.target.value,
                          }))
                        }
                        className="h-9 min-w-0 rounded-md border border-input bg-background px-2 text-xs"
                      >
                        <option value="">Use design text</option>
                        {csvHeaders.map((header) => (
                          <option key={header} value={header}>
                            {header}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}

                  <div className="space-y-1.5">
                    <Label htmlFor="csv-preview-row">Preview mapped row on canvas</Label>
                    <select
                      id="csv-preview-row"
                      value={csvPreviewRowIndex ?? ""}
                      onChange={(event) => {
                        const nextIndex =
                          event.target.value === "" ? null : Number(event.target.value);
                        setCsvPreviewRowIndex(nextIndex);
                      }}
                      className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
                    >
                      <option value="">Original design</option>
                      {csvRows.map((row, index) => (
                        <option key={index} value={index}>
                          Row {index + 1}
                        </option>
                      ))}
                    </select>
                  </div>

                  {csvRows.length > 0 && (
                    <div className="overflow-x-auto border-t border-border pt-3">
                      <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        First {csvRows.length} rows
                      </p>
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr>
                            {csvHeaders.map((header) => (
                              <th key={header} className="max-w-28 truncate pr-3 pb-1 font-medium">
                                {header}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {csvRows.map((row, index) => (
                            <tr key={index} className="border-t border-border/70">
                              {csvHeaders.map((header) => (
                                <td key={header} className="max-w-28 truncate py-1 pr-3 text-muted-foreground">
                                  {row[header] ?? ""}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {message && (
            <p role="status" className="text-xs text-muted-foreground">
              {message}{" "}
              {authRequired && (
                <Link
                  href={signInHref}
                  className="font-medium text-foreground underline underline-offset-4 hover:text-[var(--brand)]"
                >
                  Sign in
                </Link>
              )}
            </p>
          )}

          <section className="space-y-3 rounded-lg border border-border bg-card p-4">
            <div>
              <h2 className="font-heading text-sm font-semibold">Save design</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Save your text, canvas images, uploaded artwork, and job configuration to your account.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="designer-name">Design name</Label>
              <Input
                id="designer-name"
                value={artworkName}
                maxLength={120}
                onChange={(event) => setArtworkName(event.target.value)}
              />
            </div>
            <Button
              type="button"
              className="min-h-11 w-full bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"
              disabled={isSavingDesign || isUploadingArtwork}
              onClick={() => void saveDesign()}
            >
              <Save className="mr-1.5 size-4" />
              {isSavingDesign ? "Saving design…" : "Save design"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11 w-full"
              disabled={isSavingDesign || isUploadingArtwork}
              onClick={() => void saveDesign(true)}
            >
              <ArrowRight className="mr-1.5 size-4" />
              {isStartingCheckout
                ? "Saving and opening checkout…"
                : "Save & continue to checkout"}
            </Button>
          </section>

          <section className="space-y-3 rounded-lg border border-border bg-card p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-heading text-sm font-semibold">Job specification</p>
                <p className="mt-1 font-mono text-xs text-muted-foreground">
                  {initialConfig.widthMm} × {initialConfig.heightMm} mm · Qty {initialConfig.quantity}
                </p>
              </div>
              <Badge variant="outline" className="font-mono text-[10px]">
                {product.dpi} DPI
              </Badge>
            </div>
            <Separator />
            <div className="flex justify-between font-mono text-xs text-muted-foreground">
              <span>Estimated total incl. GST ({gstRatePercent}% demo)</span>
              <span className="font-semibold text-foreground">
                {formatInr(price.lineIncGst)}
              </span>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

function isCheckoutRedirect(value: unknown): value is { url: string } {
  return (
    !!value &&
    typeof value === "object" &&
    "url" in value &&
    typeof value.url === "string"
  );
}

function getCheckoutError(value: unknown): string | null {
  if (
    value &&
    typeof value === "object" &&
    "error" in value &&
    typeof value.error === "string"
  ) {
    return value.error;
  }
  return null;
}

function measureTextWidthMm(text: string, fontFamily: string, fontSizePt: number): number {
  const context = document.createElement("canvas").getContext("2d");
  if (!context) {
    throw new Error("Canvas text measurement is unavailable in this browser.");
  }

  const fontSizePx = (fontSizePt * 96) / 72;
  context.font = `${fontSizePx}px "${fontFamily.replace(/"/g, "")}"`;
  return context.measureText(text).width * MM_PER_CSS_PIXEL;
}

function readLocalImage(
  file: File
): Promise<{ src: string; width: number; height: number } | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve(null);
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        resolve(null);
        return;
      }

      const src = reader.result;
      const image = new Image();
      image.onerror = () => resolve(null);
      image.onload = () => {
        if (image.naturalWidth === 0 || image.naturalHeight === 0) {
          resolve(null);
          return;
        }
        resolve({ src, width: image.naturalWidth, height: image.naturalHeight });
      };
      image.src = src;
    };
    reader.readAsDataURL(file);
  });
}

function createPrivateArtworkPath(
  userId: string,
  productId: string,
  folder: string,
  fileName: string
): string {
  const safeFileName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_") || "artwork";
  return `${userId}/${productId}/${folder}/${crypto.randomUUID()}-${safeFileName}`;
}

async function removeUploadedFiles(
  supabase: ReturnType<typeof createClient>,
  paths: string[]
) {
  if (paths.length === 0) return null;
  const { error } = await supabase.storage.from("artwork-uploads").remove(paths);
  return error;
}

