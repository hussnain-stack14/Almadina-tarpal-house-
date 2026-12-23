import { Site } from "../../components/navigation";
import { Store } from "../../components/store";
export default async function Page({ searchParams }) {
  const initial = (await searchParams).category;
  return (
    <Site>
      <Store key={initial} initial={initial} mode="products" />
    </Site>
  );
}
