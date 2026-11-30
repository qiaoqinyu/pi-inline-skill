// Point the host-provided packages at the Pi installation this checkout runs against.
// A registry copy of the same package would typecheck against a different build.
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  symlinkSync,
  unlinkSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const packageDir = dirname(dirname(fileURLToPath(import.meta.url)));
const agentDir =
  process.env.PI_CODING_AGENT_DIR ?? join(homedir(), ".pi", "agent");
const installRoot =
  process.env.PI_MANAGED_INSTALL_ROOT ?? join(agentDir, "install");
const versionFile = join(installRoot, "current-version");

/** Declared as optional peers, so npm never installs them; the host supplies them. */
const hostProvided = ["@earendil-works/pi-coding-agent", "@earendil-works/pi-tui"];

if (!existsSync(versionFile)) {
  // CI and fresh clones have no Pi install; typecheck resolves from the registry instead.
  console.warn(
    `link-deps: no Pi install under ${installRoot}; leaving node_modules as it is.`,
  );
  process.exit(0);
}

const version = readFileSync(versionFile, "utf8").trim();
const releaseModules = join(installRoot, "releases", version, "node_modules");
const shadowed = [];

for (const dependency of hostProvided) {
  const target = join(releaseModules, dependency);
  if (!existsSync(target))
    throw new Error(`Pi ${version} does not provide ${dependency}: ${target}`);
  const link = join(packageDir, "node_modules", dependency);
  mkdirSync(dirname(link), { recursive: true });
  if (existsSync(link)) {
    // A real package wins; only a symlink owned by this development setup is refreshed.
    if (!lstatSync(link).isSymbolicLink()) {
      shadowed.push(dependency);
      continue;
    }
    unlinkSync(link);
  }
  symlinkSync(target, link, "dir");
}

if (shadowed.length)
  console.warn(
    `link-deps: ${shadowed.join(", ")} ${shadowed.length === 1 ? "is" : "are"} a real directory, ` +
      `so Pi ${version} is not linked. Remove node_modules and run npm install again.`,
  );