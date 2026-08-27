import type { Metadata } from "next";
import { Instrument_Serif, Space_Grotesk } from "next/font/google";
import "./globals.css";

const displayFont = Instrument_Serif({
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  variable: "--font-display",
  display: "swap",
});

const utilityFont = Space_Grotesk({
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  variable: "--font-utility",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Studio Édition — The Line",
  description:
    "A cinematic, interactive 3D showcase for the Studio Édition can collection.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      {/* Browser extensions such as Grammarly add data-gr-* attributes before
          React hydrates. They are outside the app's control, so ignore that
          body-only attribute mismatch without hiding app-level mismatches. */}
      <body
        className={`${displayFont.variable} ${utilityFont.variable}`}
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
