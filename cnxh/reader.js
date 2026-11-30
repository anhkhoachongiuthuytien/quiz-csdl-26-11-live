import { chapters } from "./chapters.js";
import { createPdfReader } from "./pdf-reader.js";

const byId = id => document.getElementById(id);
const article = byId("article");
const chapterList = byId("chapter-list");
const contents = byId("contents");
const search = byId("search");
const notesView = byId("notes-view");
const pdfView = byId("pdf-view");
const storageKey = "cnxh-notes-v1";
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const progressTrack = byId("progress-track");
const progressMarks = chapters.map(() => {
  const mark = document.createElement("i");
  mark.setAttribute("aria-hidden", "true");
  return mark;
});
progressTrack.append(...progressMarks);
const pdfReader = createPdfReader(byId);
let state = readState();
let view = "notes";

function readState() {
  const saved = { current: 1, read: [] };
  try {
    const value = JSON.parse(localStorage.getItem(storageKey));
    if (chapters.some(chapter => chapter.id === value?.current)) saved.current = value.current;
    if (Array.isArray(value?.read)) saved.read = chapters.map(chapter => chapter.id).filter(id => value.read.includes(id));
  } catch {
    // A blocked or invalid cache still allows reading.
  }
  const hash = location.hash.match(/^#chu-de-(\d+)$/);
  const id = hash ? Number(hash[1]) : null;
  if (chapters.some(chapter => chapter.id === id)) saved.current = id;
  return saved;
}

function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    // Reading remains accessible when local storage is unavailable.
  }
}

