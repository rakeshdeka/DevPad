import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DevPad — Code Editor",
  description: "A browser editor for writing and running code.",
  icons: { icon: "/devpad.svg" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
