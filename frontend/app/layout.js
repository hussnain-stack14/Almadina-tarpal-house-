import "@fontsource-variable/inter";
import "@fontsource-variable/manrope";
import "./globals.css";
import "./market.css";
import Providers from "../components/providers";
export const metadata = {
  title: "Almadina Tarpal House",
  description: "Wholesale, retail and custom tarpaulins.",
};
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
