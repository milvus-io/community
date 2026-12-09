import "dotenv/config";
import fs from "fs";
import path from "path";
import matter from "gray-matter";
import { JSDOM } from "jsdom";

import {
  mkdir,
  translateText,
  getTitleFromMarkdown,
  remarkableToHtml,
  extractText,
} from "./utils.js";

// Concurrent, resumable backlog translator for the Milvus blog.
//
// Usage:
//   node tools/translate-backlog.js [file ...]     # explicit source files (relative to blog/en)
//   node tools/translate-backlog.js                # auto: all files missing from cache
//
// Env:
//   CONCURRENCY=6     parallel (file, language) tasks
//   LANGS=zh,ja       restrict target languages (default: all 12)
//   CHUNK_CHARS=16000 max chars per translated HTML chunk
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
const CHUNK_CHARS = Number(process.env.CHUNK_CHARS || 16000);

const sourceLang = "en";
const ALL_TARGET_LANGS = [
  "zh",
  "zh-hant",
  "ja",
  "ko",
  "fr",
  "de",
  "it",
  "pt",
  "es",
  "ru",
  "id",
  "ar",
];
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
const succeededSet = new Set(report.succeeded.map((r) => `${r.file}||${r.lang}`));

let dirty = false;
const saveReport = () => {
  report.generatedAt = new Date().toISOString();
  fs.writeFileSync(REPORT_FILE, JSON.stringify(report, null, 2), "utf8");
};

// ---- HTML chunking -------------------------------------------------------
// Translate large documents in pieces of complete top-level block elements.
// A single oversized request makes the model hit its output-token ceiling and
// silently truncate the result. If a chunk still truncates, halve and retry.
function chunkHtml(html, maxChars) {
  const dom = new JSDOM(html);
  const nodes = [...dom.window.document.body.childNodes];
  const chunks = [];
  let current = "";
  for (const node of nodes) {
    const piece =
      node.nodeType === 1 ? node.outerHTML : node.textContent || "";
    if (!piece) continue;
    if (current && current.length + piece.length > maxChars) {
      chunks.push(current);
      current = "";
    }
    current += piece;
  }
  if (current.trim()) chunks.push(current);
  return chunks.length > 0 ? chunks : [html];
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function isTransient(error) {
  const status = error?.response?.status;
  return (
    /truncated/i.test(error?.message || "") ||
    status === 408 ||
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    error?.code === "ECONNABORTED" ||
    error?.code === "ETIMEDOUT" ||
    /timeout/i.test(error?.message || "")
  );
}

async function translateChunkGuarded(chunk, lang, maxChars, attempt = 0) {
  try {
    return await translateText(chunk, sourceLang, lang.toUpperCase(), {
      maxTokens: 8192,
      throwOnTruncate: true,
    });
  } catch (error) {
    if (!isTransient(error)) throw error;

    // Truncation: the chunk is too big for the output budget -> split it.
    if (/truncated/i.test(error.message) && chunk.trim().length > 800) {
      const pieces = chunkHtml(chunk, Math.max(800, Math.floor(chunk.length / 2)));
      if (pieces.length > 1) {
        const out = [];
        for (const piece of pieces) {
          out.push(await translateChunkGuarded(piece, lang, maxChars, 0));
        }
        return out.join("");
      }
    }

    // Transient network/proxy error: back off and retry the same chunk a couple
    // of times before falling back to splitting it.
    if (attempt < 3) {
      await sleep(2000 * (attempt + 1));
      return translateChunkGuarded(chunk, lang, maxChars, attempt + 1);
    }
    if (chunk.trim().length > 1600) {
      const pieces = chunkHtml(chunk, Math.max(800, Math.floor(chunk.length / 2)));
      if (pieces.length > 1) {
        const out = [];
        for (const piece of pieces) {
          out.push(await translateChunkGuarded(piece, lang, maxChars, 0));
        }
        return out.join("");
      }
    }
    throw error;
  }
}

async function translateHtml(html, lang) {
  const chunks = chunkHtml(html, CHUNK_CHARS);
  const out = [];
  for (const chunk of chunks) {
    out.push(await translateChunkGuarded(chunk, lang, CHUNK_CHARS));
  }
  return out.join("");
}

async function translateSmall(text, lang, maxTokens, attempt = 0) {
  try {
    return await translateText(text, sourceLang, lang.toUpperCase(), {
      maxTokens: Math.max(maxTokens, 4096),
      throwOnTruncate: true,
    });
  } catch (error) {
    const retryable = isTransient(error) || /truncated/i.test(error.message);
    if (retryable && attempt < 4) {
      await sleep(2000 * (attempt + 1));
      return translateSmall(text, lang, maxTokens, attempt + 1);
    }
    throw error;
  }
}

// ---- one (file, language) task ------------------------------------------
async function translateFileLang(entry, lang) {
  const { file, data, content, isSameTitle } = entry;
  const { html: htmlContent, codeList, headingContent, anchorList } =
    await remarkableToHtml({ content, lang });

  const translateContent = await translateHtml(htmlContent, lang);

  if (anchorList.length > 0) {
    anchorList.forEach((anchor) => {
      const text = extractText(anchor.href, translateContent);
      if (text) anchor.label = text;
    });
  }

  const cloneData = { ...data };
  if (data.title || data.desc) {
    if (data.title) {
      const title = await translateSmall(data.title, lang, 2048);
      if (title) {
        const translatedMdTitle = anchorList?.[0]?.label || title;
        cloneData.title = !isSameTitle ? title : translatedMdTitle;
      }
    }
    if (data.desc) {
      const desc = await translateSmall(data.desc, lang, 2048);
      if (desc) cloneData.desc = desc;
    }
  }

  const cleanedHtmlContent = translateContent.replace(/{" "}/g, "");
  const wholeContent = matter.stringify(cleanedHtmlContent, cloneData);
  const targetFilePath = "localization/" + file.replace(sourceLang, lang);

  mkdir(targetFilePath);
  fs.writeFileSync(targetFilePath, wholeContent, "utf8");
  fs.writeFileSync(
    targetFilePath.replace(/\.md$/, ".json"),
    JSON.stringify({ codeList, headingContent, anchorList }, null, 2),
    "utf8"
  );

  return targetFilePath;
}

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
  const { data = {}, content } = matter(fs.readFileSync(file, "utf8"));
  if (data.deprecate) {
    console.info(`-> Skip deprecated: ${file}`);
    continue;
  }
  entries.push({
    file,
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
    if (succeededSet.has(key) && fs.existsSync(targetFilePath)) {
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
    targetLangs.every((l) => entry.done.has(l)) &&
    entry.failed.size === 0
  ) {
    cache[entry.file] = new Date().toISOString();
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
    const key = `${entry.file}||${lang}`;
    try {
      const targetFilePath = await translateFileLang(entry, lang);
      entry.done.add(lang);
      succeededSet.add(key);
      report.succeeded.push({
        file: entry.file,
        lang,
        targetPath: targetFilePath,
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
