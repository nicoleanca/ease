import "./globals.css";

export const metadata = {
  title: "Ease — big days, bite-sized",
  description:
    "Ease is a calm personal planner that eases mental load and keeps you organised, turning big daunting days and goals into bite-sized steps, so you get time back, feel inspired, and empowered.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
