import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("../../frontend/node_modules/@playwright/test");

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const GUIDES = [
  {
    lang: "en",
    input: path.join(__dirname, "rallies-tester-guide-en.md"),
    output: path.join(__dirname, "rallies-tester-guide-en.pdf"),
    headerLabel: "Rallies V1 — Tester Guide & Feedback Playbook",
    pageLabel: "Page",
    ofLabel: "of",
    badgeText: "TESTER PLAYBOOK · V1"
  },
  {
    lang: "pt-BR",
    input: path.join(__dirname, "rallies-tester-guide-pt-BR.md"),
    output: path.join(__dirname, "rallies-tester-guide-pt-BR.pdf"),
    headerLabel: "Rallies V1 — Guia de Testes e Feedback",
    pageLabel: "Página",
    ofLabel: "de",
    badgeText: "GUIA DE TESTES · V1"
  }
];

function escapeHtml(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatInline(text) {
  let html = escapeHtml(text);

  // Markdown links [label](url)
  html = html.replace(
    /\[([^\]]+)\]\(((?:https?:\/\/|mailto:)[^\s)]+)\)/g,
    '<a href="$2">$1</a>'
  );

  // Inline code spans (protect contents from bold/italic formatting)
  const codeTokens = [];
  html = html.replace(/`([^`]+)`/g, (_match, code) => {
    const token = `@@CODE_${codeTokens.length}@@`;
    const isPlaceholder = /^\[(INSERT|INSIRA)/.test(code);
    codeTokens.push(
      isPlaceholder
        ? `<span class="placeholder-pill">${code}</span>`
        : `<code>${code}</code>`
    );
    return token;
  });

  // Bold and italic
  html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/\*([^*]+)\*/g, "<em>$1</em>");

  // Restore code tokens
  html = html.replace(/@@CODE_(\d+)@@/g, (_match, index) => codeTokens[Number(index)]);

  return html;
}

function classifyBlockquote(lines) {
  const joined = lines.join(" ");
  if (/Think & Reflect|Reflita e Anote/i.test(joined)) {
    return "callout-reflect";
  }
  if (/Test Mode|Modo de Teste/i.test(joined)) {
    return "callout-warning";
  }
  return "callout-info";
}

function renderListItems(items) {
  const out = [];
  let i = 0;

  while (i < items.length) {
    const item = items[i];
    const nested = [];
    let j = i + 1;
    while (j < items.length && items[j].indent > item.indent) {
      nested.push(items[j]);
      j += 1;
    }

    const nestedHtml =
      nested.length > 0
        ? `<${nested[0].ordered ? "ol" : "ul"} class="${
            nested.some((n) => n.isCheck) ? "checklist nested" : "std-list nested"
          }">${renderListItems(nested)}</${nested[0].ordered ? "ol" : "ul"}>`
        : "";

    if (item.isCheck) {
      out.push(
        `<li class="check-item"><span class="checkbox-box" aria-hidden="true"></span><span class="check-text">${formatInline(
          item.text
        )}${nestedHtml}</span></li>`
      );
    } else {
      out.push(`<li>${formatInline(item.text)}${nestedHtml}</li>`);
    }

    i = j;
  }

  return out.join("\n");
}

