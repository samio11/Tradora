import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import { Toaster } from "@/components/ui/sonner";
import Provider from "@/provider/Provider";
import "@fontsource-variable/inter";
import "@fontsource-variable/noto-sans-bengali";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tradora — AI-Powered Supply Chain Management SaaS",
  description:
    "Multi-tenant supply chain management platform for businesses in Bangladesh and the United States.",
  icons: {
    icon: "/logo.png",
    shortcut: "/logo.png",
    apple: "/logo.png",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html lang={locale} suppressHydrationWarning>
      <body className="antialiased">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <Provider>
            {children}
            <Toaster richColors position="top-right" />
          </Provider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
