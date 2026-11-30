import Link from "next/link";

export function BrandLogo({ dark = false }: { dark?: boolean }) {
  return (
    <Link
      href="/"
      aria-label="Print House Co. home"
      className="group inline-flex shrink-0 items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 256 256"
        className={`size-10 shrink-0 text-primary`}
        fill="none"
      >
        <path
          d="M 256 156 C 256 211.228 211.228 256 156 256 L 0 256 L 0 100 C 0 44.772 44.772 0 100 0 L 256 0 Z M 106 16 C 56.294 16 16 56.294 16 106 L 16 150 C 16 199.706 56.294 240 106 240 L 150 240 C 199.706 240 240 199.706 240 150 L 240 106 C 240 56.294 199.706 16 150 16 Z"
          fill="currentColor"
        />
      </svg>
      <span className="flex flex-col leading-none">
        <span className={`text-2xl font-semibold text-forground`}>
          Print House Co.
        </span>
      </span>
    </Link>
  );
}