function parseMarkdownToHtml(markdown, meta) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let i = 0;
  let coverRendered = false;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed === "") {
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^---+$/.test(trimmed)) {
      blocks.push("<hr />");
      i += 1;
      continue;
    }

    // H1 -> Cover banner
    if (line.startsWith("# ") && !coverRendered) {
      coverRendered = true;
      const title = line.slice(2).trim();
      blocks.push(`
        <header class="cover-banner">
          <div class="cover-top-row">
            <span class="brand-pill">RALLIES</span>
            <span class="version-pill">${escapeHtml(meta.badgeText)}</span>
          </div>
          <h1>${formatInline(title)}</h1>
        </header>
      `);
      i += 1;
      continue;
    }

    // H2
    if (line.startsWith("## ")) {
      const heading = line.slice(3).trim();
      const missionMatch = heading.match(/^(Mission \d+|Missão \d+)\s*[—–-]\s*(.+)$/);
      if (missionMatch) {
        blocks.push(
          `<h2 class="mission-heading"><span class="mission-badge">${escapeHtml(
            missionMatch[1]
          )}</span><span>${formatInline(missionMatch[2])}</span></h2>`
        );
      } else {
        blocks.push(`<h2>${formatInline(heading)}</h2>`);
      }
      i += 1;
      continue;
    }

    // H3
    if (line.startsWith("### ")) {
      blocks.push(`<h3>${formatInline(line.slice(4).trim())}</h3>`);
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith(">")) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i += 1;
      }

      const variant = classifyBlockquote(quoteLines);
      const quoteInner = [];
      let listBuf = [];

      const flushQuoteList = () => {
        if (listBuf.length === 0) return;
        quoteInner.push(`<ul class="quote-list">${listBuf.map((l) => `<li>${formatInline(l)}</li>`).join("")}</ul>`);
        listBuf = [];
      };

      for (const ql of quoteLines) {
        if (ql === "") {
          flushQuoteList();
          continue;
        }
        if (/^-\s+/.test(ql)) {
          listBuf.push(ql.replace(/^-\s+/, ""));
        } else {
          flushQuoteList();
          const isTitle = /^\*\*(.+)\*\*$/.test(ql.trim());
          quoteInner.push(
            isTitle
              ? `<p class="callout-title">${formatInline(ql)}</p>`
              : `<p>${formatInline(ql)}</p>`
          );
        }
      }
      flushQuoteList();

      blocks.push(`<aside class="callout ${variant}">${quoteInner.join("\n")}</aside>`);
      continue;
    }

    // Markdown table
    if (trimmed.startsWith("|") && i + 1 < lines.length && /^\|[\s:-]+\|/.test(lines[i + 1].trim())) {
      const parseRow = (rowLine) =>
        rowLine
          .trim()
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((cell) => cell.trim());

      const headers = parseRow(line);
      i += 2; // skip header & separator
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        rows.push(parseRow(lines[i]));
        i += 1;
      }

      blocks.push(`
        <table>
          <thead>
            <tr>${headers.map((h) => `<th>${formatInline(h)}</th>`).join("")}</tr>
          </thead>
          <tbody>
            ${rows
              .map(
                (row) =>
                  `<tr>${row.map((cell) => `<td>${formatInline(cell)}</td>`).join("")}</tr>`
              )
              .join("\n")}
          </tbody>
        </table>
      `);
      continue;
    }

    // Lists (unordered, checklist, or ordered)
    const listLineMatch = line.match(/^(\s*)(-\s+\[\s\]\s+|-\s+|\d+\.\s+)(.+)$/);
    if (listLineMatch) {
      const items = [];
      while (i < lines.length) {
        const current = lines[i];
        const m = current.match(/^(\s*)(-\s+\[\s\]\s+|-\s+|\d+\.\s+)(.+)$/);
        if (!m) break;
        const indent = m[1].length;
        const marker = m[2];
        const text = m[3].trim();
        items.push({
          indent,
          isCheck: marker.includes("[ ]"),
          ordered: /^\d+\./.test(marker),
          text
        });
        i += 1;
      }

      const topOrdered = items[0].ordered;
      const hasCheck = items.some((it) => it.isCheck);
      blocks.push(
        `<${topOrdered ? "ol" : "ul"} class="${
          hasCheck ? "checklist" : "std-list"
        }">${renderListItems(items)}</${topOrdered ? "ol" : "ul"}>`
      );
      continue;
    }

    // Paragraph (collect consecutive non-special lines)
    const paraLines = [];
    while (i < lines.length) {
      const curr = lines[i];
      const currTrim = curr.trim();
      if (
        currTrim === "" ||
        /^---+$/.test(currTrim) ||
        /^#{1,3}\s+/.test(curr) ||
        currTrim.startsWith(">") ||
        currTrim.startsWith("|") ||
        /^(\s*)(-\s+\[\s\]\s+|-\s+|\d+\.\s+)/.test(curr)
      ) {
        break;
      }
      paraLines.push(currTrim);
      i += 1;
    }

    const paraJoined = paraLines.join(" ");
    const isMetaLine = /^(\*\*Estimated time:|\*\*Tempo estimado:)/.test(paraJoined);
    blocks.push(
      `<p class="${isMetaLine ? "mission-meta" : ""}">${formatInline(paraJoined)}</p>`
    );
  }

  return blocks.join("\n");
}

