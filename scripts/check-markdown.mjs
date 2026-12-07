import assert from "node:assert/strict";
import { renderMarkdown } from "../lib/markdown.ts";

const payloads = [
  "<script>alert(1)</script>",
  "<img src=x onerror=alert(1)>",
  "[x](javascript:alert(1))",
  "[x](data:text/html,<script>alert(1)</script>)",
  "\"><svg onload=alert(1)>",
];

for (const payload of payloads) {
  const html = renderMarkdown(payload);
  assert.ok(
    !html.includes("<script") &&
      !html.includes("<img") &&
      !html.includes("<svg") &&
      !/href=["']\s*(javascript|data):/i.test(html),
    `Payload was not rendered inertly: ${payload} -> ${html}`,
  );
  if (payload.includes("<")) {
    assert.ok(
      html.includes("&lt;"),
      `HTML brackets should be escaped: ${payload} -> ${html}`,
    );
  }
  if (payload.includes("javascript:") || payload.includes("data:text/html")) {
    assert.ok(
      html.includes('href="#"'),
      `Unsafe link scheme should neutralize to href="#": ${payload} -> ${html}`,
    );
  }
}

// Links must only allow http/https/mailto and include target="_blank" rel="noopener noreferrer"
const safeLinkHtml = renderMarkdown("[docs](https://example.com/study)");
assert.ok(
  safeLinkHtml.includes('href="https://example.com/study"') &&
    safeLinkHtml.includes('target="_blank"') &&
    safeLinkHtml.includes('rel="noopener noreferrer"'),
  `Safe link missing expected attributes: ${safeLinkHtml}`,
);

// Images must render as plain text, not <img> or <a>
const imageHtml = renderMarkdown("![diagram](https://example.com/a.png)");
assert.ok(
  !imageHtml.includes("<img") && !imageHtml.includes("<a "),
  `Markdown image should render as plain text: ${imageHtml}`,
);

console.log(
  "All markdown security checks passed (5 XSS payloads inert, safe link attributes, images as plain text).",
);
