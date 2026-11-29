import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";
import type { ComponentProps } from "react";
export function Button({
  asChild,
  secondary,
  className,
  ...props
}: ComponentProps<"button"> & { asChild?: boolean; secondary?: boolean }) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      className={cn("button", secondary && "secondary", className)}
      {...props}
    />
  );
}