function buildFullHtmlDocument(bodyHtml, meta) {
  return `<!DOCTYPE html>
<html lang="${escapeHtml(meta.lang)}">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(meta.headerLabel)}</title>
  <style>
    @page {
      size: A4;
      margin: 18mm 15mm 18mm 15mm;
    }

    * {
      box-sizing: border-box;
    }

    body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #18181b;
      font-family: "Inter", "Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, sans-serif;
      font-size: 10.25pt;
      line-height: 1.5;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .cover-banner {
      background: linear-gradient(135deg, #09090b 0%, #18181b 100%);
      color: #fafafa;
      padding: 20px 22px;
      border-radius: 12px;
      border-bottom: 3px solid #3b82f6;
      margin-bottom: 16px;
      break-inside: avoid;
    }

    .cover-top-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 10px;
    }

    .brand-pill {
      display: inline-block;
      background: rgba(59, 130, 246, 0.16);
      color: #60a5fa;
      border: 1px solid rgba(59, 130, 246, 0.4);
      border-radius: 6px;
      padding: 3px 10px;
      font-size: 9pt;
      font-weight: 800;
      letter-spacing: 0.1em;
    }

    .version-pill {
      font-size: 8pt;
      font-weight: 600;
      letter-spacing: 0.08em;
      color: #a1a1aa;
    }

    .cover-banner h1 {
      margin: 0;
      font-size: 18pt;
      line-height: 1.25;
      font-weight: 700;
      color: #ffffff;
    }

    h2 {
      margin: 20px 0 8px 0;
      padding-bottom: 5px;
      border-bottom: 1.5px solid #e4e4e7;
      font-size: 13pt;
      font-weight: 700;
      color: #09090b;
      break-after: avoid;
      page-break-after: avoid;
    }

    h2.mission-heading {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 22px;
      border-bottom: 2px solid #dbeafe;
    }

    .mission-badge {
      display: inline-block;
      background: #3b82f6;
      color: #ffffff;
      font-size: 8.5pt;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      padding: 2px 8px;
      border-radius: 999px;
    }

    h3 {
      margin: 14px 0 6px 0;
      font-size: 11pt;
      font-weight: 600;
      color: #18181b;
      break-after: avoid;
      page-break-after: avoid;
    }

    p {
      margin: 0 0 8px 0;
      orphans: 3;
      widows: 3;
    }

    p:has(+ ol),
    p:has(+ ul) {
      break-after: avoid;
      page-break-after: avoid;
    }

    p.mission-meta {
      display: block;
      width: fit-content;
      background: #f4f4f5;
      border: 1px solid #e4e4e7;
      border-radius: 6px;
      padding: 3px 10px;
      font-size: 9pt;
      color: #3f3f46;
      margin-bottom: 10px;
      break-after: avoid;
      page-break-after: avoid;
    }

    hr {
      border: none;
      border-top: 1px solid #e4e4e7;
      margin: 14px 0;
    }

    code {
      background: #f4f4f5;
      border: 1px solid #e4e4e7;
      border-radius: 4px;
      padding: 1px 5px;
      font-family: "Cascadia Mono", "Consolas", monospace;
      font-size: 8.8pt;
      color: #1d4ed8;
    }

    .placeholder-pill {
      display: inline-block;
      background: #fef3c7;
      border: 1px dashed #d97706;
      border-radius: 4px;
      padding: 1px 6px;
      font-family: "Cascadia Mono", "Consolas", monospace;
      font-size: 8.5pt;
      font-weight: 600;
      color: #92400e;
    }

    a {
      color: #2563eb;
      text-decoration: underline;
    }

    ul.std-list,
    ol.std-list {
      margin: 4px 0 10px 0;
      padding-left: 20px;
    }

    ul.std-list li,
    ol.std-list li {
      margin-bottom: 5px;
      break-inside: avoid;
    }

    ul.checklist {
      list-style: none;
      margin: 6px 0 10px 0;
      padding-left: 0;
    }

    ul.checklist.nested,
    ul.std-list.nested {
      margin-top: 5px;
      margin-bottom: 2px;
      padding-left: 22px;
    }

    li.check-item {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      margin-bottom: 6px;
      break-inside: avoid;
    }

    .checkbox-box {
      width: 13px;
      height: 13px;
      min-width: 13px;
      margin-top: 3px;
      border: 1.5px solid #3b82f6;
      border-radius: 3px;
      background: #ffffff;
      display: inline-block;
    }

    .check-text {
      flex: 1;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      margin: 10px 0 14px 0;
      font-size: 9.4pt;
      border-radius: 8px;
      overflow: hidden;
      border: 1px solid #e4e4e7;
      break-inside: avoid;
    }

    thead {
      background: #18181b;
      color: #fafafa;
    }

    th {
      text-align: left;
      padding: 7px 10px;
      font-weight: 600;
      font-size: 9pt;
    }

    td {
      padding: 7px 10px;
      border-top: 1px solid #e4e4e7;
      vertical-align: top;
    }

    tbody tr:nth-child(even) {
      background: #fafafa;
    }

    .callout {
      border-radius: 8px;
      padding: 10px 13px;
      margin: 10px 0 14px 0;
      border-left: 4px solid #3b82f6;
      background: #eff6ff;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .callout-reflect {
      border-left-color: #10b981;
      background: #ecfdf5;
    }

    .callout-warning {
      border-left-color: #f59e0b;
      background: #fffbeb;
    }

    .callout-title {
      font-weight: 700;
      margin-bottom: 5px;
      color: #09090b;
    }

    .callout-reflect .callout-title {
      color: #065f46;
    }

    .callout-warning .callout-title {
      color: #92400e;
    }

    .callout-info .callout-title {
      color: #1e40af;
    }

    .callout p:last-child,
    .callout ul:last-child {
      margin-bottom: 0;
    }

    .quote-list {
      margin: 4px 0 0 0;
      padding-left: 18px;
    }

    .quote-list li {
      margin-bottom: 4px;
    }
  </style>
</head>
<body>
  ${bodyHtml}
</body>
</html>`;
}

