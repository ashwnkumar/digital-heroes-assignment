import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { PageLoadingSkeleton } from "@/components/layout/page-loading-skeleton";

export default function Loading() {
  return <div className="flex min-h-screen flex-col"><SiteHeader /><main className="flex-1"><PageLoadingSkeleton /></main><SiteFooter /></div>;
}
