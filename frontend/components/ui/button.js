import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
const styles = cva("btn", {
  variants: { variant: { primary: "primary", outline: "outline-btn" } },
  defaultVariants: { variant: "primary" },
});
export function Button({ asChild, variant, className, ...props }) {
  const Comp = asChild ? Slot : "button";
  return <Comp className={styles({ variant, className })} {...props} />;
}
