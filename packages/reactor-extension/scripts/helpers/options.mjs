import { parseArgs } from "util";
import { fileURLToPath } from "url";
import path from "path";

export const __filename = fileURLToPath(import.meta.url);
export const __dirname = path.dirname(__filename);

export const inputDir = path.join(__dirname, "../../src");
export const tempDir = path.join(__dirname, "../../temp");
export const outputDir = path.join(__dirname, "../../dist");

const { values } = parseArgs({
  args: process.argv.slice(2),
  options: { watch: { type: "boolean", default: false } },
  strict: false,
});

export const watch = values.watch;
