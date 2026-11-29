import Link from "next/link";

export function BrandLogo({ dark = false }: { dark?: boolean }) {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-2.5 group focus:outline-none"
    >
      <span
        className={`flex size-8 items-center justify-center rounded-md border font-mono text-xs font-semibold tracking-tighter transition-colors ${
          dark
            ? "border-white/20 bg-white/5 text-[#f5f3ee] group-hover:border-[#d95d24]"
            : "border-foreground/15 bg-primary text-primary-foreground group-hover:bg-[#d95d24]"
        }`}
      >
        DH
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={`font-heading text-base font-bold tracking-tight ${
            dark ? "text-[#f5f3ee]" : "text-foreground"
          }`}
        >
          digital<span className="text-[#d95d24]">.</span> HEROES
        </span>
        <span
          className={`font-mono text-[10px] uppercase tracking-[0.16em] ${
            dark ? "text-white/55" : "text-muted-foreground"
          }`}
        >
          Web-to-Print
        </span>
      </span>
    </Link>
  );
}
