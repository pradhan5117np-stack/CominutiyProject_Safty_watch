import { readFile, writeFile } from "node:fs/promises";
const read = (name) =>
  readFile(new URL(`../supabase/${name}.sql`, import.meta.url), "utf8");
const parts = await Promise.all(
  ["core", "community", "safety", "care"].map(read),
);
await writeFile(
  new URL("../supabase/setup.sql", import.meta.url),
  parts.join("\n\n"),
);
await writeFile(
  new URL("../supabase/improvements.sql", import.meta.url),
  parts.slice(1).join("\n\n"),
);
console.log("Composed setup.sql and improvements.sql");
