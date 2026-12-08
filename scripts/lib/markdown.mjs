import MarkdownIt from "markdown-it";

const parser = new MarkdownIt();
parser.validateLink = () => true;

export function extractLinks(text) {
  const links = [];
  for (const token of parser.parse(text, {})) {
    for (const child of token.children ?? []) {
      const attribute = child.type === "image" ? "src" : child.type === "link_open" ? "href" : null;
      const url = attribute && child.attrGet(attribute);
      if (url) links.push(url);
    }
  }
  return links;
}

export function headings(text) {
  const used = new Set();
  const tokens = parser.parse(text.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, ""), {});
  for (let index = 0; index < tokens.length; index++) {
    if (tokens[index].type !== "heading_open") continue;
    const inline = tokens[index + 1];
    const title = inline.children.filter((token) => ["text", "code_inline", "image"].includes(token.type))
      .map((token) => token.content).join("");
    const base = title.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s+/g, "-");
    let slug = base;
    let suffix = 0;
    while (used.has(slug)) slug = `${base}-${++suffix}`;
    used.add(slug);
  }
  return used;
}

export function localTarget(target) {
  const decoded = decodeURIComponent(target);
  if (/[%][a-f0-9]{2}/i.test(decoded) || /[\\\u0000-\u001f]/.test(decoded)) throw new Error("destino codificado inválido");
  if (/^https?:/i.test(target)) {
    const url = new URL(target);
    if (!/^https?:\/\//i.test(target) || url.username || url.password) throw new Error("URL web inválida");
    return null;
  }
  if (/^mailto:/i.test(target)) return null;
  const hash = target.indexOf("#");
  const path = decodeURIComponent((hash === -1 ? target : target.slice(0, hash)).split("?", 1)[0]);
  if (/^(?:[a-z][a-z0-9+.-]*:|[/\\])/i.test(path) || path.includes(":")) throw new Error("destino precisa ser relativo ou web");
  return { path, anchor: hash === -1 ? "" : decodeURIComponent(target.slice(hash + 1)).toLowerCase() };
}
