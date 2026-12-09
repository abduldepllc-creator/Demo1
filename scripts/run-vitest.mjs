// Starts Vitest with the working directory's drive letter in UPPERCASE.
//
// Why: on Windows, when the project is opened as "c:\..." (lowercase drive,
// which VS Code terminals often do), Vitest loads its test runner twice and
// every suite fails with "Cannot read properties of undefined (reading
// 'config')". Starting from "C:\..." avoids it. No effect on macOS/Linux.
//
// Usage (via package.json):  node scripts/run-vitest.mjs run
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

const cwd = process.cwd().replace(/^[a-z]:/, (drive) => drive.toUpperCase());
const require = createRequire(path.join(cwd, "package.json"));
const vitestBin = path.join(path.dirname(require.resolve("vitest/package.json")), "vitest.mjs");

const result = spawnSync(process.execPath, [vitestBin, ...process.argv.slice(2)], {
  cwd,
  stdio: "inherit",
});
process.exit(result.status ?? 1);
