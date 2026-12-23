import { Site } from "../../components/navigation";
import Link from "next/link";
export default function Page() {
  return (
    <Site>
      <h1 className="display">Privacy & ordering</h1>
      <section className="stack max-w-2xl">
        <h2>Customer details</h2>
        <p>
          We use the name, phone number and requirements you submit to handle
          inquiries. Orders also include delivery details. Your cart is stored
          on this device. Signing in uses session cookies.
        </p>
        <h2>Order terms</h2>
        <p>
          Stock is subject to confirmation. Check quantities, delivery fees and
          payment details at checkout. Use your account to follow an order or
          request cancellation where available.
        </p>
        <Link href="/contact">Ask about an order or your information ↗</Link>
      </section>
    </Site>
  );
}
