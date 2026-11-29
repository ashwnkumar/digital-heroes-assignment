"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import Papa from "papaparse";
import { ArrowDown, ArrowLeft, ArrowUp, Eye, EyeOff, Plus, RotateCw, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { calculatePrice } from "@/lib/pricing";
import { fitPlaceholderText } from "@/lib/fitting";
import {
  clampElementPositionToZone,
  createDesignerElements,
  getDesignerReadinessScore,
  isElementInsidePrintableZone,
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
const MM_PER_CSS_PIXEL = 25.4 / 96;

export function DesignerWorkspace({
  product,
  template,
  initialConfig,
}: DesignerWorkspaceProps) {
  const [elements, setElements] = useState(() => createDesignerElements(template));
  const [selectedElementId, setSelectedElementId] = useState<string | null>(
    elements[0]?.id ?? null
  );
  const [preview, setPreview] = useState(false);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRows, setCsvRows] = useState<Record<string, string>[]>([]);
  const [csvMapping, setCsvMapping] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);

  const selectedElement = elements.find((element) => element.id === selectedElementId);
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
    vatRate: product.vat_rate,
    volumeTiers: product.volume_tiers,
  });
  const readinessScore = getDesignerReadinessScore(elements);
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

    setCsvHeaders(result.meta.fields);
    setCsvRows(result.data.slice(0, 5));
    setCsvMapping({});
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
            {readinessScore}% ready
          </Badge>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setPreview((current) => !current)}
            aria-pressed={preview}
          >
            {preview ? <EyeOff className="mr-1.5 size-3.5" /> : <Eye className="mr-1.5 size-3.5" />}
            {preview ? "Edit guides" : "Proof preview"}
          </Button>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(18rem,0.8fr)]">
        <section aria-label="Design canvas" className="min-w-0 space-y-3">
          <DesignerStage
            product={product}
            template={template}
            elements={elements}
            selectedElementId={selectedElementId}
            preview={preview}
            onSelect={setSelectedElementId}
            onElementChange={updateElement}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-mono text-[11px] text-muted-foreground">
              Drag, resize, or rotate text. All elements stay inside the printable zone.
            </p>
            <Button type="button" variant="outline" size="sm" onClick={addTextElement}>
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

          <section className="space-y-4 rounded-lg border border-border bg-card p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-heading text-sm font-semibold">Selected text</h2>
              <span className="font-mono text-[10px] text-muted-foreground">
                {selectedElement ? selectedElement.label : "Nothing selected"}
              </span>
            </div>

            {selectedElement ? (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="designer-text">Text content</Label>
                  <Input
                    id="designer-text"
                    value={selectedElement.text}
                    disabled={preview}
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
                      value={selectedElement.fontFamily}
                      disabled={preview}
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
                      min={selectedElement.minFontPt}
                      max={selectedElement.maxFontPt}
                      value={selectedElement.fontSizePt}
                      disabled={preview}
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
                      value={selectedElement.rotation}
                      disabled={preview}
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
                    <Button type="button" variant="outline" size="icon-sm" aria-label="Move left" disabled={preview} onClick={() => nudgeSelected(-1, 0)}>
                      <ArrowLeft />
                    </Button>
                    <Button type="button" variant="outline" size="icon-sm" aria-label="Move up" disabled={preview} onClick={() => nudgeSelected(0, -1)}>
                      <ArrowUp />
                    </Button>
                    <Button type="button" variant="outline" size="icon-sm" aria-label="Move down" disabled={preview} onClick={() => nudgeSelected(0, 1)}>
                      <ArrowDown />
                    </Button>
                    <Button type="button" variant="outline" size="icon-sm" aria-label="Rotate right" disabled={preview} onClick={() => updateElement(selectedElement.id, { rotation: (selectedElement.rotation + 5) % 360 })}>
                      <RotateCw />
                    </Button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="designer-color">Text color</Label>
                  <Input
                    id="designer-color"
                    type="color"
                    value={selectedElement.color}
                    disabled={preview}
                    onChange={(event) =>
                      updateElement(selectedElement.id, { color: event.target.value })
                    }
                    className="h-10 w-16 p-1"
                  />
                </div>

                {!selectedElement.fitsWidth && (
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

          {message && <p role="status" className="text-xs text-muted-foreground">{message}</p>}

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
              <span>Estimated total incl. VAT</span>
              <span className="font-semibold text-foreground">
                {new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(price.lineIncVat)}
              </span>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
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

