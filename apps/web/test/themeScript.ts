import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const source = readFileSync(resolve(__dirname, "../public/theme.js"), "utf8");
// Runs the real file the browser loads.
export const loadThemeScript = () => { new Function(source)(); };
