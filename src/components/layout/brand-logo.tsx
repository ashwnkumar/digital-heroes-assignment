import Link from "next/link";

export function BrandLogo() {
  return (
    <Link
      href="/"
      aria-label="Print House Co. home"
      className="group inline-flex shrink-0 items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 256 256"
        className="size-10 shrink-0 text-primary"
        fill="none"
      >
        <path
          d="M 92 72 C 142.81 72 184 113.19 184 164 C 184 214.81 142.81 256 92 256 C 41.19 256 0 214.81 0 164 C 0 113.19 41.19 72 92 72 Z M 256 0 L 256 256 L 184 256 L 184 72 L 0 72 L 0 0 Z"
          fill="currentColor"
        />
      </svg>
      <span className="flex flex-col leading-none">
        <span className="text-2xl font-semibold text-foreground">
          Print House Co.
        </span>
      </span>
    </Link>
  );
}
