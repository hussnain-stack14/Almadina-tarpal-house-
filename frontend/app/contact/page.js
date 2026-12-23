import { Site } from "../../components/navigation";
import { Quote } from "../../components/store";
export default async function Page({ searchParams }) {
  const product = (await searchParams).product;
  return (
    <Site>
      <Quote title="Contact us" selected={product} />
    </Site>
  );
}
