export function el(tag, cls = "", ...children) {
  const node = document.createElement(tag);
  node.className = cls;
  node.append(...children);
  return node;
}
export function button(text, fn, cls = "") {
  const b = el("button", cls, text);
  b.type = "button";
  b.onclick = fn;
  return b;
}
export function link(text, href, cls = "") {
  const a = el("a", cls, text);
  a.href = href;
  return a;
}
export function field(label, control) {
  return el("label", "field", label, control);
}
export function select(labels, index, fn) {
  const s = el("select");
  labels.forEach((label) => s.add(new Option(label)));
  s.selectedIndex = index;
  s.onchange = () => fn(s.selectedIndex);
  return s;
}
const fallback = new Map();
export function remember(key, value) {
  fallback.set(key, value);
  try {
    localStorage.setItem("arena-v5:" + key, JSON.stringify(value));
  } catch {}
}
export function read(key, initial) {
  if (fallback.has(key)) return fallback.get(key);
  try {
    return JSON.parse(localStorage.getItem("arena-v5:" + key)) ?? initial;
  } catch {
    return initial;
  }
}
