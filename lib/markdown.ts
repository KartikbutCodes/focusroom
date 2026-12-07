/**
 * Minimal, zero-dependency Markdown → HTML renderer for Focusroom notes.
 *
 * Supported:
 *   # Heading 1-6
 *   **bold**, *italic*, ~~strikethrough~~
 *   `inline code`, ```fenced code blocks```
 *   - / * / + unordered lists, 1. ordered lists
 *   [text](url) links  (only http/https/mailto schemes allowed)
 *   > blockquotes
 *   blank lines → paragraph breaks
 *   --- horizontal rules
 *
 * Safety strategy (no external sanitizer needed):
 *   1. The raw input is processed only as text — we never set innerHTML on
 *      arbitrary HTML from the user; we build tokens ourselves.
 *   2. All literal characters are HTML-entity-escaped before they appear in
 *      output, except for the specific markup we emit ourselves.
 *   3. Link hrefs are validated against an allowlist of safe URL schemes.
 *   4. No JavaScript-eval, no setAttribute with arbitrary values.
 */

/** Escapes &, <, >, ", ' to prevent injecting HTML. */
function esc(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Only allow safe link schemes. */
function safeHref(raw: string): string {
  const trimmed = raw.trim();
  if (/^(https?|mailto):/i.test(trimmed)) {
    return esc(trimmed);
  }
  return "#";
}

/** Renders inline markup: bold, italic, strikethrough, code, links. */
function renderInline(text: string): string {
  // Escape first so user-typed HTML is inert.
  let s = esc(text);

  // Inline code (backtick) — must come before bold/italic so code content
  // is not further processed.
  s = s.replace(/`([^`]+)`/g, "<code>$1</code>");

  // Bold: **…** or __…__
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/__([^_]+)__/g, "<strong>$1</strong>");

  // Italic: *…* or _…_  (but not inside words to avoid false positives)
  s = s.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  s = s.replace(/(?<![a-zA-Z])_([^_]+)_(?![a-zA-Z])/g, "<em>$1</em>");

  // Strikethrough: ~~…~~
  s = s.replace(/~~([^~]+)~~/g, "<del>$1</del>");

  // Links: [text](url) — text was already escaped, href is validated.
  // Images (![alt](url)) must render as plain text, never <img> or <a>.
  s = s.replace(
    /(!?)\[([^\]]+)\]\(([^)]+)\)/g,
    (fullMatch, bang, linkText, href) => {
      if (bang === "!") return fullMatch;
      return `<a href="${safeHref(href)}" target="_blank" rel="noopener noreferrer">${linkText}</a>`;
    },
  );

  return s;
}

type Block =
  | { type: "h"; level: 1 | 2 | 3 | 4 | 5 | 6; text: string }
  | { type: "hr" }
  | { type: "fence"; lang: string; code: string }
  | { type: "blockquote"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "p"; text: string }
  | { type: "blank" };

/** Tokenises the source into block-level tokens. */
function tokenise(source: string): Block[] {
  const lines = source.split("\n");
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block ```lang
    if (/^```/.test(line)) {
      const lang = line.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !/^```/.test(lines[i])) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1; // skip closing ```
      blocks.push({ type: "fence", lang, code: codeLines.join("\n") });
      continue;
    }

    // Heading
    const hMatch = /^(#{1,6})\s+(.+)/.exec(line);
    if (hMatch) {
      blocks.push({
        type: "h",
        level: hMatch[1].length as 1 | 2 | 3 | 4 | 5 | 6,
        text: hMatch[2],
      });
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^(\*{3,}|-{3,}|_{3,})$/.test(line.trim())) {
      blocks.push({ type: "hr" });
      i += 1;
      continue;
    }

    // Blockquote
    if (/^>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^>\s?/, ""));
        i += 1;
      }
      blocks.push({ type: "blockquote", text: quoteLines.join(" ") });
      continue;
    }

    // Unordered list
    if (/^[-*+]\s/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s/.test(lines[i])) {
        items.push(lines[i].replace(/^[-*+]\s/, ""));
        i += 1;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s/.test(lines[i])) {
        items.push(lines[i].replace(/^\d+\.\s/, ""));
        i += 1;
      }
      blocks.push({ type: "ol", items });
      continue;
    }

    // Blank line
    if (line.trim() === "") {
      blocks.push({ type: "blank" });
      i += 1;
      continue;
    }

    // Paragraph: collect non-blank, non-special lines.
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !/^#{1,6}\s/.test(lines[i]) &&
      !/^[-*+]\s/.test(lines[i]) &&
      !/^\d+\.\s/.test(lines[i]) &&
      !/^>\s?/.test(lines[i]) &&
      !/^```/.test(lines[i]) &&
      !/^(\*{3,}|-{3,}|_{3,})$/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i]);
      i += 1;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: "p", text: paraLines.join(" ") });
    }
  }

  return blocks;
}

/** Renders a list of block tokens to an HTML string. */
function renderBlocks(blocks: Block[]): string {
  const parts: string[] = [];

  // Collapse consecutive blank lines to avoid extra spacing.
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    if (!block) continue;

    switch (block.type) {
      case "blank":
        break;

      case "h": {
        const tag = `h${block.level}`;
        parts.push(`<${tag}>${renderInline(block.text)}</${tag}>`);
        break;
      }

      case "hr":
        parts.push("<hr>");
        break;

      case "fence":
        parts.push(
          `<pre><code class="language-${esc(block.lang || "text")}">${esc(block.code)}</code></pre>`,
        );
        break;

      case "blockquote":
        parts.push(`<blockquote><p>${renderInline(block.text)}</p></blockquote>`);
        break;

      case "ul":
        parts.push(
          `<ul>${block.items.map((item) => `<li>${renderInline(item)}</li>`).join("")}</ul>`,
        );
        break;

      case "ol":
        parts.push(
          `<ol>${block.items.map((item) => `<li>${renderInline(item)}</li>`).join("")}</ol>`,
        );
        break;

      case "p":
        parts.push(`<p>${renderInline(block.text)}</p>`);
        break;
    }
  }

  return parts.join("\n");
}

/**
 * Converts Markdown source to a safe HTML string.
 * No `<script>`, `<iframe>`, `on*` attributes, or `javascript:` hrefs
 * can appear in the output because every user-supplied string goes through
 * `esc()` before entering the HTML, and link hrefs are scheme-validated.
 */
export function renderMarkdown(source: string): string {
  if (!source.trim()) return "";
  const blocks = tokenise(source);
  return renderBlocks(blocks);
}
