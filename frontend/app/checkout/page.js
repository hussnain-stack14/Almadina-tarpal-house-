import { Site } from "../../components/navigation";
import { Store } from "../../components/store";
export default function Page() {
  return (
    <Site>
      <Store mode="checkout" />
    </Site>
  );
}
