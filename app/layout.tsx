import type { Metadata, Viewport } from "next";
import { Geist_Mono, Inter, Jua } from "next/font/google";

import "./globals.css";
import "./game.css";
import { cn } from "@/lib/utils";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

// Rounded Korean display face for headings, titles and big numbers.
const jua = Jua({ weight: "400", preload: false, variable: "--font-cute" });

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "팀장/팀원 체험",
  description: "워크샵에서 팀장 역할과 팀원 역할을 바꿔 고민을 겪어 보는 아이스브레이크 게임",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={cn("h-full", "antialiased", geistMono.variable, "font-sans", inter.variable, jua.variable)}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
