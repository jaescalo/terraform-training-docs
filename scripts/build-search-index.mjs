// Builds the Pagefind search index from the MDX sources in content/.
//
// Runs before `next build` (see "prebuild" in package.json) so public/_pagefind
// exists when Next/Vercel collect static files. Indexing the built HTML instead
// is unreliable on Vercel: with Next 16's adapter build, prerendered HTML is not
// written to .next/server/app, and files added to public/ after `next build`
// may not be deployed.
//
// Each page is converted to minimal HTML with heading ids produced by
// github-slugger (the same slugger Nextra uses), so search results deep-link
// to the matching heading on the real page.
import { readdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import GithubSlugger from "github-slugger";
import * as pagefind from "pagefind";

const CONTENT_DIR = "content";
const OUTPUT_DIR = "public/_pagefind";

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else if (entry.name.endsWith(".mdx")) yield full;
  }
}

function toUrl(file) {
  const rel = path.relative(CONTENT_DIR, file).replace(/\\/g, "/");
  const route = rel.replace(/\.mdx$/, "").replace(/(^|\/)index$/, "");
  return "/" + route;
}

const escapeHtml = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Reduce inline markdown/JSX to plain text.
function inlineText(line) {
  return line
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "") // images
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1") // links -> text
    .replace(/<\/?[A-Za-z][^>]*>/g, " ") // JSX/HTML tags
    .replace(/`/g, "") // inline code markers
    .replace(/\*\*(.+?)\*\*|\*(.+?)\*/g, "$1$2") // bold/italic; keep `_` (for_each, depends_on)
    .trim();
}

function mdxToHtml(source) {
  const slugger = new GithubSlugger();
  const out = [];
  let inCode = false;
  let code = [];

  for (const raw of source.split("\n")) {
    const line = raw.trimEnd();

    if (/^\s*(```|~~~)/.test(line)) {
      if (inCode) {
        out.push(`<pre>${escapeHtml(code.join("\n"))}</pre>`);
        code = [];
      }
      inCode = !inCode;
      continue;
    }
    if (inCode) {
      code.push(raw);
      continue;
    }
    if (/^\s*(import|export)\s/.test(line)) continue;

    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      const text = inlineText(heading[2]);
      // Nextra doesn't give the page's h1 an id; sub-headings get slugged ids.
      const id = level === 1 ? "" : ` id="${slugger.slug(text)}"`;
      out.push(`<h${level}${id}>${escapeHtml(text)}</h${level}>`);
      continue;
    }

    const text = inlineText(line);
    if (text) out.push(`<p>${escapeHtml(text)}</p>`);
  }
  return out.join("\n");
}

await rm(OUTPUT_DIR, { recursive: true, force: true });
const { index, errors } = await pagefind.createIndex({});
if (!index) throw new Error(`Pagefind createIndex failed: ${errors}`);

let pages = 0;
for await (const file of walk(CONTENT_DIR)) {
  const body = mdxToHtml(await readFile(file, "utf8"));
  const content = `<!doctype html><html lang="en"><body>${body}</body></html>`;
  const res = await index.addHTMLFile({ url: toUrl(file), content });
  if (res.errors.length) throw new Error(`${file}: ${res.errors.join(", ")}`);
  pages++;
}

const { errors: writeErrors } = await index.writeFiles({ outputPath: OUTPUT_DIR });
if (writeErrors.length) throw new Error(writeErrors.join(", "));
await pagefind.close();

if (pages === 0) throw new Error("No MDX pages found to index");
console.log(`Pagefind: indexed ${pages} pages into ${OUTPUT_DIR}`);
