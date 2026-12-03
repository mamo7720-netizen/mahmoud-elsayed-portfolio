import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";

const root = resolve(import.meta.dirname, "..");
const admin = readFileSync(resolve(root, "admin.html"), "utf8");
assert.match(admin, /id="adminLogin"/);
assert.doesNotMatch(admin, /id="signupForm"/);
assert.match(admin, /id="projectForm"/);
assert.match(admin, /id="messagesList"/);
assert.match(admin, /id="resetPasswordButton"/);
assert.match(admin, /id="previewProjectButton"/);
assert.match(admin, /id="clientForm"/);
assert.match(admin, /id="statClients"/);
assert.match(readFileSync(resolve(root, "js/admin.js"), "utf8"), /mailto:/);
assert.match(readFileSync(resolve(root, "js/admin.js"), "utf8"), /error\.message/);
