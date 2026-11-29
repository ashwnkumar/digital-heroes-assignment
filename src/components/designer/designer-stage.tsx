"use client";

import { useEffect, useRef, useState } from "react";
import Konva from "konva";
import { Layer, Rect, Stage, Text, Transformer } from "react-konva";
import type { PrintTemplate, Product } from "@/types/database";
import {
  clampElementPositionToZone,
  type DesignerTextElement,
} from "@/lib/designer";

interface DesignerStageProps {
  product: Product;
  template: PrintTemplate;
  elements: DesignerTextElement[];
  selectedElementId: string | null;
  preview: boolean;
  onSelect: (id: string | null) => void;
  onElementChange: (id: string, changes: Partial<DesignerTextElement>) => void;
}

export function DesignerStage({
  product,
  template,
  elements,
  selectedElementId,
  preview,
  onSelect,
  onElementChange,
}: DesignerStageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const nodeRefs = useRef<Record<string, Konva.Text>>({});
  const [containerWidth, setContainerWidth] = useState(640);
  const stageWidth = Math.min(containerWidth, 760);
  const scale = stageWidth / template.canvas_width_mm;
  const stageHeight = template.canvas_height_mm * scale;
  const zone = template.printable_zone;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const resizeObserver = new ResizeObserver(([entry]) => {
      setContainerWidth(Math.max(240, entry.contentRect.width));
    });

    resizeObserver.observe(container);
    return () => resizeObserver.disconnect();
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

  const clampDrag = (element: DesignerTextElement) => (position: { x: number; y: number }) => {
    const radians = (element.rotation * Math.PI) / 180;
    const widthPx = element.widthMm * scale;
    const heightPx = element.heightMm * scale;
    const corners = [
      { x: 0, y: 0 },
      { x: widthPx * Math.cos(radians), y: widthPx * Math.sin(radians) },
      { x: -heightPx * Math.sin(radians), y: heightPx * Math.cos(radians) },
      {
        x: widthPx * Math.cos(radians) - heightPx * Math.sin(radians),
        y: widthPx * Math.sin(radians) + heightPx * Math.cos(radians),
      },
    ];
    const minX = Math.min(...corners.map((corner) => corner.x));
    const maxX = Math.max(...corners.map((corner) => corner.x));
    const minY = Math.min(...corners.map((corner) => corner.y));
    const maxY = Math.max(...corners.map((corner) => corner.y));
    const minAllowedX = zone.x_mm * scale - minX;
    const maxAllowedX = (zone.x_mm + zone.width_mm) * scale - maxX;
    const minAllowedY = zone.y_mm * scale - minY;
    const maxAllowedY = (zone.y_mm + zone.height_mm) * scale - maxY;

    return {
      x: clamp(position.x, minAllowedX, maxAllowedX),
      y: clamp(position.y, minAllowedY, maxAllowedY),
    };
  };

  const handleTransformEnd = (element: DesignerTextElement, node: Konva.Text) => {
    const nextWidthMm = Math.max(4, (node.width() * node.scaleX()) / scale);
    const nextHeightMm = Math.max(4, (node.height() * node.scaleY()) / scale);
    const nextFontSizePt = Math.max(
      element.minFontPt,
      Math.min(element.maxFontPt, (node.fontSize() * node.scaleY() * 72) / (96 * scale))
    );
    const nextX = node.x() / scale;
    const nextY = node.y() / scale;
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

  return (
    <div
      ref={containerRef}
      className="w-full overflow-hidden rounded-md border border-border bg-[#e8e5de] p-3 sm:p-5"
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
                  x={(zone.x_mm + product.safe_margin_mm) * scale}
                  y={(zone.y_mm + product.safe_margin_mm) * scale}
                  width={Math.max(0, zone.width_mm - product.safe_margin_mm * 2) * scale}
                  height={Math.max(0, zone.height_mm - product.safe_margin_mm * 2) * scale}
                  stroke="#28594c"
                  strokeWidth={1}
                  dash={[3, 4]}
                  listening={false}
                />
                <Rect
                  x={zone.x_mm * scale}
                  y={zone.y_mm * scale}
                  width={zone.width_mm * scale}
                  height={zone.height_mm * scale}
                  stroke="#d95d24"
                  strokeWidth={1}
                  listening={false}
                />
              </>
            )}
            {elements.map((element) => {
              const isSelected = selectedElementId === element.id;
              const fontSizePx = (element.fontSizePt * 96 * scale) / 72;

              return (
                <Text
                  key={element.id}
                  ref={(node) => {
                    if (node) nodeRefs.current[element.id] = node;
                    else delete nodeRefs.current[element.id];
                  }}
                  x={element.xMm * scale}
                  y={element.yMm * scale}
                  width={element.widthMm * scale}
                  height={element.heightMm * scale}
                  text={element.text}
                  fontSize={fontSizePx}
                  fontFamily={element.fontFamily}
                  fill={element.color}
                  align={element.align}
                  verticalAlign="middle"
                  wrap="none"
                  ellipsis={!element.fitsWidth}
                  letterSpacing={(element.trackingEm * element.fontSizePt * 96 * scale) / 72}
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
                      xMm: event.target.x() / scale,
                      yMm: event.target.y() / scale,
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
            {!preview && (
              <Transformer
                ref={transformerRef}
                rotateEnabled
                keepRatio={false}
                flipEnabled={false}
                anchorSize={8}
                borderStroke="#d95d24"
                anchorStroke="#d95d24"
                anchorFill="#fffefa"
                boundBoxFunc={(oldBox, newBox) => {
                  const zoneLeft = zone.x_mm * scale;
                  const zoneTop = zone.y_mm * scale;
                  const zoneRight = (zone.x_mm + zone.width_mm) * scale;
                  const zoneBottom = (zone.y_mm + zone.height_mm) * scale;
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
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
        <span>
          {template.canvas_width_mm} × {template.canvas_height_mm} mm · {product.dpi} DPI
        </span>
        <span>{preview ? "Proof preview" : "Bleed · printable · safe guides"}</span>
      </div>
    </div>
  );
}

function clamp(value: number, minimum: number, maximum: number) {
  if (minimum > maximum) return (minimum + maximum) / 2;
  return Math.max(minimum, Math.min(maximum, value));
}
