"use client";

import { useEffect, useRef, useState } from "react";
import Konva from "konva";
import { Image as KonvaImage, Layer, Rect, Stage, Text, Transformer } from "react-konva";
import type { PrintTemplate, Product } from "@/types/database";
import {
  clampElementPositionToZone,
  type DesignerImageElement,
  type DesignerTextElement,
} from "@/lib/designer";

interface DesignerStageProps {
  product: Product;
  template: PrintTemplate;
  finishedWidthMm: number;
  finishedHeightMm: number;
  elements: DesignerTextElement[];
  imageElements: DesignerImageElement[];
  selectedElementId: string | null;
  preview: boolean;
  onSelect: (id: string | null) => void;
  onElementChange: (id: string, changes: Partial<DesignerTextElement>) => void;
  onImageChange: (id: string, changes: Partial<DesignerImageElement>) => void;
}
export function DesignerStage({
  product,
  template,
  finishedWidthMm,
  finishedHeightMm,
  elements,
  imageElements,
  selectedElementId,
  preview,
  onSelect,
  onElementChange,
  onImageChange,
}: DesignerStageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const nodeRefs = useRef<Record<string, Konva.Node>>({});
  const [containerWidth, setContainerWidth] = useState(640);
  const [viewportHeight, setViewportHeight] = useState(900);
  const maxStageHeight = Math.max(360, viewportHeight - 260);
  const stageWidth = Math.min(
    containerWidth,
    760,
    (maxStageHeight * finishedWidthMm) / finishedHeightMm
  );
  const scaleX = stageWidth / template.canvas_width_mm;
  const scaleY = (stageWidth * finishedHeightMm / finishedWidthMm) / template.canvas_height_mm;
  const fontScale = Math.min(scaleX, scaleY);
  const stageHeight = stageWidth * finishedHeightMm / finishedWidthMm;
  const zone = template.printable_zone;
  const selectedImage = imageElements.find((element) => element.id === selectedElementId);

  useEffect(() => {
    const updateViewportHeight = () => setViewportHeight(window.innerHeight);
    updateViewportHeight();
    window.addEventListener("resize", updateViewportHeight);

    const container = containerRef.current;
    if (!container) {
      return () => window.removeEventListener("resize", updateViewportHeight);
    }

    const resizeObserver = new ResizeObserver(([entry]) => {
      setContainerWidth(Math.max(240, entry.contentRect.width));
    });

    resizeObserver.observe(container);
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", updateViewportHeight);
    };
  }, []);

  useEffect(() => {
    const transformer = transformerRef.current;
    const selectedNode = selectedElementId ? nodeRefs.current[selectedElementId] : null;

    if (transformer && selectedNode && !preview) {
      transformer.nodes([selectedNode]);
      transformer.getLayer()?.batchDraw();
    } else if (transformer) {
      transformer.nodes([]);
      transformer.getLayer()?.batchDraw();
    }
  }, [elements, preview, selectedElementId]);

  const clampDrag =
    (element: Pick<DesignerImageElement, "widthMm" | "heightMm" | "rotation">) =>
    (position: { x: number; y: number }) => {
      const bounded = clampElementPositionToZone({ ...element, xMm: position.x / scaleX, yMm: position.y / scaleY }, zone);
      return { x: bounded.xMm * scaleX, y: bounded.yMm * scaleY };
    };

  const handleTransformEnd = (element: DesignerTextElement, node: Konva.Text) => {
    const nextWidthMm = Math.max(4, (node.width() * node.scaleX()) / scaleX);
    const nextHeightMm = Math.max(4, (node.height() * node.scaleY()) / scaleY);
    const nextFontSizePt = Math.max(
      element.minFontPt,
      Math.min(element.maxFontPt, (node.fontSize() * node.scaleY() * 72) / (25.4 * fontScale))
    );
    const nextX = node.x() / scaleX;
    const nextY = node.y() / scaleY;
    node.scaleX(1);
    node.scaleY(1);

    const boundedWidthMm = Math.min(nextWidthMm, zone.width_mm);
    const boundedHeightMm = Math.min(nextHeightMm, zone.height_mm);
    const boundedPosition = clampElementPositionToZone(
      {
        xMm: nextX,
        yMm: nextY,
        widthMm: boundedWidthMm,
        heightMm: boundedHeightMm,
        rotation: node.rotation(),
      },
      zone
    );

    onElementChange(element.id, {
      xMm: boundedPosition.xMm,
      yMm: boundedPosition.yMm,
      widthMm: boundedWidthMm,
      heightMm: boundedHeightMm,
      fontSizePt: nextFontSizePt,
      rotation: node.rotation(),
    });
  };

  const handleImageTransformEnd = (
    element: DesignerImageElement,
    node: Konva.Image
  ) => {
    const widthMm = Math.min(zone.width_mm, (node.width() * node.scaleX()) / scaleX);
    const heightMm = Math.min(zone.height_mm, (node.height() * node.scaleY()) / scaleY);
    const boundedPosition = clampElementPositionToZone(
      {
        xMm: node.x() / scaleX,
        yMm: node.y() / scaleY,
        widthMm,
        heightMm,
        rotation: node.rotation(),
      },
      zone
    );
    node.scaleX(1);
    node.scaleY(1);

    onImageChange(element.id, {
      ...boundedPosition,
      widthMm,
      heightMm,
      rotation: node.rotation(),
    });
  };

  return (
    <div
      ref={containerRef}
      className="w-full overflow-hidden border border-border bg-muted p-3 sm:p-5"
      onClick={(event) => {
        if (event.target === event.currentTarget) onSelect(null);
      }}
    >
      <div className="mx-auto w-fit max-w-full overflow-hidden border border-[#14161a]/20 bg-white">
        <Stage
          width={stageWidth}
          height={stageHeight}
          onMouseDown={(event) => {
            if (event.target === event.target.getStage()) onSelect(null);
          }}
          onTouchStart={(event) => {
            if (event.target === event.target.getStage()) onSelect(null);
          }}
        >
          <Layer>
            <Rect
              x={0}
              y={0}
              width={stageWidth}
              height={stageHeight}
              fill="#fffefa"
              listening={false}
            />
            {!preview && (
              <>
                <Rect
                  x={0.5}
                  y={0.5}
                  width={stageWidth - 1}
                  height={stageHeight - 1}
                  stroke="#bd5730"
                  strokeWidth={1}
                  dash={[5, 5]}
                  listening={false}
                />
                <Rect
              x={(zone.x_mm + product.safe_margin_mm) * scaleX}
              y={(zone.y_mm + product.safe_margin_mm) * scaleY}
              width={Math.max(0, zone.width_mm - product.safe_margin_mm * 2) * scaleX}
              height={Math.max(0, zone.height_mm - product.safe_margin_mm * 2) * scaleY}
                  stroke="#28594c"
                  strokeWidth={1}
                  dash={[3, 4]}
                  listening={false}
                />
                <Rect
                  x={zone.x_mm * scaleX}
                  y={zone.y_mm * scaleY}
                  width={zone.width_mm * scaleX}
                  height={zone.height_mm * scaleY}
                  stroke="#d95d24"
                  strokeWidth={1}
                  listening={false}
                />
              </>
            )}
            {elements.map((element) => {
              const isSelected = selectedElementId === element.id;
              const fontSizePx = (element.fontSizePt * 25.4 * fontScale) / 72;

              return (
                <Text
                  key={element.id}
                  ref={(node) => {
                    if (node) nodeRefs.current[element.id] = node;
                    else delete nodeRefs.current[element.id];
                  }}
                  x={element.xMm * scaleX}
                  y={element.yMm * scaleY}
                  width={element.widthMm * scaleX}
                  height={element.heightMm * scaleY}
                  text={element.text}
                  fontSize={fontSizePx}
                  fontFamily={element.fontFamily}
                  fill={element.color}
                  align={element.align}
                  verticalAlign="middle"
                  wrap="none"
                  ellipsis={!element.fitsWidth}
                  letterSpacing={(element.trackingEm * element.fontSizePt * 25.4 * fontScale) / 72}
                  rotation={element.rotation}
                  draggable={!preview}
                  dragBoundFunc={clampDrag(element)}
                  stroke={!preview && isSelected ? "#d95d24" : undefined}
                  strokeWidth={!preview && isSelected ? 0.35 : 0}
                  onClick={() => onSelect(element.id)}
                  onTap={() => onSelect(element.id)}
                  onDragStart={() => onSelect(element.id)}
                  onDragEnd={(event) =>
                    onElementChange(element.id, {
                      xMm: event.target.x() / scaleX,
                      yMm: event.target.y() / scaleY,
                    })
                  }
                  onTransformEnd={(event) => handleTransformEnd(element, event.target as Konva.Text)}
                  onMouseEnter={(event) => {
                    if (!preview) event.target.getStage()?.container().style.setProperty("cursor", "move");
                  }}
                  onMouseLeave={(event) => event.target.getStage()?.container().style.setProperty("cursor", "default")}
                />
              );
            })}
            {imageElements.map((element) => {
              const isSelected = selectedElementId === element.id;

              return (
                <CanvasImage
                  key={element.id}
                  element={element}
                  scaleX={scaleX}
                  scaleY={scaleY}
                  preview={preview}
                  selected={isSelected}
                  onNode={(node) => {
                    if (node) nodeRefs.current[element.id] = node;
                    else delete nodeRefs.current[element.id];
                  }}
                  onSelect={() => onSelect(element.id)}
                  dragBoundFunc={clampDrag(element)}
                  onChange={(changes) => onImageChange(element.id, changes)}
                  onTransformEnd={(node) => handleImageTransformEnd(element, node)}
                />
              );
            })}
            {!preview && (
              <Transformer
                ref={transformerRef}
                rotateEnabled
                keepRatio={Boolean(selectedImage)}
                flipEnabled={false}
                anchorSize={8}
                borderStroke="#d95d24"
                anchorStroke="#d95d24"
                anchorFill="#fffefa"
                boundBoxFunc={(oldBox, newBox) => {
                  const zoneLeft = zone.x_mm * scaleX;
                  const zoneTop = zone.y_mm * scaleY;
                  const zoneRight = (zone.x_mm + zone.width_mm) * scaleX;
                  const zoneBottom = (zone.y_mm + zone.height_mm) * scaleY;
                  const minSize = 12;

                  if (
                    newBox.width < minSize ||
                    newBox.height < minSize ||
                    newBox.x < zoneLeft ||
                    newBox.y < zoneTop ||
                    newBox.x + newBox.width > zoneRight ||
                    newBox.y + newBox.height > zoneBottom
                  ) {
                    return oldBox;
                  }
                  return newBox;
                }}
              />
            )}
          </Layer>
        </Stage>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          Finished size: {finishedWidthMm} × {finishedHeightMm} mm
        </span>
        <span>{preview ? "Preview" : "Print area guides are shown"}</span>
      </div>
    </div>
  );
}

