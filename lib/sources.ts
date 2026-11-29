import "server-only";
import { checked, db } from "./db";
export const sourceNames = {
  account_aggregator: "Account Aggregator",
  gst: "GST returns",
  accounting: "Accounting system",
};
export type SourceKind = keyof typeof sourceNames;
interface Connector {
  read: (exporterId: string) => Promise<{
    kind: string;
    provider: string;
    summary: Record<string, unknown>;
  } | null>;
}
function seeded(kind: SourceKind): Connector {
  return {
    async read(id) {
      const client = await db();
      return checked(
        await client
          .from("data_sources")
          .select("kind,provider,summary")
          .eq("exporter_id", id)
          .eq("kind", kind)
          .maybeSingle(),
      );
    },
  };
}
export const connectors = {
  account_aggregator: seeded("account_aggregator"),
  gst: seeded("gst"),
  accounting: seeded("accounting"),
};
