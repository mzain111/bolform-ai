import { Geist, Geist_Mono } from "next/font/google";
import { PreferencesProvider } from "@/components/PreferencesProvider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "BolForm AI — Voice-Powered Smart Form Filler",
  description:
    "Speak naturally in English, Urdu, or Roman Urdu to auto-fill templates, scanned paper forms, or custom forms with Gemini AI. Created by Zain.",
};

const THEME_INIT_SCRIPT = `(function(){try{if(localStorage.getItem('bolform_theme')==='dark'){document.documentElement.classList.add('dark');}}catch(e){}})();`;

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900 font-sans selection:bg-indigo-100 selection:text-indigo-900 dark:bg-slate-950 dark:text-slate-100 dark:selection:bg-indigo-900 dark:selection:text-indigo-100">
        <PreferencesProvider>{children}</PreferencesProvider>
      </body>
    </html>
  );
}
