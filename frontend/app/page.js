import { WhatsApp } from "../components/whatsapp";
import Link from "next/link";
import {
  ArrowRight,
  ArrowDown,
  Ruler,
  Layers,
  Boxes,
  ShoppingBag,
} from "lucide-react";
import { Site } from "../components/navigation";
import { Store } from "../components/store";
import {
  Photo,
  Categories,
  Motion,
  ContactBand,
} from "../components/editorial";
function Stories() {
  return (
    <>
      <section className="dark">
        <div className="frame split" data-enter>
          <div className="picture">
            <Photo
              src="/cover.webp"
              alt="Rain beading on a stitched tarp with a brass eyelet"
            />
          </div>
          <div>
            <div className="kicker">Material details</div>
            <h2 className="display">Engineered for protection.</h2>
            <p>
              The edges take the strain when you tie down a load. Tell us where
              you need fixing points and how you plan to secure the cover. We’ll
              discuss the fabric and finish for the job.
            </p>
            <Link href="/products">Compare materials ↗</Link>
          </div>
        </div>
      </section>
      <section className="frame blockspace" data-enter>
        <div className="kicker">Applications</div>
        <h2 className="display">Out in the field.</h2>
        <div className="tiles">
          {[
            [
              "road",
              "On the road",
              "Allow enough fabric to cover the sides of your load.",
            ],
            [
              "farm",
              "On the farm",
              "Measure the full height of stacked hay or equipment.",
            ],
          ].map(([src, title, copy]) => (
            <Link key={src} href="/custom-order" className="tile">
              <Photo src={"/" + src + ".webp"} />
              <div>
                <h3>{title} ↗</h3>
                <p>{copy}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
      <section className="frame split custom" data-enter>
        <div>
          <div className="kicker">Custom tarpaulins</div>
          <h2 className="display">Cut to your measurements.</h2>
          <p>
            Send the finished length and width, units, quantity and preferred
            material. Include any stitching or edge reinforcement you want us to
            check.
          </p>
          <div className="actions">
            <Link href="/custom-order" className="action">
              Request custom quote ↗
            </Link>
            <WhatsApp />
          </div>
        </div>
        <div className="picture">
          <Photo
            src="/cut.webp"
            alt="Cutting shears and measuring tape on canvas"
          />
        </div>
      </section>
      <section className="frame split" id="about" data-enter>
        <div className="picture">
          <Photo src="/rolls.webp" alt="Rolls of industrial cover fabric" />
        </div>
        <div>
          <div className="kicker">About Almadina</div>
          <h2 className="display">From a single cover to a full shipment.</h2>
          <p>
            Almadina Tarpal House supplies tarpaulins for transport, agriculture
            and storage. Browse standard options or discuss a custom requirement
            with us.
          </p>
          <Link href="/about">About us ↗</Link>
        </div>
      </section>
      <section className="dark">
        <div className="frame blockspace">
          <div className="kicker">Wholesale supply</div>
          <h2 className="display">Ordering in bulk?</h2>
          <div className="actions">
            <Link href="/wholesale" className="action">
              Discuss sizes and quantities ↗
            </Link>
            <WhatsApp />
          </div>
        </div>
      </section>
      <ContactBand />
    </>
  );
}
export default function Home() {
  return (
    <Site>
      <Motion />
      <section className="cover">
        <div className="scene">
          <Photo
            src="/cover.webp"
            alt="Water droplets on a forest green woven tarpaulin"
            sizes="100vw"
            priority
          />
        </div>
        <div className="frame">
          <div className="kicker">Almadina Tarpal House</div>
          <h1>
            Built to Protect.
            <br />
            <em>Made to Last.</em>
          </h1>
          <p>
            Tarpaulins for transport, agriculture and industry. Available in
            standard and custom sizes.
          </p>
          <div className="actions">
            <Link className="action" href="/products">
              Explore products <ArrowRight size={19} />
            </Link>
            <Link className="outlineLink" href="/quotation">
              Request a Quote <ArrowRight size={18} />
            </Link>
            <WhatsApp />
          </div>
        </div>
        <a className="down" href="#categories">
          <ArrowDown size={16} /> Scroll to explore
        </a>
      </section>
      <div className="frame benefits">
        {[
          [Ruler, "Custom sizes"],
          [Layers, "Material selection"],
          [Boxes, "Wholesale supply"],
          [ShoppingBag, "Retail orders"],
        ].map(([Icon, name]) => (
          <div key={name}>
            <Icon />
            {name}
          </div>
        ))}
      </div>
      <Categories home />
      <div className="frame blockspace">
        <Store home />
      </div>
      <Stories />
    </Site>
  );
}