function escapeHtml(text) {
  const escaped = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(text).replace(/[&<>"']/g, character => escaped[character]);
}

function normalize(text) {
  return text.toLocaleLowerCase("vi").normalize("NFD").replace(/\p{Mark}/gu, "").replaceAll("đ", "d");
}

const searchText = new Map(chapters.map(chapter => [
  chapter.id,
  normalize([chapter.title, chapter.tags, chapter.lead, chapter.sections, chapter.recall].flat(2).join(" "))
]));

function renderContents() {
  const words = normalize(search.value).trim().split(/\s+/).filter(Boolean);
  const visible = chapters.filter(chapter => words.every(word => searchText.get(chapter.id).includes(word)));
  chapterList.innerHTML = visible.map(chapter => {
    const active = chapter.id === state.current;
    const read = state.read.includes(chapter.id);
    return '<button class="chapter' + (read ? ' is-read' : '') + '" type="button" data-chapter="' + chapter.id + '"' +
      (active ? ' aria-current="page"' : "") + '><span class="chapter-index">' + String(chapter.id).padStart(2, "0") +
      '</span><span>' + escapeHtml(chapter.title) + (read ? '<span class="sr-only">, đã đọc</span>' : '') +
      '</span><i class="chapter-mark" aria-hidden="true"></i></button>';
  }).join("");
  byId("search-status").textContent = words.length
    ? visible.length ? visible.length + " chủ đề phù hợp" : "Không tìm thấy chủ đề phù hợp."
    : "";
}

function renderProgress() {
  const done = state.read.length;
  byId("progress-text").textContent = done + " / " + chapters.length;
  progressTrack.setAttribute("aria-valuenow", String(done));
  chapters.forEach((chapter, index) => {
    progressMarks[index].classList.toggle("filled", state.read.includes(chapter.id));
  });
}

function renderArticle(animate) {
  const chapter = chapters[state.current - 1];
  const marked = state.read.includes(chapter.id);
  const pageRange = chapter.pages.join("–");
  article.innerHTML =
    '<div class="article-sheet' + (animate ? ' enter' : '') + '">' +
    '<div class="article-meta"><span>Câu ' + chapter.id + ' / ' + chapters.length + '</span>' +
    '<button type="button" class="source-link" data-source-page="' + chapter.pages[0] + '">Mở PDF · trang ' + pageRange + '</button></div>' +
    '<h2 id="chapter-title" tabindex="-1">' + escapeHtml(chapter.title) + '</h2>' +
    '<p class="lead">' + escapeHtml(chapter.lead) + '</p>' +
    '<div class="body-passage">' + chapter.sections.map(([title, text]) =>
      '<section><h3>' + escapeHtml(title) + '</h3><p>' + escapeHtml(text) + '</p></section>').join("") +
    '</div><section class="recall"><h3>Tự kiểm tra</h3><p>' + escapeHtml(chapter.recall[0]) + '</p>' +
    '<details><summary>Xem gợi ý trả lời</summary><p>' + escapeHtml(chapter.recall[1]) + '</p></details></section>' +
    '<div class="article-actions"><button type="button" class="secondary" data-action="mark" aria-pressed="' + marked + '">' +
    (marked ? 'Đã đọc' : 'Đánh dấu đã đọc') + '</button><div class="move">' +
    '<button type="button" class="secondary" data-chapter="' + (chapter.id - 1) + '"' + (chapter.id === 1 ? ' disabled' : '') + '>Câu trước</button>' +
    '<button type="button" class="primary" data-chapter="' + (chapter.id + 1) + '"' + (chapter.id === chapters.length ? ' disabled' : '') + '>Câu tiếp theo</button>' +
    '</div></div></div>';
}

function moveTo(target) {
  target.focus({ preventScroll: true });
  target.scrollIntoView({ behavior: reduced.matches ? "instant" : "smooth", block: "start" });
}

function showView(next, sourcePage) {
  view = next;
  notesView.hidden = next !== "notes";
  pdfView.hidden = next !== "pdf";
  for (const tab of document.querySelectorAll("[data-view]")) {
    if (tab.dataset.view === next) tab.setAttribute("aria-current", "page");
    else tab.removeAttribute("aria-current");
  }
  if (next === "pdf") {
    moveTo(byId("pdf-title"));
    void pdfReader.show(sourcePage);
  } else {
    moveTo(byId("chapter-title"));
  }
}

function openChapter(id) {
  if (!chapters.some(chapter => chapter.id === id)) return;
  state.current = id;
  history.replaceState(null, "", "#chu-de-" + id);
  persist();
  renderArticle(true);
  renderContents();
  if (matchMedia("(max-width: 720px)").matches) contents.open = false;
  moveTo(byId("chapter-title"));
}

function toggleRead(button) {
  const id = state.current;
  const read = state.read.includes(id);
  state.read = read ? state.read.filter(chapter => chapter !== id) : [...state.read, id];
  button.setAttribute("aria-pressed", String(!read));
  button.textContent = read ? "Đánh dấu đã đọc" : "Đã đọc";
  persist();
  renderProgress();
  renderContents();
}

function updateScrollLine() {
  const range = document.documentElement.scrollHeight - innerHeight;
  const ratio = range > 0 ? Math.min(1, Math.max(0, scrollY / range)) : 0;
  byId("scroll-line").style.transform = "scaleX(" + ratio + ")";
}

search.addEventListener("input", renderContents);
document.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button || button.disabled) return;
  if (button.dataset.view && (button.dataset.view !== view)) showView(button.dataset.view);
  if (button.dataset.chapter) openChapter(Number(button.dataset.chapter));
  if (button.dataset.sourcePage) showView("pdf", Number(button.dataset.sourcePage));
  if (button.dataset.action === "mark") toggleRead(button);
});
document.addEventListener("scroll", updateScrollLine, { passive: true });
window.addEventListener("resize", updateScrollLine);
window.addEventListener("hashchange", () => {
  const id = Number(location.hash.match(/^#chu-de-(\d+)$/)?.[1]);
  if (id && id !== state.current) {
    if (view !== "notes") showView("notes");
    openChapter(id);
  }
});

if (matchMedia("(max-width: 720px)").matches) contents.open = false;
renderContents();
renderProgress();
renderArticle(false);
updateScrollLine();
