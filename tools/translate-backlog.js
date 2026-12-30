import "dotenv/config";
import fs from "fs";
import path from "path";
import matter from "gray-matter";
import { getTitleFromMarkdown, sourceHash } from "./utils.js";
import { ALL_TARGET_LANGS, renderBlog, writeBlog } from "./translate-content.js";

// Concurrent, resumable backlog translator for the Milvus blog.
//
// Usage:
//   node tools/translate-backlog.js [file ...]     # explicit source files (relative to blog/en)
//   node tools/translate-backlog.js                # auto: all files missing from cache
//
// Env:
//   CONCURRENCY=6     parallel (file, language) tasks
//   LANGS=zh,ja       restrict target languages (default: all 12)
//   CHUNK_CHARS=6000  target chars per translated HTML chunk
//   NO_CACHE=1        do not write tools/cache.json
//   REPORT_FILE=...   where to record per-file/per-language success & failure
//
// Progress is appended to the report after every task, so a crashed or killed
// run can simply be restarted and will skip everything already translated.

const BLOG_DIR = "blog/en";
const CACHE_FILE = "./tools/cache.json";
const REPORT_FILE = process.env.REPORT_FILE || "./tools/translate-report.json";
const NO_CACHE = process.env.NO_CACHE === "1";
const CONCURRENCY = Math.max(1, Number(process.env.CONCURRENCY || 6));
const sourceLang = "en";
const targetLangs = process.env.LANGS
  ? process.env.LANGS.split(",").map((s) => s.trim()).filter(Boolean)
  : ALL_TARGET_LANGS;

const readJson = (file, fallback) =>
  fs.existsSync(file)
    ? JSON.parse(fs.readFileSync(file, "utf8") || "null") || fallback
    : fallback;

const cache = readJson(CACHE_FILE, {});
const report = readJson(REPORT_FILE, { succeeded: [], failed: [] });
report.succeeded ||= [];
report.failed = []; // retry all previous failures on each run
const succeeded = new Map(
  report.succeeded.map((r) => [`${r.file}||${r.lang}`, r.hash])
);

const saveReport = () => {
  report.generatedAt = new Date().toISOString();
  fs.writeFileSync(REPORT_FILE, JSON.stringify(report, null, 2), "utf8");
};

// ---- target selection ----------------------------------------------------
function resolveTargets(args) {
  if (args.length > 0) {
    return args.map((a) => (a.startsWith("blog/") ? a : path.join(BLOG_DIR, a)));
  }
  const walk = (d) =>
    fs.readdirSync(d).flatMap((f) => {
      const p = path.join(d, f);
      return fs.statSync(p).isDirectory() ? walk(p) : p.endsWith(".md") ? [p] : [];
    });
  return walk(BLOG_DIR).filter((f) => !cache[f]);
}

const args = process.argv.slice(2);
const targets = resolveTargets(args).filter((f) => fs.existsSync(f));

// Pre-parse each source file once.
const entries = [];
for (const file of targets) {
  const source = fs.readFileSync(file, "utf8");
  const { data = {}, content } = matter(source);
  if (data.deprecate) {
    console.info(`-> Skip deprecated: ${file}`);
    continue;
  }
  entries.push({
    file,
    hash: sourceHash(source),
    data,
    content,
    isSameTitle: getTitleFromMarkdown(content) === data.title,
    done: new Set(),
    failed: new Set(),
  });
}

const tasks = [];
for (const entry of entries) {
  for (const lang of targetLangs) {
    const key = `${entry.file}||${lang}`;
    const targetFilePath = "localization/" + entry.file.replace(sourceLang, lang);
    if (
      succeeded.get(key) === entry.hash &&
      fs.existsSync(targetFilePath) &&
      fs.existsSync(targetFilePath.replace(/\.md$/, ".json"))
    ) {
      entry.done.add(lang);
      continue;
    }
    tasks.push({ entry, lang });
  }
}

console.log(
  `--> ${entries.length} file(s), ${tasks.length} pending task(s), concurrency=${CONCURRENCY}`
);

const bumpCacheIfComplete = (entry) => {
  if (NO_CACHE) return;
  if (
    ALL_TARGET_LANGS.every((l) => entry.done.has(l)) &&
    entry.failed.size === 0
  ) {
    cache[entry.file] = entry.hash;
    fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2), "utf8");
  }
};

// ---- concurrency pool ----------------------------------------------------
let nextIndex = 0;
let failures = 0;
let successes = 0;

async function worker() {
  while (true) {
    const i = nextIndex++;
    if (i >= tasks.length) return;
    const { entry, lang } = tasks[i];
    try {
      const result = await renderBlog(entry, lang);
      writeBlog(result);
      entry.done.add(lang);
      report.succeeded.push({
        file: entry.file,
        lang,
        hash: entry.hash,
        targetPath: result.targetFilePath,
        translatedAt: new Date().toISOString(),
      });
      successes++;
      console.info(
        `[${successes}/${tasks.length}] OK ${lang.toUpperCase()} ${entry.file}`
      );
    } catch (error) {
      entry.failed.add(lang);
      failures++;
      report.failed.push({
        file: entry.file,
        lang,
        error: error?.message || String(error),
        httpStatus: error?.response?.status,
        failedAt: new Date().toISOString(),
      });
      console.error(
        `[FAIL] ${lang.toUpperCase()} ${entry.file}: ${error?.message || error}`
      );
    } finally {
      saveReport();
      bumpCacheIfComplete(entry);
    }
  }
}

const startedAt = Date.now();
await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
saveReport();

console.log("\n===== SUMMARY =====");
for (const entry of entries) {
  const failedLangs = targetLangs.filter((l) => entry.failed.has(l));
  const okCount = targetLangs.filter((l) => entry.done.has(l)).length;
  console.log(
    `${failedLangs.length === 0 ? "OK " : "ERR"} ${entry.file}  ` +
      `ok:${okCount}/${targetLangs.length}` +
      (failedLangs.length ? `  failed: ${failedLangs.join(",")}` : "")
  );
}
console.log(
  `\nTotals: ${successes} succeeded this run, ${failures} failed this run, ` +
    `${(Date.now() - startedAt) / 60000} min`
);
console.log(`Report: ${REPORT_FILE}`);
