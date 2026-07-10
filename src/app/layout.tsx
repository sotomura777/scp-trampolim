import type { Metadata } from "next";
import { Anton, Archivo, Archivo_Black, IBM_Plex_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

// Tipografia do handoff "Equipamento":
// Anton (display/títulos/números), Archivo (UI/corpo),
// Archivo Black (labels fortes), IBM Plex Mono (dados/códigos/timestamps).
const anton = Anton({
  variable: "--font-display",
  weight: "400",
  subsets: ["latin"],
});
const archivo = Archivo({
  variable: "--font-sans",
  subsets: ["latin"],
});
const archivoBlack = Archivo_Black({
  variable: "--font-black",
  weight: "400",
  subsets: ["latin"],
});
const plexMono = IBM_Plex_Mono({
  variable: "--font-mono",
  weight: ["400", "500", "600"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SCP Trampolim",
  description: "Gestão de treinos de trampolim — Sporting Clube de Portugal",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-PT" suppressHydrationWarning>
      <body
        className={`${archivo.variable} ${anton.variable} ${archivoBlack.variable} ${plexMono.variable} antialiased`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
          disableTransitionOnChange
        >
          {children}
          <Toaster richColors position="top-right" />
        </ThemeProvider>
      </body>
    </html>
  );
}
