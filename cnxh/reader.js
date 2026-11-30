import { chapters } from "./chapters.js?v=3";

const byId = id => document.getElementById(id);
const article = byId("article");
const chapterList = byId("chapter-list");
const contents = byId("contents");
const search = byId("search");
const progressTrack = byId("progress-track");
const storageKey = "cnxh-notes-v1";
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const progressMarks = chapters.map(() => {
  const mark = document.createElement("i");
  mark.setAttribute("aria-hidden", "true");
  return mark;
});
progressTrack.append(...progressMarks);
let state = readState();

function chapterFromHash() {
  return Number(location.hash.match(/^#(?:chu-de-|muc-)(\d+)(?:-\d+)?$/)?.[1]);
}

function readState() {
  const saved = { current: 1, read: [] };
  try {
    const value = JSON.parse(localStorage.getItem(storageKey));
    if (chapters.some(chapter => chapter.id === value?.current)) saved.current = value.current;
    if (Array.isArray(value?.read)) saved.read = chapters.map(chapter => chapter.id).filter(id => value.read.includes(id));
  } catch {
    // Stored progress is optional.
  }
  const id = chapterFromHash();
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
  normalize([chapter.title, chapter.question, ...chapter.blocks.map(block => block[1])].join(" "))
]));

function renderContents() {
  const phrase = normalize(search.value).trim().replace(/\s+/g, " ");
  const words = phrase ? phrase.split(" ") : [];
  const exact = chapters.filter(chapter => searchText.get(chapter.id).includes(phrase));
  const visible = exact.length || words.length < 2
    ? exact
    : chapters.filter(chapter => words.every(word => searchText.get(chapter.id).includes(word)));
  chapterList.innerHTML = visible.map(chapter => {
    const active = chapter.id === state.current;
    const read = state.read.includes(chapter.id);
    return '<button class="chapter' + (read ? ' is-read' : '') + '" type="button" data-chapter="' + chapter.id + '"' +
      (active ? ' aria-current="page"' : "") + '><span class="chapter-index">' + String(chapter.id).padStart(2, "0") +
      '</span><span>' + escapeHtml(chapter.title) + (read ? '<span class="sr-only">, đã đọc</span>' : '') +
      '</span><i class="chapter-mark" aria-hidden="true"></i></button>';
  }).join("");
  byId("search-status").textContent = words.length
    ? visible.length ? visible.length + " câu có nội dung phù hợp" : "Không tìm thấy nội dung phù hợp."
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

function subheadingId(chapter, index) {
  return "muc-" + chapter.id + "-" + (index + 1);
}

function renderArticle(animate) {
  const chapter = chapters[state.current - 1];
  const marked = state.read.includes(chapter.id);
  const pageRange = chapter.pages.join("–");
  const headings = [];
  const transcription = chapter.blocks.map(([kind, text, markup], index) => {
    if (kind === "heading") {
      const id = subheadingId(chapter, index);
      headings.push('<li><a href="#' + id + '">' + escapeHtml(text) + '</a></li>');
      return '<h3 class="source-heading" id="' + id + '" tabindex="-1">' + markup + '</h3>';
    }
    const className = kind === "item" ? ' class="source-item"' : "";
    return '<p' + className + '>' + markup + '</p>';
  }).join("");
  const sectionIndex = headings.length >= 2
    ? '<details class="section-index"><summary>Mục trong câu này</summary><ul>' + headings.join("") + '</ul></details>'
    : "";

  article.innerHTML = '<div class="article-sheet' + (animate ? ' enter' : '') + '">' +
    '<div class="article-meta"><span class="source-pages">Trang ' + pageRange + ' trong tài liệu</span></div>' +
    '<h2 id="chapter-title" tabindex="-1">' + escapeHtml(chapter.question) + '</h2>' +
    sectionIndex + '<div class="source-content">' + transcription + '</div>' +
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

function openChapter(id, replaceHash = true) {
  if (!chapters.some(chapter => chapter.id === id)) return;
  state.current = id;
  if (replaceHash) history.replaceState(null, "", "#chu-de-" + id);
  persist();
  renderArticle(true);
  renderContents();
  if (matchMedia("(max-width: 720px)").matches) contents.open = false;
  const section = replaceHash ? null : byId(location.hash.slice(1));
  moveTo(section ?? byId("chapter-title"));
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
  if (button.dataset.chapter) openChapter(Number(button.dataset.chapter));
  if (button.dataset.action === "mark") toggleRead(button);
});
document.addEventListener("scroll", updateScrollLine, { passive: true });
window.addEventListener("resize", updateScrollLine);
window.addEventListener("hashchange", () => {
  const id = chapterFromHash();
  if (!id) return;
  if (state.current !== id) openChapter(id, false);
  else moveTo(byId(location.hash.slice(1)) ?? byId("chapter-title"));
});

if (matchMedia("(max-width: 720px)").matches) contents.open = false;
renderContents();
renderProgress();
renderArticle(false);
updateScrollLine();
if (location.hash.startsWith("#muc-")) {
  const heading = byId(location.hash.slice(1));
  if (heading) requestAnimationFrame(() => moveTo(heading));
}
