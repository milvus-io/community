import fs from "fs";
import { setTimeout as sleep } from "node:timers/promises";
import matter from "gray-matter";
import { JSDOM } from "jsdom";
import { mkdir, translateText, remarkableToHtml, extractText } from "./utils.js";

const sourceLang = "en";
const CHUNK_CHARS = Number(process.env.CHUNK_CHARS || 6000);
export const ALL_TARGET_LANGS = [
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

function chunkHtml(html, maxChars) {
  const dom = new JSDOM(html);
  const nodes = [...dom.window.document.body.childNodes];
  const chunks = [];
  let current = "";
  for (const node of nodes) {
    const piece =
      node.nodeType === 1 ? node.outerHTML : node.textContent || "";
    if (!piece) continue;
    if (
      current.length + piece.length > maxChars &&
      current.trim() &&
      piece.trim()
    ) {
      chunks.push(current);
      current = "";
    }
    current += piece;
  }
  if (current.trim()) chunks.push(current);
  return chunks.length > 0 ? chunks : [html];
}

export async function translateWithRetry(
  text,
  lang,
  { html = false, attempt = 0 } = {}
) {
  try {
    return await translateText(text, sourceLang, lang.toUpperCase());
  } catch (error) {
    if (attempt >= 3) throw error;
    const status = error.response?.status;
    const timeout =
      status === 408 ||
      status === 504 ||
      error.code === "ECONNABORTED" ||
      error.code === "ETIMEDOUT";
    const next = { html, attempt: attempt + 1 };

    // Split only the failed chunk. Children inherit the remaining retry budget.
    if (html && text.length > 800 && (timeout || /truncated/i.test(error.message))) {
      const parts = chunkHtml(text, Math.max(800, Math.floor(text.length / 2)));
      if (parts.length > 1) {
        const out = [];
        for (const part of parts) {
          out.push(await translateWithRetry(part, lang, next));
        }
        return out.join("");
      }
    }

    const retryable =
      timeout ||
      status === 429 ||
      status >= 500 ||
      error.code === "ECONNRESET" ||
      error.code === "EAI_AGAIN";
    if (!retryable) throw error;
    await sleep(2000 * (attempt + 1));
    return translateWithRetry(text, lang, next);
  }
}

async function translateHtml(html, lang) {
  const out = [];
  for (const chunk of chunkHtml(html, CHUNK_CHARS)) {
    out.push(await translateWithRetry(chunk, lang, { html: true }));
  }
  return out.join("");
}

export async function renderBlog(entry, lang) {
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
      const title = await translateWithRetry(data.title, lang);
      if (title) {
        const translatedMdTitle = anchorList?.[0]?.label || title;
        cloneData.title = !isSameTitle ? title : translatedMdTitle;
      }
    }
    if (data.desc) {
      const desc = await translateWithRetry(data.desc, lang);
      if (desc) cloneData.desc = desc;
    }
  }

  const cleanedHtmlContent = translateContent.replace(/{" "}/g, "");
  const wholeContent = matter.stringify(cleanedHtmlContent, cloneData);
  const targetFilePath = "localization/" + file.replace(sourceLang, lang);

  return {
    targetFilePath,
    wholeContent,
    metadata: JSON.stringify({ codeList, headingContent, anchorList }, null, 2),
  };
}

export function writeBlog({ targetFilePath, wholeContent, metadata }) {
  mkdir(targetFilePath);
  fs.writeFileSync(targetFilePath, wholeContent);
  fs.writeFileSync(targetFilePath.replace(/\.md$/, ".json"), metadata);
}
