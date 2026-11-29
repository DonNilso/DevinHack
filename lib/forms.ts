import { unstable_rethrow } from "next/navigation";
import type { Result } from "@/components/action";
export function failure(e: unknown): Result {
  unstable_rethrow(e);
  return {
    error:
      e instanceof Error
        ? e.message
        : "Operation failed. No success was confirmed.",
  };
}
