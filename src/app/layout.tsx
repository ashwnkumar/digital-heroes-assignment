import type { Metadata } from "next";
import localFont from "next/font/local";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";
import { cn } from "@/lib/utils";

const geist = localFont({
  src: "../../public/fonts/space-grotesk-latin-400-normal.woff",
  weight: "400",
  variable: "--font-geist",
});

const ibmPlexMono = localFont({
  src: "../../public/fonts/ibm-plex-mono-latin-400-normal.woff",
  weight: "400",
  variable: "--font-ibm-plex-mono",
});

export const metadata: Metadata = {
  title: "Print House Co. | Custom Print, Made Simple",
  description:
    "Custom stickers, race numbers, awards and more. Made to order with thoughtful materials and a careful finish.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={cn("h-full", geist.variable, ibmPlexMono.variable, "font-sans")}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        {children}
        <Toaster position="bottom-right" />
      </body>
    </html>
  );
}
