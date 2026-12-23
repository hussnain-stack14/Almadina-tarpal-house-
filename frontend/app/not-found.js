import { Site } from "../components/navigation";
import Link from "next/link";
export default function Page() {
  return (
    <Site>
      <h1 className="display">Page not found</h1>
      <Link href="/products">Browse products ↗</Link>
    </Site>
  );
}
