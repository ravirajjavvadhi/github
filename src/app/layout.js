import "./globals.css";

export const metadata = {
  title: "JR TECH Commit Dominance",
  description: "JR TECH presents a high-intensity GitHub intelligence dashboard.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/icon-192.png" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "JR TECH",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffbc45",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        {children}
      </body>
    </html>
  );
}
