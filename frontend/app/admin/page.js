import "./office.css";
import { Workspace } from "../../components/access";
import Desk from "../../components/desk";
export const metadata = { robots: { index: false } };
export default function Page() {
  return (
    <Workspace admin>
      <Desk />
    </Workspace>
  );
}
