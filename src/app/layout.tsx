import type { Metadata } from "next";
import { Providers } from "@/components/providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "Zevora Workspace",
  description:
    "Platform manajemen proyek, pembagian tugas, tautan, termin pembayaran, dan portal progres client untuk tim Zevora.",
};

const THEME_INIT_SCRIPT = `(function(){try{var p=window.location.pathname||"";if(p.indexOf("/portal/")===0){document.documentElement.classList.remove("dark");return;}var saved=window.localStorage.getItem("zevora-theme");var isDark=saved==="dark"||(saved!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",isDark);}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="font-sans antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
