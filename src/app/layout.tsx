import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ADSS Signature Food Studio | POS Billing",
  description: "Juice & Food Studio POS Billing System powered by Next.js & Supabase",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "ADSS POS",
  },
  icons: {
    icon: "/icon.png",
    apple: "/icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#0f172a",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-[#f4f6f9] text-slate-900 font-sans selection:bg-emerald-200 selection:text-slate-900">
        {children}
      </body>
    </html>
  );
}
