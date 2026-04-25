import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "demo-app",
  description: "Created by Mini PC DevOps Platform",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-gray-950 text-gray-100 min-h-screen antialiased">{children}</body>
    </html>
  );
}
