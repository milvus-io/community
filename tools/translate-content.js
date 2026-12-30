import fs from "fs";
import { setTimeout as sleep } from "node:timers/promises";
import matter from "gray-matter";
import { JSDOM } from "jsdom";
import { mkdir, translateText, remarkableToHtml, extractText } from "./utils.js";

const sourceLang = "en";
const CHUNK_CHARS = Number(process.env.CHUNK_CHARS || 16000);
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
    if (current && current.length + piece.length > maxChars) {
      chunks.push(current);
      current = "";
    }
    current += piece;
  }
  if (current.trim()) chunks.push(current);
  return chunks.length > 0 ? chunks : [html];
}

export async function translateWithRetry(text, lang) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await translateText(text, sourceLang, lang.toUpperCase());
    } catch (error) {
      const status = error.response?.status;
      const retryable =
        status === 408 ||
        status === 429 ||
        status >= 500 ||
        ["ECONNABORTED", "ETIMEDOUT", "ECONNRESET", "EAI_AGAIN"].includes(error.code);
      if (!retryable || attempt === 3) throw error;
      await sleep(2000 * (attempt + 1));
    }
  }
}

async function translateHtml(html, lang, maxChars = CHUNK_CHARS) {
  const out = [];
  for (const chunk of chunkHtml(html, maxChars)) {
    try {
      out.push(await translateWithRetry(chunk, lang));
    } catch (error) {
      if (!/truncated/i.test(error.message) || chunk.length <= 800) throw error;
      const limit = Math.max(800, Math.floor(chunk.length / 2));
      if (chunkHtml(chunk, limit).length < 2) throw error;
      out.push(await translateHtml(chunk, lang, limit));
    }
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
