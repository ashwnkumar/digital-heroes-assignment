import Link from "next/link";
import { BrandLogo } from "./brand-logo";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border bg-[#14161a] text-[#f5f3ee]">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <BrandLogo dark />
            <p className="text-xs leading-relaxed text-white/65">
              Six print divisions under one roof. Parameter-driven sizing,
              constrained in-browser proofing, and server-side production output.
            </p>
          </div>
          <div className="space-y-2 text-xs">
            <p className="font-mono uppercase tracking-wider text-white/50">
              Print Divisions
            </p>
            <ul className="space-y-1.5 text-white/80">
              <li>Labels &amp; Stickers</li>
              <li>Race &amp; Event Numbers</li>
              <li>MTB Boards</li>
              <li>Stamps, Trophies &amp; Laser-Cut</li>
            </ul>
          </div>
          <div className="space-y-2 text-xs">
            <p className="font-mono uppercase tracking-wider text-white/50">
              Portals
            </p>
            <ul className="space-y-1.5 text-white/80">
              <li>
                <Link href="/dashboard" className="hover:text-[#d95d24]">
                  Customer Dashboard
                </Link>
              </li>
              <li>
                <Link href="/admin" className="hover:text-[#d95d24]">
                  Production Console (Admin)
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-[#d95d24]">
                  Sign In / Register
                </Link>
              </li>
            </ul>
          </div>
          <div className="space-y-2 text-xs">
            <p className="font-mono uppercase tracking-wider text-white/50">
              Production Standard
            </p>
            <p className="font-mono text-[11px] text-white/70">
              300-600 DPI · 3mm Bleed · Xero-Ready Ledger · Approval-Gated
              Outputs
            </p>
          </div>
        </div>
        <div className="mt-8 flex flex-col items-start justify-between gap-2 border-t border-white/10 pt-6 font-mono text-[11px] text-white/45 sm:flex-row sm:items-center">
          <span>DIGITAL HEROES · BOUTIQUE INDUSTRIAL WEB-TO-PRINT</span>
          <span>EDITION 2026</span>
        </div>
      </div>
    </footer>
  );
}