interface CanvasImageProps {
  element: DesignerImageElement;
  scaleX: number;
  scaleY: number;
  preview: boolean;
  selected: boolean;
  onNode: (node: Konva.Image | null) => void;
  onSelect: () => void;
  dragBoundFunc: (position: { x: number; y: number }) => { x: number; y: number };
  onChange: (changes: Partial<DesignerImageElement>) => void;
  onTransformEnd: (node: Konva.Image) => void;
}

function CanvasImage({
  element,
  scaleX,
  scaleY,
  preview,
  selected,
  onNode,
  onSelect,
  dragBoundFunc,
  onChange,
  onTransformEnd,
}: CanvasImageProps) {
  const [image, setImage] = useState<HTMLImageElement>();

  useEffect(() => {
    const loadedImage = new window.Image();
    loadedImage.onload = () => setImage(loadedImage);
    loadedImage.onerror = () => setImage(undefined);
    loadedImage.src = element.src;
    return () => {
      loadedImage.onload = null;
      loadedImage.onerror = null;
    };
  }, [element.src]);

  return (
    <KonvaImage
      ref={onNode}
      image={image}
      x={element.xMm * scaleX}
      y={element.yMm * scaleY}
      width={element.widthMm * scaleX}
      height={element.heightMm * scaleY}
      rotation={element.rotation}
      draggable={!preview}
      dragBoundFunc={dragBoundFunc}
      stroke={!preview && selected ? "#d95d24" : undefined}
      strokeWidth={!preview && selected ? 0.35 : 0}
      onClick={onSelect}
      onTap={onSelect}
      onDragStart={onSelect}
      onDragEnd={(event) =>
        onChange({
          xMm: event.target.x() / scaleX,
          yMm: event.target.y() / scaleY,
        })
      }
      onTransformEnd={(event) => onTransformEnd(event.target as Konva.Image)}
      onMouseEnter={(event) => {
        if (!preview) event.target.getStage()?.container().style.setProperty("cursor", "move");
      }}
      onMouseLeave={(event) =>
        event.target.getStage()?.container().style.setProperty("cursor", "default")
      }
    />
  );
}