async function generatePdfs() {
  const browser = await chromium.launch({ headless: true });

  try {
    for (const guide of GUIDES) {
      const markdown = fs.readFileSync(guide.input, "utf8");
      const bodyHtml = parseMarkdownToHtml(markdown, guide);
      const fullHtml = buildFullHtmlDocument(bodyHtml, guide);

      const page = await browser.newPage();
      await page.setContent(fullHtml, { waitUntil: "load" });

      await page.pdf({
        path: guide.output,
        format: "A4",
        printBackground: true,
        margin: {
          top: "18mm",
          right: "15mm",
          bottom: "18mm",
          left: "15mm"
        },
        displayHeaderFooter: true,
        headerTemplate: `
          <div style="width:100%; font-family:Inter,'Segoe UI',sans-serif; font-size:7.5pt; color:#71717a; padding:0 15mm; display:flex; justify-content:space-between; align-items:center;">
            <span style="font-weight:700; color:#3b82f6;">RALLIES</span>
            <span>${escapeHtml(guide.headerLabel)}</span>
          </div>
        `,
        footerTemplate: `
          <div style="width:100%; font-family:Inter,'Segoe UI',sans-serif; font-size:7.5pt; color:#71717a; padding:0 15mm; display:flex; justify-content:space-between; align-items:center;">
            <span>dev.playrallies.com</span>
            <span>${escapeHtml(guide.pageLabel)} <span class="pageNumber"></span> ${escapeHtml(
              guide.ofLabel
            )} <span class="totalPages"></span></span>
          </div>
        `
      });

      await page.close();
      const stats = fs.statSync(guide.output);
      console.log(`Generated ${path.basename(guide.output)} (${Math.round(stats.size / 1024)} KB)`);
    }
  } finally {
    await browser.close();
  }
}

await generatePdfs();
