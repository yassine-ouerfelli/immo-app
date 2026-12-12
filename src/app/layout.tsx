import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { ChatWidget } from "@/components/chat/ChatWidget";
import { Sidebar } from "@/components/layout/Sidebar";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Immo Portfolio",
  description: "Rental documents in, portfolio out",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen bg-canvas font-sans text-ink antialiased">
        <div className="flex min-h-screen flex-col md:flex-row">
          <Sidebar />
          <div className="min-w-0 flex-1">{children}</div>
        </div>
        <ChatWidget />
      </body>
    </html>
  );
}
