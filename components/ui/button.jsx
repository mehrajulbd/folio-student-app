import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
const styles = cva("button", {
  variants: {
    variant: { primary: "primary", secondary: "secondary", quiet: "quiet" },
  },
  defaultVariants: { variant: "primary" },
});
export function Button({ asChild = false, variant, className = "", ...props }) {
  const C = asChild ? Slot : "button";
  return <C className={styles({ variant, className })} {...props} />;
}
