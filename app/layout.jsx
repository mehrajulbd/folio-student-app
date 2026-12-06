import "./style.css";
export const metadata = {
  title: { default: "Folio Registry", template: "%s · Folio Registry" },
  description: "Student records, fees, coursework and results.",
  icons: { icon: "/icon-192.png" },
};
export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#002FA7",
};
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
