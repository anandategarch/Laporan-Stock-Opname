import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Laporan Stock Opname — Fast Analysis Engine",
  description:
    "Laporan deviasi stock opname restoran: stok seharusnya, deviasi harian, akumulasi, loss/surplus, analisa waste/susut/trial. Mesin perhitungan columnar berbasis Web Worker — output identik dengan rumus resmi, kecepatan maksimal.",
  keywords: [
    "stock opname",
    "laporan SO",
    "deviasi stok",
    "loss surplus",
    "waste susut trial",
    "restoran",
  ],
  icons: {
    icon: "https://z-cdn.chatglm.cn/z-ai/static/logo.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        {children}
        <Toaster />
        <Sonner position="top-right" richColors />
      </body>
    </html>
  );
}
