import { spawnSync } from "node:child_process";
import { renameSync, writeFileSync } from "node:fs";
const result = spawnSync(
  "supabase",
  ["gen", "types", "typescript", "--project-id", "nyuqkmqgtpcllrvvelsw"],
  { encoding: "utf8", maxBuffer: 12 * 1024 * 1024 },
);
if (result.status !== 0 || !result.stdout.includes("export type Database")) {
  console.error(
    "Supabase type generation failed. Set SUPABASE_ACCESS_TOKEN for this project. Existing types were not overwritten.",
  );
  process.exit(1);
}
writeFileSync("lib/database.types.ts.tmp", result.stdout);
renameSync("lib/database.types.ts.tmp", "lib/database.types.ts");
