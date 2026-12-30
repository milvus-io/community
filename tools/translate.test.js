import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import axios from "axios";

const hash = (text) => createHash("sha256").update(text).digest("hex");
const read = (file) => fs.readFileSync(file, "utf8");
const readCache = () => JSON.parse(read("tools/cache.json"));

test("translate only changed sources and commit complete language sets", async (t) => {
  const cwd = process.cwd();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "translate-"));
  const adapter = axios.defaults.adapter;
  const env = process.env;
  const exitCode = process.exitCode;
  t.after(() => {
    process.chdir(cwd);
    fs.rmSync(dir, { recursive: true });
    axios.defaults.adapter = adapter;
    process.env = env;
    process.exitCode = exitCode;
  });
  process.chdir(dir);
  process.env = { CHATGPT_API_KEY: "mock", GITHUB_OUTPUT: "output" };
  for (const folder of ["tools", "blog/en", "homepage", "localization/blog/zh"]) {
    fs.mkdirSync(folder, { recursive: true });
  }
  const home = "homepage/index.json";
  const changed = "blog/en/changed.md";
  const added = "blog/en/new.md";
  const oldOutput = "localization/blog/zh/changed.md";
  fs.writeFileSync(home, '{"label":"Hello"}');
  fs.writeFileSync(changed, "Updated article");
  fs.writeFileSync(added, "New article");
  fs.writeFileSync(oldOutput, "Previous translation");
  fs.writeFileSync("blog/en/skip.md", "---\ndeprecate: true\n---\nIgnore");
  fs.writeFileSync("localization/blog/zh/deleted.md", "Orphan");
  fs.writeFileSync("localization/blog/zh/deleted.json", "{}");
  fs.writeFileSync("tools/cache.json", JSON.stringify({
    [home]: hash(read(home)),
    [changed]: hash("Previous article"),
    "blog/en/deleted.md": hash("Deleted"),
  }));

  let calls = 0;
  let retries = 0;
  axios.defaults.adapter = async (request) => {
    calls++;
    const [system, user] = JSON.parse(request.data).messages;
    if (user.content.includes("Updated") && system.content.includes("to Arabic")) {
      retries++;
      throw Object.assign(new Error("timeout"), { response: { status: 408 } });
    }
    return { data: { choices: [{ message: { content: "Translated" } }] } };
  };

  await import("./translate.js?partial");
  assert.equal(process.exitCode, 1);
  assert.equal(retries, 4);
  assert.equal(read(oldOutput), "Previous translation");
  assert.equal(readCache()[changed], hash("Previous article"));
  assert.equal(readCache()[added], hash(read(added)));
  assert.equal(readCache()["blog/en/skip.md"], undefined);
  assert.equal(readCache()["blog/en/deleted.md"], undefined);
  assert.ok(!fs.existsSync("localization/blog/zh/deleted.json"));
  assert.match(read("output"), /ready=true/);

  process.exitCode = 0;
  fs.writeFileSync(changed, "Another revision");
  fs.writeFileSync(home, '{"label":"Welcome"}');
  const before = calls;
  await import("./translate.js?recover");
  assert.equal(process.exitCode, 0);
  assert.equal(calls - before, 24);
  assert.match(read(oldOutput), /Translated/);
  assert.equal(readCache()[changed], hash(read(changed)));
  assert.equal(readCache()[home], hash(read(home)));

  const after = calls;
  await import("./translate.js?unchanged");
  assert.equal(calls, after);
  fs.writeFileSync(changed, "Needs valid output");
  const previous = readCache()[changed];
  for (const finish_reason of ["length", "stop"]) {
    process.exitCode = 0;
    axios.defaults.adapter = async () => ({
      data: { choices: [{ finish_reason, message: { content: finish_reason === "length" ? "partial" : "" } }] },
    });
    await import(`./translate.js?${finish_reason}`);
    assert.equal(process.exitCode, 1);
    assert.equal(readCache()[changed], previous);
    assert.match(read(oldOutput), /Translated/);
  }
  process.exitCode = 0;
  fs.writeFileSync("tools/cache.json", JSON.stringify({ [home]: "2026-12-09" }));
  await assert.rejects(import("./translate.js?legacy"), /Invalid translation cache/);
  assert.equal(calls, after);
});

test("split timed-out HTML at block boundaries without repeating completed chunks", async (t) => {
  const { renderBlog } = await import("./translate-content.js");
  const adapter = axios.defaults.adapter;
  t.after(() => { axios.defaults.adapter = adapter; });

  const paragraphs = Array.from({ length: 8 }, (_, i) => `part-${i} ${"x".repeat(1300)}`);
  const entry = { file: "blog/en/long.md", data: {}, content: paragraphs.join("\n\n") };
  const calls = [];
  axios.defaults.adapter = async (request) => {
    const html = JSON.parse(request.data).messages[1].content;
    calls.push(html);
    if (calls.length === 1) {
      throw Object.assign(new Error("timeout"), { code: "ECONNABORTED" });
    }
    if (html.includes("part-4") && html.length > 3000) {
      throw Object.assign(new Error("gateway timeout"), { response: { status: 504 } });
    }
    return { data: { choices: [{ message: { content: html } }] } };
  };

  const result = await renderBlog(entry, "de");
  assert.ok(calls.every((html) => html.length <= 6000));
  assert.ok(calls[1].length < calls[0].length);
  assert.equal(calls.filter((html) => html.includes("part-0")).length, 2);
  assert.equal(new Set(calls).size, calls.length);
  assert.deepEqual(
    result.wholeContent.match(/<p>.*?<\/p>/g),
    paragraphs.map((text) => `<p>${text}</p>`)
  );
});

test("smaller chunks inherit the retry limit on persistent timeouts", async (t) => {
  const { translateWithRetry } = await import("./translate-content.js");
  const adapter = axios.defaults.adapter;
  t.after(() => { axios.defaults.adapter = adapter; });

  const sizes = [];
  axios.defaults.adapter = async (request) => {
    sizes.push(JSON.parse(request.data).messages[1].content.length);
    throw Object.assign(new Error("timeout"), { response: { status: 408 } });
  };

  const html = `<p>${"a".repeat(300)}</p>`.repeat(16);
  await assert.rejects(translateWithRetry(html, "zh", { html: true }), /timeout/);
  assert.deepEqual(sizes, [16, 8, 4, 2].map((blocks) => blocks * 307));
});
