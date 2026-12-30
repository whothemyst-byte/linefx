import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const root = process.cwd();
const packageJson = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const packageLock = JSON.parse(fs.readFileSync(path.join(root, "package-lock.json"), "utf8"));

const unknown = (value) =>
  typeof value !== "string" ||
  value.trim() === "" ||
  /^(UNKNOWN|UNLICENSED|SEE LICENSE IN)/i.test(value.trim());

const failures = [];
if (unknown(packageJson.license)) {
  failures.push("package.json: missing/unknown project license");
} else if (packageJson.license !== "MIT") {
  failures.push(`package.json: expected MIT, found ${packageJson.license}`);
}

const packages = packageLock.packages ?? {};
const locked = [];
for (const [location, entry] of Object.entries(packages)) {
  if (location === "") continue;
  const name = entry.name ?? location.replace(/^node_modules\//, "").replace(/\/node_modules\//g, ">");
  if (unknown(entry.license)) {
    failures.push(`${name}: missing/unknown lockfile license`);
  } else {
    locked.push({ name, license: entry.license });
  }
}

const directNames = Object.keys(packageJson.devDependencies ?? {});
const direct = directNames.map((name) => {
  const entry = packages[`node_modules/${name}`];
  return entry && !unknown(entry.license)
    ? `${name}@${entry.version}: ${entry.license}`
    : `${name}: missing/unknown lockfile license`;
});

console.log(`Project license: ${packageJson.license}`);
console.log(`Lockfile packages checked: ${locked.length + failures.filter((f) => f.includes("lockfile")).length}`);
console.log(`Direct dependencies: ${direct.length}`);
for (const item of direct) console.log(`  ${item}`);
console.log(`Known licenses: ${locked.length}`);
console.log(`Failures: ${failures.length}`);
for (const failure of failures) console.error(`  ${failure}`);

if (failures.length > 0) process.exit(1);
