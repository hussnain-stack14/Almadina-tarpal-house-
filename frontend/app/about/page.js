import Image from "next/image";
import { Site } from "../../components/navigation";
import { Photo, ContactBand } from "../../components/editorial";
import Link from "next/link";
export default function Page() {
  return (
    <Site>
      <div className="kicker">About us</div>
      <h1 className="display">Almadina Tarpal House</h1>
      <div className="picture panoramic">
        <Image
          src="/about-transport.webp"
          fill
          preload
          quality={85}
          alt="Tarpaulin covering a truck on a rural road"
          sizes="(max-width: 725px) 660px, (max-width: 1150px) 91vw, (max-width: 1682px) 88vw, 1480px"
        />
      </div>
      <section className="split">
        <div>
          <h2 className="display">A cover starts with a fit.</h2>
          <p>
            We supply retail and wholesale tarpaulins for goods in transit, farm
            equipment and outdoor storage. We start with the dimensions, discuss
            the exposure and check your preferred fabric and finish before you
            order.
          </p>
          <Link href="/custom-order">Discuss a custom cover ↗</Link>
        </div>
        <div className="picture">
          <Photo src="/cut.webp" alt="Measuring canvas" />
        </div>
      </section>
      <ContactBand />
    </Site>
  );
}
