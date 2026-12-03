import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";

const root = resolve(import.meta.dirname, "..");
const data = readFileSync(resolve(root, "js/projects-data.js"), "utf8");
const main = readFileSync(resolve(root, "js/main.js"), "utf8");

assert.match(data, /presentationUrl:/, "published projects need a presentation URL");
assert.match(main, /presentationUrl/, "project cards need to navigate to the presentation page");
assert.ok(
  readFileSync(resolve(root, "project.html"), "utf8").includes("presentationGrid"),
  "the presentation page must expose a project grid"
);
assert.match(readFileSync(resolve(root, "project.html"), "utf8"), /projectLightbox/);
