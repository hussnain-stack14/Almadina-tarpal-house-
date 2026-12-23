import { Site } from "../../../components/navigation";
import { Store } from "../../../components/store";
export default async function Page({ params }) {
  return (
    <Site>
      <Store slug={(await params).slug} />
    </Site>
  );
}
