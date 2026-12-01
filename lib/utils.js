import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

// shadcn/ui-style class helper.
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
