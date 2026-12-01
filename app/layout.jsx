import "./globals.css";

export const metadata = {
  title: "Ease — big days, bite-sized",
  description:
    "Ease is a calm personal planner that eases mental load and keeps you organised, turning big daunting days and goals into bite-sized steps, so you get time back, feel inspired, and empowered.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
