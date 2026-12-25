import type { Metadata } from "next";
import Script from "next/script";
import { Bricolage_Grotesque, Hanken_Grotesk, Inter } from "next/font/google";
import localFont from "next/font/local";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { QueryProvider } from "@/components/providers/query-provider";
import { routing } from "@/i18n/routing";
import "../globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

/** Wharf body font — applied only on `.admin-glow` so other surfaces keep Inter. */
const hanken = Hanken_Grotesk({
  variable: "--font-hanken",
  subsets: ["latin"],
  display: "swap",
});

/** Wharf display font — page titles / hero numbers on the admin dashboard. */
const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  display: "swap",
});

/** Native self-hosted Urdu/Arabic font — zero render blocking */
const notoSansArabic = localFont({
  src: "../fonts/noto-sans-arabic-arabic-wght-normal.woff2",
  variable: "--font-noto-arabic",
  weight: "100 900",
  display: "swap",
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Metadata" });
  return {
    metadataBase: new URL(
      process.env.NEXT_PUBLIC_APP_URL ||
      (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")
    ),
    title: {
      default: t("title"),
      template: "%s | Korkar",
    },
    description: t("description"),
    applicationName: "Korkar",
    icons: {
      icon: [
        { url: "/korkar-logo.png", sizes: "any" },
        { url: "/korkar-logo.png", sizes: "32x32", type: "image/png" },
        { url: "/korkar-logo.png", sizes: "192x192", type: "image/png" },
        { url: "/korkar-logo.png", sizes: "512x512", type: "image/png" },
      ],
      shortcut: "/korkar-logo.png",
      apple: [
        { url: "/korkar-logo.png", sizes: "180x180", type: "image/png" },
      ],
    },
    openGraph: {
      title: t("title"),
      description: t("description"),
      siteName: "Korkar",
      images: [
        {
          url: "/korkar-logo.png",
          width: 160,
          height: 200,
          alt: "Korkar",
        },
      ],
      locale: locale === "ur" ? "ur_PK" : "en_PK",
      type: "website",
    },
    twitter: {
      card: "summary",
      title: t("title"),
      description: t("description"),
      images: ["/korkar-logo.png"],
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const messages = await getMessages();
  const dir = (locale as string) === "ur" ? "rtl" : "ltr";

  return (
     <html
      lang={locale}
      dir={dir}
      suppressHydrationWarning
      className={`${inter.variable} ${hanken.variable} ${bricolage.variable} ${notoSansArabic.variable} h-full antialiased scrollbar-none no-scrollbar`}
    >
      <head>
        <link rel="icon" href="/korkar-logo.png" type="image/png" />
        <link rel="shortcut icon" href="/korkar-logo.png" type="image/png" />
        <link rel="apple-touch-icon" href="/korkar-logo.png" />
      </head>
      <body suppressHydrationWarning className="min-h-screen w-full overflow-x-hidden flex flex-col scrollbar-none no-scrollbar">
        {/* Pre-paint admin theme (prevents flash before hydration) */}
        <Script
          id="korkar-admin-theme"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var isAdmin=/\\/admin(\\/|$)/.test(location.pathname);var t=localStorage.getItem("korkar.admin.theme")||"system";var dark=isAdmin&&(t==="dark"||(t!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches));document.documentElement.setAttribute("data-theme",dark?"dark":"light");}catch(e){}})();`,
          }}
        />
        <NextIntlClientProvider messages={messages}>
          <QueryProvider>{children}</QueryProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}