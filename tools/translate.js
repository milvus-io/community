import "dotenv/config";
import fs from "fs";
import matter from "gray-matter";

import {
  getTitleFromMarkdown,
  mkdir,
  sourceHash,
  traverseDirectory,
} from "./utils.js";
import {
  ALL_TARGET_LANGS as targetLangs,
  renderBlog,
  translateWithRetry,
  writeBlog,
} from "./translate-content.js";

const BLOG_DIR = "blog/en";
const HOMEPAGE_FILE_PATH = "homepage/index.json";
const CACHE_FILE = "./tools/cache.json";

const sourceLang = "en";

const cleanupDeletedBlogs = (mdFiles, cache) => {
  const localizedBlogDir = "localization/blog";
  if (!fs.existsSync(localizedBlogDir)) return;

  // Build the set of localized .md paths expected from the current source files,
  // matching the target paths produced by renderBlog.
  const expectedFiles = new Set();
  for (let path of mdFiles) {
    for (let targetLang of targetLangs) {
      expectedFiles.add("localization/" + path.replace(sourceLang, targetLang));
    }
  }

  // Any localized markdown whose source no longer exists is an orphan:
  // remove it together with its .json sibling.
  const localizedFiles = traverseDirectory(localizedBlogDir);
  let removed = 0;
  for (let localizedPath of localizedFiles) {
    if (expectedFiles.has(localizedPath)) continue;
    fs.rmSync(localizedPath, { force: true });
    fs.rmSync(localizedPath.replace(/\.md$/, ".json"), { force: true });
    removed++;
    console.info(`-> Removed orphaned localization: ${localizedPath}`);
  }

  // Prune cache entries whose source blog file no longer exists.
  const sourceSet = new Set(mdFiles);
  for (let key of Object.keys(cache)) {
    if (key.startsWith(BLOG_DIR) && !sourceSet.has(key)) {
      delete cache[key];
    }
  }

  console.log(`--> Cleanup done: removed ${removed} orphaned localization files`);
};

// Finish all languages before replacing any translation for this source.
async function renderAll(render) {
  const results = [];
  for (let i = 0; i < targetLangs.length; i += 4) {
    const batch = await Promise.allSettled(targetLangs.slice(i, i + 4).map(render));
    const failed = batch.find((result) => result.status === "rejected");
    if (failed) throw failed.reason;
    results.push(...batch.map((result) => result.value));
  }
  return results;
}

async function renderFile(file, source) {
  if (file === HOMEPAGE_FILE_PATH) {
    const data = JSON.parse(source);
    const labels = await renderAll((lang) => translateWithRetry(data.label, lang));
    return () => labels.forEach((label, i) => {
      const path = `localization/homepage/${targetLangs[i]}/index.json`;
      mkdir(path);
      fs.writeFileSync(path, JSON.stringify({ ...data, label }, null, 2));
    });
  }

  const { data, content } = matter(source);
  const isSameTitle = getTitleFromMarkdown(content) === data.title;
  const entry = { file, data, content, isSameTitle };
  const results = await renderAll((lang) => renderBlog(entry, lang));
  return () => results.forEach(writeBlog);
}

async function main() {
  // A missing or legacy cache must not start a full paid translation run.
  const cache = JSON.parse(fs.readFileSync(CACHE_FILE, "utf8"));
  if (
    !cache[HOMEPAGE_FILE_PATH] ||
    Object.values(cache).some((hash) => !/^[a-f0-9]{64}$/.test(hash))
  ) {
    throw new Error("Invalid translation cache. Expected SHA-256 hashes.");
  }

  const mdFiles = traverseDirectory(BLOG_DIR);
  const pending = [];
  for (const file of [HOMEPAGE_FILE_PATH, ...mdFiles]) {
    const source = fs.readFileSync(file, "utf8");
    const hash = sourceHash(source);
    if (cache[file] === hash) continue;
    if (file !== HOMEPAGE_FILE_PATH && matter(source).data.deprecate) continue;
    pending.push({ file, source, hash });
    console.info("Needs translation:", file);
  }
  if (process.argv.includes("--dry-run")) return;
  if (pending.length && !process.env.CHATGPT_API_KEY) {
    throw new Error("CHATGPT_API_KEY is required for translation");
  }

  cleanupDeletedBlogs(mdFiles, cache);
  for (const { file, source, hash } of pending) {
    let save;
    try {
      save = await renderFile(file, source);
    } catch (error) {
      // Do not print Axios request headers or the source article in CI logs.
      console.error(`Failed to translate ${file}: ${error.message}`);
      process.exitCode = 1;
      if ([401, 403].includes(error.response?.status)) break;
      continue;
    }
    // A filesystem failure must stop the run before the PR step.
    save();
    cache[file] = hash;
    console.info("Translated:", file);
  }
  fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2));
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, "ready=true\n");
  }
}

await main();
