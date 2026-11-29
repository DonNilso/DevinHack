import "server-only";
import { z } from "zod";
import { env } from "./config";
export async function screen(name: string) {
  if (!name.trim()) throw new Error("Cannot screen an unnamed subject.");
  const r = await fetch("https://api.opensanctions.org/match/default", {
    method: "POST",
    headers: {
      Authorization: `ApiKey ${env("OPENSANCTIONS_API_KEY")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      queries: { subject: { schema: "Company", properties: { name: [name] } } },
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error(`OpenSanctions check failed (${r.status}).`);
  const payload = z
    .object({
      responses: z.object({
        subject: z.object({
          results: z.array(
            z.object({
              id: z.string(),
              caption: z.string(),
              match: z.boolean(),
              score: z.number(),
            }),
          ),
        }),
      }),
    })
    .parse(await r.json());
  const matches = payload.responses.subject.results.filter((x) => x.match);
  return {
    result: matches.length ? ("potential_match" as const) : ("clear" as const),
    matches,
  };
}
export async function leiLookup(name: string) {
  const url = new URL("https://api.gleif.org/api/v1/lei-records");
  url.searchParams.set("filter[entity.legalName]", name);
  url.searchParams.set("page[size]", "3");
  const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`GLEIF lookup failed (${r.status}).`);
  return z
    .object({
      data: z.array(
        z.object({
          id: z.string(),
          attributes: z.object({
            entity: z.object({ legalName: z.object({ name: z.string() }) }),
          }),
        }),
      ),
    })
    .parse(await r.json())
    .data.map((x) => ({ lei: x.id, name: x.attributes.entity.legalName.name }));
}
