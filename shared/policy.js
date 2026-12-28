export function policyBlocks(text, skipTitle = false) {
  const blocks = text
    .trim()
    .replace(/\r\n?/g, "\n")
    .split(/\n[ \t]*\n/)
    .filter(Boolean);
  if (skipTitle && /^# /.test(blocks[0] || "")) blocks.shift();
  return blocks.map((block) => {
    const heading = block.match(/^(#{1,6}) (.+)$/);
    if (heading)
      return {
        type: "heading",
        level: Math.max(2, Math.min(heading[1].length, 6)),
        text: heading[2],
      };
    const lines = block.split("\n");
    if (lines.every((line) => /^[-*] /.test(line)))
      return { type: "list", items: lines.map((line) => line.slice(2)) };
    return { type: "paragraph", text: block };
  });
}
export function policyInline(text) {
  const pattern = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^\s)]+)\)/g;
  const parts = [];
  let start = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > start)
      parts.push({ type: "text", text: text.slice(start, match.index) });
    if (match[1]) parts.push({ type: "strong", text: match[1] });
    else {
      let safe = false;
      try {
        safe = ["https:", "mailto:"].includes(new URL(match[3]).protocol);
      } catch {}
      parts.push(
        safe
          ? { type: "link", text: match[2], href: match[3] }
          : { type: "text", text: match[0] },
      );
    }
    start = match.index + match[0].length;
  }
  if (start < text.length)
    parts.push({ type: "text", text: text.slice(start) });
  return parts;
}
