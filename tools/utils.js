import fs from "fs";
import { createHash } from "node:crypto";
import path from "path";
import axios from "axios";
import { Milvus } from "@zilliz/toolkit";
import { JSDOM } from "jsdom";

const PATH = "/blog/";

// ChatGPT-compatible translation API config. Endpoint, key and model are all
// injected via environment variables (see .github/workflows/translate.yml).
// CHATGPT_API_URL is a base URL (e.g. https://token.zasdas.com/v1); the
// /chat/completions path is appended automatically when it's not already there.
const CHATGPT_BASE_URL = (
  process.env.CHATGPT_API_URL || "https://api.openai.com/v1"
).replace(/\/+$/, "");
const CHATGPT_API_URL = CHATGPT_BASE_URL.endsWith("/chat/completions")
  ? CHATGPT_BASE_URL
  : `${CHATGPT_BASE_URL}/chat/completions`;
const CHATGPT_API_KEY = process.env.CHATGPT_API_KEY;
const CHATGPT_MODEL = process.env.CHATGPT_MODEL || "gpt-4o-mini";

const CHATGPT_HEADERS = {
  "Content-Type": "application/json",
  Authorization: `Bearer ${CHATGPT_API_KEY}`,
};

const GLOSSARY_DIR = "./tools/glossary";

// Map the DeepL-style language codes used across the pipeline to full language
// names, so the prompt is unambiguous for the model.
const LANG_NAMES = {
  EN: "English",
  ZH: "Simplified Chinese",
  "ZH-HANT": "Traditional Chinese",
  JA: "Japanese",
  KO: "Korean",
  FR: "French",
  DE: "German",
  IT: "Italian",
  PT: "Portuguese",
  ES: "Spanish",
  RU: "Russian",
  ID: "Indonesian",
  AR: "Arabic",
};

// Load a `${source}-${target}.json` glossary (if present) and render it as
// prompt guidance, keeping Milvus terminology consistent the way the DeepL
// glossary used to. Cached per language pair.
const glossaryPromptCache = {};
function getGlossaryPrompt(sourceLang, targetLang) {
  const key = `${sourceLang.toLowerCase()}-${targetLang.toLowerCase()}`;
  if (key in glossaryPromptCache) return glossaryPromptCache[key];

  const file = `${GLOSSARY_DIR}/${key}.json`;
  let prompt = "";
  if (fs.existsSync(file)) {
    try {
      const entries = JSON.parse(fs.readFileSync(file, "utf8"));
      if (Array.isArray(entries) && entries.length > 0) {
        const lines = entries
          .map((e) => `- "${e.source}" => "${e.target}"`)
          .join("\n");
        prompt = `Always translate the following terms exactly as specified (source => target):\n${lines}`;
      }
    } catch (error) {
      console.error(`Failed to read glossary ${file}:`, error);
    }
  }
  glossaryPromptCache[key] = prompt;
  return prompt;
}

// The model is instructed not to wrap output in code fences, but strip them
// defensively in case it does.
function stripCodeFence(text = "") {
  const match = text
    .trim()
    .match(/^```(?:html|markdown|md|json)?\s*\n([\s\S]*?)\n```$/);
  return match ? match[1] : text;
}

const dirCache = {};
export function mkdir(filePath) {
  const pathArr = filePath.split("/");
  let dir = pathArr[0];
  for (let i = 1; i < pathArr.length; i++) {
    if (!dirCache[dir] && !fs.existsSync(dir)) {
      dirCache[dir] = true;
      fs.mkdirSync(dir);
    }
    dir = path.join(dir, pathArr[i]);
  }
}

// Translate a single string via the ChatGPT API. The content is HTML (produced
// by md2html), so the model is told to preserve tags and only translate text.
export async function translateText(text, sourceLang, targetLang) {
  // Nothing to translate for empty / whitespace-only strings.
  if (!text || !text.trim()) return text;

  const maxTokens = 8192;

  const sourceName = LANG_NAMES[sourceLang.toUpperCase()] || sourceLang;
  const targetName = LANG_NAMES[targetLang.toUpperCase()] || targetLang;
  const glossaryPrompt = getGlossaryPrompt(sourceLang, targetLang);

  const systemPrompt = [
    `You are a professional translator for technical blog articles about the Milvus vector database.`,
    `Translate the content the user provides from ${sourceName} into ${targetName}.`,
    `Rules:`,
    `- The content is HTML. Preserve every HTML tag, attribute and the overall structure exactly; only translate the human-readable text.`,
    `- Do NOT translate or alter code, URLs, HTML entities, or the contents of <code> and <pre> blocks.`,
    `- Keep all placeholders and surrounding whitespace intact.`,
    `- Return ONLY the translated content, with no explanation and without wrapping it in Markdown code fences.`,
    glossaryPrompt,
  ]
    .filter(Boolean)
    .join("\n");

  const res = await axios.post(
    CHATGPT_API_URL,
    {
      model: CHATGPT_MODEL,
      temperature: 0,
      max_tokens: maxTokens,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: text },
      ],
    },
    { headers: CHATGPT_HEADERS, timeout: 120000 }
  );

  const choice = res.data?.choices?.[0];
  if (choice?.finish_reason === "length") {
    throw new Error(
      `Translation truncated: hit max_tokens (${maxTokens}). Reduce chunk size.`
    );
  }

  const content = stripCodeFence(choice?.message?.content ?? "");
  if (!content || (choice.finish_reason && choice.finish_reason !== "stop")) {
    throw new Error("Empty or incomplete translation");
  }
  return content;
}

export function sourceHash(source) {
  return createHash("sha256").update(source).digest("hex");
}

export function traverseDirectory(dirPath, fileList = []) {
  const files = fs.readdirSync(dirPath);

  files.forEach((file) => {
    const filePath = path.join(dirPath, file);
    const stats = fs.statSync(filePath);

    if (stats.isDirectory()) {
      traverseDirectory(filePath, fileList);
    } else if (stats.isFile() && path.extname(file) === ".md") {
      fileList.push(filePath);
    }
  });

  return fileList;
}

export const getTitleFromMarkdown = (markdown) => {
  const headingRegex = /^#\s+(.*)$/m;
  const match = headingRegex.exec(markdown);
  return match ? match[1] : null;
};

/**
 * Renders the documentation HTML.
 *
 * @param {Object} options - The options for rendering the documentation.
 * @param {string} [options.lang="en"] - The language of the documentation.
 * @param {string} [options.content=""] - The content to be converted to HTML.
 * @returns {Object} The HTML tree generated from the markdown content.
 */
export const remarkableToHtml = async (
  options = { lang: "en", content: "" }
) => {
  const { lang, content } = options;
  const path = lang === "en" ? PATH : PATH + lang + "/";
  const { tree, codeList, headingContent, anchorList } = Milvus.md2html(
    content,
    {
      showAnchor: true,
      useLatex: true,
      path,
      version: "blog",
    }
  );

  return {
    html: tree,
    codeList,
    headingContent,
    anchorList,
  };
};

export const extractText = (id = "", htmlString = "") => {
  const dom = new JSDOM(htmlString);
  const document = dom.window.document;

  const targetElement = document.getElementById(id);

  if (!targetElement) {
    console.log(`No element found with id "${id}"`);
    return;
  }

  return targetElement.textContent.trim();
};
