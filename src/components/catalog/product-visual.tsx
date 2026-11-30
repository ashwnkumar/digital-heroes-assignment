"use client";

import Image from "next/image";
import { useState } from "react";
import { PRODUCT_IMAGE_PATHS } from "@/lib/product-images";
import { cn } from "@/lib/utils";

type ProductVisualStyle = {
  surface: string;
  shape: string;
  label: string;
  detail: string;
  mark?: string;
};

const PRODUCT_STYLES: Record<string, ProductVisualStyle> = {
  "labels-stickers": {
    surface: "bg-[#e8e2d8]",
    shape: "size-[48%] rounded-[42%]",
    label: "FIELD\nNOTES",
    detail: "MATTE VINYL",
    mark: "round",
  },
  "race-event-numbers": {
    surface: "bg-[#e5e8e2]",
    shape: "h-[66%] w-[48%] [clip-path:polygon(0_0,100%_0,90%_100%,10%_100%)]",
    label: "42",
    detail: "RACE SERIES",
    mark: "bib",
  },
  "mtb-boards": {
    surface: "bg-[#e5e6e1]",
    shape: "h-[48%] w-[68%] rounded-[22%_22%_12%_12%]",
    label: "218",
    detail: "TRAIL CLUB",
    mark: "plate",
  },
  stamps: {
    surface: "bg-[#e8e0d3]",
    shape: "h-[22%] w-[48%] translate-y-[32%] rounded-sm",
    label: "YOUR MARK",
    detail: "CUSTOM STAMP",
    mark: "stamp",
  },
  trophies: {
    surface: "bg-[#e9e5dc]",
    shape: "h-[55%] w-[43%] [clip-path:polygon(12%_0,88%_0,100%_54%,79%_74%,61%_81%,61%_91%,83%_91%,83%_100%,17%_100%,17%_91%,39%_91%,39%_81%,21%_74%,0_54%)]",
    label: "1ST",
    detail: "CUSTOM AWARD",
    mark: "award",
  },
  "laser-cut-work": {
    surface: "bg-[#e2e4df]",
    shape: "h-[45%] w-[72%] rounded-sm bg-[#363a36] text-white",
    label: "STUDIO 08",
    detail: "CUT TO SIZE",
    mark: "panel",
  },
};

export function ProductVisual({
  divisionSlug,
  className,
}: {
  divisionSlug: string;
  className?: string;
}) {
  const style = PRODUCT_STYLES[divisionSlug] ?? PRODUCT_STYLES["labels-stickers"];
  const imagePath = PRODUCT_IMAGE_PATHS[divisionSlug];
  const [imageFailed, setImageFailed] = useState(false);
  const showPlaceholder = !imagePath || imageFailed;

  return (
    <div
      role="img"
      aria-label={`${showPlaceholder ? "Illustrative" : "Product photograph"} ${style.detail.toLowerCase()} sample`}
      className={cn(
        "relative isolate flex aspect-[1.18/1] items-center justify-center overflow-hidden",
        style.surface,
        className
      )}
    >
      {imagePath && !imageFailed && (
        <Image
          src={imagePath}
          alt=""
          fill
          sizes="(min-width: 1280px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="object-cover"
          onError={() => setImageFailed(true)}
        />
      )}
      {showPlaceholder && <>
        <div className="absolute inset-x-[12%] bottom-[13%] h-px bg-black/10" />
        <div className="absolute left-[12%] top-[12%] size-2 rounded-full bg-black/15" />
        <div
          className={cn(
            "relative flex items-center justify-center border border-black/10 bg-[#fffefa] text-center text-[#292c29] shadow-[0_16px_24px_-20px_rgba(20,25,20,0.55)]",
            style.shape,
            style.mark === "plate" && "bg-[#f8f7f2]",
            style.mark === "panel" && "border-[#20231f]"
          )}
        >
          {style.mark === "bib" && (
            <div className="absolute inset-x-[10%] top-[8%] flex justify-between" aria-hidden="true">
              <span className="size-1.5 rounded-full bg-[#d6d0c4]" />
              <span className="size-1.5 rounded-full bg-[#d6d0c4]" />
            </div>
          )}
          {style.mark === "plate" && (
            <div className="absolute inset-[7%] rounded-[20%_20%_10%_10%] border border-black/10" aria-hidden="true">
              <span className="absolute left-[5%] top-[8%] size-2 rounded-full border border-black/20" />
              <span className="absolute right-[5%] top-[8%] size-2 rounded-full border border-black/20" />
            </div>
          )}
          {style.mark === "stamp" && (
            <>
              <span className="absolute -top-[96%] h-[112%] w-[30%] rounded-t-[45%] border border-black/10 bg-[#9d7855]" aria-hidden="true" />
              <span className="absolute -top-[15%] h-[18%] w-[72%] rounded-sm bg-[#806247]" aria-hidden="true" />
            </>
          )}
          {style.mark === "award" && (
            <span className="absolute top-[15%] text-[clamp(1rem,3vw,2rem)] text-[#9a7c48]" aria-hidden="true">✦</span>
          )}
          {style.mark === "panel" && (
            <span className="absolute inset-[7%] border border-[#c1aa7b]/55" aria-hidden="true" />
          )}
          <span
            className={cn(
              "relative whitespace-pre-line px-2 text-[clamp(1rem,3vw,1.65rem)] font-semibold leading-[0.95] tracking-[-0.06em]",
              style.mark === "stamp" && "text-xs tracking-[0.08em]",
              style.mark === "panel" && "text-base tracking-[0.05em]"
            )}
          >
            {style.label}
          </span>
          {style.mark !== "stamp" && (
            <span className="absolute bottom-[10%] text-[8px] font-medium tracking-[0.17em] text-black/50">
              {style.detail}
            </span>
          )}
        </div>
        <span className="absolute bottom-[5%] right-[5%] text-[10px] font-medium text-black/55">
          Sample artwork
        </span>
      </>}
    </div>
  );
}
