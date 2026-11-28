// Limpeza do texto das histórias. Tudo o que entra no editor (colado do
// Google Docs, do Word, de um site, ou guardado na nuvem) passa por aqui e
// sai só com o que uma história precisa:
//   <p> parágrafo · <h3> título de cena · <hr> separador de cena (✦ ✦ ✦)
//   <ul>/<ol> com <li> (listas, um nível só)
//   <strong> negrito · <em> itálico · <u> sublinhado · <s> riscado · <br>
//   alinhamento do parágrafo: style="text-align:left|center|right|justify"
//   SÓ com { editorStyles: true } (o texto do próprio editor, ao abrir e
//   ao salvar): tamanho de um trecho <span style="font-size:Npt"> e
//   espaçamento do parágrafo style="line-height:N; margin-top:Npt;
//   margin-bottom:Npt". No que é colado isso some, senão o texto viria preso
//   nos 11 pt e no espaçamento do Docs.
// Cores, fontes, links, imagens e qualquer código somem (a fonte vale para o
// texto todo, nas configurações da história). O texto é sempre "escapado",
// então nada colado vira HTML de verdade.

// Elementos que começam um bloco novo (parágrafo).
const BLOCKS = new Set([
  "P", "DIV", "BLOCKQUOTE", "PRE", "SECTION", "ARTICLE", "HEADER", "FOOTER",
  "ASIDE", "MAIN", "DL", "DT", "DD", "TABLE", "TBODY", "THEAD", "TR",
  "TD", "TH", "FIGURE", "FIGCAPTION", "ADDRESS",
]);
const HEADINGS = new Set(["H1", "H2", "H3", "H4", "H5", "H6"]);
// Elementos ignorados com tudo o que tem dentro.
const DROP = new Set([
  "SCRIPT", "STYLE", "META", "LINK", "TITLE", "HEAD", "IFRAME", "OBJECT", "EMBED",
  "SVG", "MATH", "TEMPLATE", "NOSCRIPT", "IMG", "PICTURE", "VIDEO", "AUDIO",
  "CANVAS", "INPUT", "BUTTON", "SELECT", "TEXTAREA", "FORM",
]);
const ALIGNS = ["left", "center", "right", "justify"];
// Linha que é só um separador: "* * *", "***", "✦ ✦ ✦", "#", "~~~", "---".
const SEPARATOR = /^\s*(?:(?:[*✦•~#⁂]\s*){1,5}|[-–—]{3,})\s*$/;
// Formatação de trecho, na ordem em que as tags se aninham.
const FORMATS = [["bold", "strong"], ["italic", "em"], ["underline", "u"], ["strike", "s"]];
const PLAIN = { bold: false, italic: false, underline: false, strike: false, size: null };
const MIN_PT = 6, MAX_PT = 96;
const SPACED = new Set(["P", "DIV", "LI", "H1", "H2", "H3", "H4", "H5", "H6"]);

const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Formatação pelo nome da tag e pelo estilo. O Google Docs usa
// <span style="font-weight:700; font-style:italic; text-decoration:underline">
// e embrulha tudo num <b style="font-weight:normal">, que NÃO é negrito.
function formatOf(el, format, editorStyles) {
  let { bold, italic, underline, strike, size } = format;
  const tag = el.tagName;
  if (tag === "B" || tag === "STRONG") bold = true;
  if (tag === "I" || tag === "EM" || tag === "CITE") italic = true;
  if (tag === "U" || tag === "INS") underline = true;
  if (tag === "S" || tag === "STRIKE" || tag === "DEL") strike = true;
  const style = el.getAttribute?.("style") || "";
  const weight = style.match(/font-weight\s*:\s*([\w]+)/i)?.[1];
  if (weight) bold = /^(bold|bolder|[6-9]00)$/i.test(weight);
  const fontStyle = style.match(/font-style\s*:\s*([\w]+)/i)?.[1];
  if (fontStyle) italic = /^(italic|oblique)$/i.test(fontStyle);
  const deco = style.match(/text-decoration(?:-line)?\s*:\s*([^;]+)/i)?.[1]?.toLowerCase();
  // (links colados chegam sublinhados: o sublinhado de link não conta)
  if (deco && !el.closest?.("a")) {
    underline = deco.includes("underline");
    strike = deco.includes("line-through");
  }
  // tamanho em pt (ou px → pt), arredondado de meio em meio ponto
  const fontSize = editorStyles && style.match(/font-size\s*:\s*([\d.]+)\s*(pt|px)/i);
  if (fontSize) {
    const pt = Number(fontSize[1]) * (fontSize[2].toLowerCase() === "px" ? 0.75 : 1);
    if (pt >= MIN_PT && pt <= MAX_PT) size = Math.round(pt * 2) / 2;
  }
  return { bold, italic, underline, strike, size };
}

// Espaçamento do parágrafo: entre linhas (0,5–4) e antes/depois (0–96 pt).
function spacingOf(el) {
  if (!SPACED.has(el.tagName)) return null;
  const style = el.getAttribute("style") || "";
  const out = {};
  const line = style.match(/line-height\s*:\s*([\d.]+)\s*(%?)/i);
  if (line) {
    const value = Number(line[1]) / (line[2] ? 100 : 1);
    if (value >= 0.5 && value <= 4) out.line = Math.round(value * 100) / 100;
  }
  for (const [key, prop] of [["before", "margin-top"], ["after", "margin-bottom"]]) {
    const m = style.match(new RegExp(`${prop}\\s*:\\s*([\\d.]+)\\s*(pt|px)`, "i"));
    if (!m) continue;
    const pt = Number(m[1]) * (m[2].toLowerCase() === "px" ? 0.75 : 1);
    if (pt >= 0 && pt <= MAX_PT) out[key] = Math.round(pt * 2) / 2;
  }
  return Object.keys(out).length ? out : null;
}

function alignOf(el) {
  if (el.nodeType !== Node.ELEMENT_NODE) return null;
  const value = (el.style?.textAlign || el.getAttribute("align") || "").toLowerCase();
  return ALIGNS.includes(value) ? value : null;
}

// Monta a lista de blocos:
// { type: "p" | "h3" | "li" | "hr", align, list: "ul" | "ol", parts: [{ text, bold, … } | { br: true }] }
function collect(rootNode, editorStyles = false) {
  const blocks = [];
  let current = null;

  const start = (type, ctx) => {
    current = { type, align: ctx.align, list: ctx.list, spacing: ctx.spacing, parts: [] };
    blocks.push(current);
  };
  const end = () => (current = null);
  const children = (node, ctx) => {
    for (const child of node.childNodes) walk(child, ctx);
  };

  function walk(node, ctx) {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.nodeValue.replace(/[\s ]+/g, " ");
      if (!text) return;
      if (!current) {
        if (!text.trim()) return; // espaços soltos entre blocos
        start(ctx.li ? "li" : "p", ctx);
      }
      current.parts.push({ text, ...ctx.format });
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE && node.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return;
    const tag = node.tagName;
    if (DROP.has(tag)) return;
    if (tag === "HR") {
      end();
      blocks.push({ type: "hr", parts: [] });
      return;
    }
    if (tag === "BR") {
      // Dentro de um parágrafo é quebra de linha; solta, separa parágrafos.
      if (ctx.inBlock && current) current.parts.push({ br: true });
      else end();
      return;
    }
    // (a caixa em si — ex.: o editor — não conta, só o que está dentro dela)
    const own = node.nodeType === Node.ELEMENT_NODE && node !== rootNode;
    const format = own ? formatOf(node, ctx.format, editorStyles) : ctx.format;
    const align = alignOf(node) || ctx.align;
    const spacing = (editorStyles && own && spacingOf(node)) || null;

    if (tag === "UL" || tag === "OL") {
      // Listas dentro de listas ficam num nível só.
      end();
      children(node, { format, inBlock: false, align: null, spacing: null, list: tag === "OL" ? "ol" : "ul", li: false });
      end();
      return;
    }
    if (tag === "LI") {
      end();
      const c = { format, inBlock: true, align, spacing, list: ctx.list || "ul", li: true };
      start("li", c);
      children(node, c);
      end();
      return;
    }
    if (ctx.li) {
      // Dentro de um item (o Google Docs põe <p> no <li>): não quebra o item.
      if (current && !current.align && alignOf(node)) current.align = alignOf(node);
      children(node, { ...ctx, format });
      return;
    }
    if (HEADINGS.has(tag)) {
      end();
      const c = { format, inBlock: true, align, spacing, list: null, li: false };
      start("h3", c);
      children(node, c);
      end();
      return;
    }
    if (BLOCKS.has(tag)) {
      end();
      children(node, { format, inBlock: true, align, spacing: spacing || ctx.spacing, list: null, li: false });
      end();
      return;
    }
    children(node, { ...ctx, format });
  }

  walk(rootNode, { format: PLAIN, inBlock: false, align: null, spacing: null, list: null, li: false });
  return blocks;
}

// Junta pedaços vizinhos com a mesma formatação e escreve o HTML do bloco.
function inlineHtml(parts) {
  // tira quebras e espaços no começo e no fim do bloco
  const items = parts.map((p) => ({ ...p }));
  while (items.length && (items[0].br || !items[0].text.trim())) items.shift();
  if (items.length) items[0].text = items[0].text.replace(/^ +/, "");
  while (items.length && (items.at(-1).br || !items.at(-1).text.trim())) items.pop();
  if (items.length) items.at(-1).text = items.at(-1).text.replace(/ +$/, "");

  let html = "";
  let open = { ...PLAIN };
  const close = () => {
    for (const [key, tag] of [...FORMATS].reverse()) if (open[key]) html += `</${tag}>`;
    if (open.size) html += "</span>";
    open = { ...PLAIN };
  };
  for (const item of items) {
    if (item.br) {
      close();
      html += "<br>";
      continue;
    }
    // espaço sozinho não muda a formatação (evita <em> </em>)
    const want = item.text.trim() ? item : open;
    if ((want.size || null) !== open.size || FORMATS.some(([key]) => Boolean(want[key]) !== open[key])) {
      close();
      if (want.size) html += `<span style="font-size:${want.size}pt">`;
      open.size = want.size || null;
      for (const [key, tag] of FORMATS) {
        if (want[key]) html += `<${tag}>`;
        open[key] = Boolean(want[key]);
      }
    }
    html += escape(item.text);
  }
  close();
  return html;
}

function blocksToHtml(blocks) {
  let html = "";
  let openList = null;
  const closeList = () => {
    if (openList) html += `</${openList}>`;
    openList = null;
  };
  const addHr = () => {
    closeList();
    if (!html.endsWith("<hr>")) html += "<hr>"; // dois separadores seguidos = um
  };
  for (const block of blocks) {
    if (block.type === "hr") {
      addHr();
      continue;
    }
    const inner = inlineHtml(block.parts);
    if (!inner || inner === "<br>") continue; // bloco vazio
    if (block.type === "p" && SEPARATOR.test(inner.replace(/<[^>]+>/g, ""))) {
      addHr();
      continue;
    }
    const styles = [];
    if (block.align) styles.push(`text-align:${block.align}`);
    if (block.spacing?.line != null) styles.push(`line-height:${block.spacing.line}`);
    if (block.spacing?.before != null) styles.push(`margin-top:${block.spacing.before}pt`);
    if (block.spacing?.after != null) styles.push(`margin-bottom:${block.spacing.after}pt`);
    const attr = styles.length ? ` style="${styles.join(";")}"` : "";
    if (block.type === "li") {
      if (openList !== block.list) {
        closeList();
        html += `<${block.list}>`;
        openList = block.list;
      }
      html += `<li${attr}>${inner}</li>`;
      continue;
    }
    closeList();
    html += `<${block.type}${attr}>${inner}</${block.type}>`;
  }
  closeList();
  return html;
}

// HTML qualquer → HTML limpo da história.
// { editorStyles: true } mantém tamanhos e espaçamentos (texto do editor).
export function sanitizeHtml(dirty, { editorStyles = false } = {}) {
  if (!dirty) return "";
  const doc = new DOMParser().parseFromString(dirty, "text/html");
  return blocksToHtml(collect(doc.body, editorStyles));
}

// Um elemento da página (ex.: o próprio editor) → HTML limpo.
// (A fonte e o tamanho padrão ficam em variáveis CSS, que não contam.)
export function sanitizeElement(el, { editorStyles = false } = {}) {
  return blocksToHtml(collect(el, editorStyles));
}

// Texto puro (colado sem formatação): cada linha vira um parágrafo.
export function textToHtml(text) {
  return (text || "")
    .split(/\r?\n/)
    .map((line) => line.replace(/[\s ]+/g, " ").trim())
    .filter(Boolean)
    .map((line) => (SEPARATOR.test(line) ? "<hr>" : `<p>${escape(line)}</p>`))
    .join("")
    .replace(/(<hr>)+/g, "<hr>");
}

// Palavras de um texto (conta "guarda-chuva" e "d’água" como uma só).
export function countWords(text) {
  return (text || "").match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu)?.length || 0;
}
