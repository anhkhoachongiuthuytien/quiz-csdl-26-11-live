import { answers, sharedSources } from "./answers.js?v=1";
import { chapters } from "./chapters.js?v=3";

const byId = id => document.getElementById(id);
const root = document.documentElement;
const home = byId("home-view");
const reader = byId("reader-view");
const article = byId("article");
const chapterList = byId("chapter-list");
const readerIndex = byId("reader-index");
const contents = byId("contents");
const search = byId("search");
const progressTrack = byId("progress-track");
const themeButton = byId("theme-button");
const fontSizes = [16, 18, 20, 22, 24];
const storageKey = "cnxh-notes-v1";
const compact = matchMedia("(max-width: 860px)");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const chapterMap = new Map(chapters.map(chapter => [chapter.id, chapter]));
const icon = name => '<svg class="icon" aria-hidden="true"><use href="#icon-' + name + '"/></svg>';
const chapterHref = id => "#chu-de-" + id;
const pad = number => String(number).padStart(2, "0");

function load(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function save(key, value) {
  try { localStorage.setItem(key, value); } catch { /* Storage is optional. */ }
}

function readState() {
  try {
    const value = JSON.parse(load(storageKey));
    return {
      current: chapterMap.has(value?.current) ? value.current : 1,
      read: Array.isArray(value?.read) ? chapters.map(chapter => chapter.id).filter(id => value.read.includes(id)) : []
    };
  } catch {
    return { current: 1, read: [] };
  }
}

const state = readState();
let hasStarted = load(storageKey) !== null;
let fontSize = Number(load("cnxh-font-size"));
if (!fontSizes.includes(fontSize)) fontSize = 18;
let renderedId = null;
let scrollFrame = 0;

const progressMarks = chapters.map(() => {
  const mark = document.createElement("i");
  mark.setAttribute("aria-hidden", "true");
  return mark;
});
progressTrack.append(...progressMarks);

function escapeHtml(text) {
  const escaped = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(text).replace(/[&<>"']/g, character => escaped[character]);
}

function normalize(text) {
  return text.toLocaleLowerCase("vi").normalize("NFD").replace(/\p{Mark}/gu, "").replaceAll("đ", "d");
}

const searchable = chapters.map(chapter => {
  const answer = answers[chapter.id];
  const explanation = answer.sections.flatMap(([title, ...paragraphs]) => [title, ...paragraphs.map(paragraph => paragraph.replace(" | ", ". "))]);
  const blocks = [chapter.title, chapter.question, answer.summary, ...explanation, ...chapter.blocks.map(block => block[1])];
  const normalized = blocks.map(normalize);
  return { chapter, blocks, normalized, combined: normalized.join(" ") };
});

function resultDetails(result, phrase, words) {
  if (!phrase) return "";
  const index = result.normalized.slice(2).findIndex(block => block.includes(phrase));
  const fallback = result.normalized.slice(2).findIndex(block => words.some(word => block.includes(word)));
  const offset = index >= 0 ? index : fallback;
  if (offset < 0) return "";
  const text = result.blocks[offset + 2];
  const normalized = result.normalized[offset + 2];
  const match = index >= 0 ? normalized.indexOf(phrase) : normalized.indexOf(words.find(word => normalized.includes(word)));
  const from = Math.max(0, match - 23);
  const to = Math.min(text.length, from + 126);
  return '<span class="result-detail">' + (from ? '…' : '') + escapeHtml(text.slice(from, to)) + (to < text.length ? '…' : '') + '</span>';
}

function renderContents() {
  const phrase = normalize(search.value).trim().replace(/\s+/g, " ");
  const words = phrase ? phrase.split(" ") : [];
  const exact = searchable.filter(result => result.combined.includes(phrase));
  const visible = exact.length || words.length < 2
    ? exact
    : searchable.filter(result => words.every(word => result.combined.includes(word)));
  chapterList.innerHTML = visible.map(result => {
    const chapter = result.chapter;
    const read = state.read.includes(chapter.id);
    return '<li><a class="table-link' + (read ? ' is-read' : '') + '" href="' + chapterHref(chapter.id) + '">' +
      '<span class="table-number">' + pad(chapter.id) + '<span class="sr-only">. </span></span>' +
      '<span class="table-copy"><strong>' + escapeHtml(chapter.title) + '</strong>' +
      resultDetails(result, phrase, words) + '</span>' +
      '<span class="table-pages">Ch. ' + answers[chapter.id].chapter + '</span>' +
      '<span class="table-icon">' + icon(read ? "check" : "external") +
      (read ? '<span class="sr-only">Đã đọc</span>' : '') + '</span></a></li>';
  }).join("");
  byId("search-status").textContent = words.length
    ? visible.length ? visible.length + " câu có nội dung phù hợp" : "Không tìm thấy câu nào. Thử một từ khóa khác."
    : "";
}

function renderProgress() {
  const done = state.read.length;
  byId("progress-count").textContent = done;
  progressTrack.setAttribute("aria-valuenow", String(done));
  chapters.forEach((chapter, index) => {
    progressMarks[index].classList.toggle("filled", state.read.includes(chapter.id));
  });
  byId("resume-link").href = chapterHref(state.current);
  byId("resume-label").textContent = hasStarted ? "Đọc tiếp câu " + state.current : "Bắt đầu đọc";
}

function renderReaderIndex() {
  readerIndex.innerHTML = '<ol>' + chapters.map(chapter => {
    const read = state.read.includes(chapter.id);
    return '<li><a class="reader-link' + (read ? ' is-read' : '') + '" href="' + chapterHref(chapter.id) + '"' +
      (chapter.id === state.current ? ' aria-current="page"' : '') + '><span class="reader-number">' + pad(chapter.id) +
      '<span class="sr-only">. </span></span><span>' + escapeHtml(chapter.title) + '</span>' +
      (read ? icon("check") + '<span class="sr-only">Đã đọc</span>' : '') + '</a></li>';
  }).join("") + '</ol>';
}

function renderOriginal(chapter) {
  const blocks = chapter.blocks.map(([kind, , markup], index) => {
    if (kind === "heading") {
      return '<h3 class="source-heading original-heading" id="muc-' + chapter.id + '-' + (index + 1) +
        '" tabindex="-1">' + markup + '</h3>';
    }
    return '<p' + (kind === "item" ? ' class="source-item"' : '') + '>' + markup + '</p>';
  }).join("");
  return '<details class="original"><summary>' + icon("book") +
    'Bản chép ban đầu <span>Trang ' + chapter.pages.join("–") + '</span>' + icon("chevron") +
    '</summary><div class="source-content">' + blocks + '</div></details>';
}

function renderReferences(answer) {
  const references = [
    [sharedSources.textbook[0] + ' · Chương ' + answer.chapter + ', ' + answer.reading, sharedSources.textbook[1]],
    [answer.slides],
    ...answer.sources.map(key => sharedSources[key])
  ];
  return '<section class="references" aria-labelledby="references-title">' +
    '<h2 id="references-title">Tài liệu đối chiếu</h2><ol>' +
    references.map(([name, href]) => '<li>' + (href ? '<a href="' + escapeHtml(href) +
      '" target="_blank" rel="noopener noreferrer">' + escapeHtml(name) + ' ' + icon("external") + '</a>' : escapeHtml(name)) +
      '</li>').join("") + '</ol></section>';
}

function renderArticle(chapter, animate) {
  const answer = answers[chapter.id];
  const headings = [];
  const explanation = answer.sections.map(([title, ...paragraphs], index) => {
    const id = "dap-an-" + chapter.id + "-" + (index + 1);
    headings.push('<li><a href="#' + id + '">' + escapeHtml(title) + '</a></li>');
    const content = paragraphs.map(paragraph => {
      const nameEnd = paragraph.indexOf(" | ");
      return nameEnd < 0 ? '<p>' + escapeHtml(paragraph) + '</p>' :
        '<p><strong>' + escapeHtml(paragraph.slice(0, nameEnd)) + '</strong> ' + escapeHtml(paragraph.slice(nameEnd + 3)) + '</p>';
    }).join("");
    return '<section class="answer-section"><h2 class="source-heading" id="' + id +
      '" tabindex="-1">' + escapeHtml(title) + '</h2>' + content + '</section>';
  }).join("");
  const sectionIndex = '<details class="section-index"><summary>' + icon("index") + 'Các mục trong câu này' +
    icon("chevron") + '</summary><ol>' + headings.join("") + '</ol></details>';
  const previous = chapterMap.get(chapter.id - 1);
  const next = chapterMap.get(chapter.id + 1);
  article.innerHTML = '<div class="article-sheet' + (animate ? ' enter' : '') + '">' +
    '<header class="article-header"><div class="article-meta"><span>Giáo trình · Chương ' + answer.chapter + '</span>' +
    '<button type="button" class="mark-button" data-action="mark"></button></div>' +
    '<h1 id="chapter-title" tabindex="-1">' + escapeHtml(chapter.question) + '</h1></header>' +
    sectionIndex + '<p class="answer-summary">' + escapeHtml(answer.summary) + '</p>' +
    '<div class="source-content">' + explanation + '</div>' + renderReferences(answer) + renderOriginal(chapter) +
    '<footer class="article-end"><button type="button" class="mark-button" data-action="mark"></button>' +
    '<nav class="chapter-pagination" aria-label="Chuyển câu hỏi">' +
    (previous ? paginationLink(previous, "Câu trước", "left") : '<span></span>') +
    (next ? paginationLink(next, "Câu tiếp theo", "arrow") :
      '<a href="#question-index" class="page-next"><span><small>Về mục lục</small>Tất cả câu ôn tập</span>' + icon("arrow") + '</a>') +
    '</nav></footer></div>';
  syncReadButtons();
}

function paginationLink(chapter, label, direction) {
  return '<a href="' + chapterHref(chapter.id) + '" class="page-' + (direction === "left" ? "previous" : "next") + '">' +
    (direction === "left" ? icon("left") : '') + '<span><small>' + label + '</small>' + escapeHtml(chapter.title) +
    '</span>' + (direction === "arrow" ? icon("arrow") : '') + '</a>';
}

function syncReadButtons() {
  const read = state.read.includes(state.current);
  article.querySelectorAll('[data-action="mark"]').forEach(button => {
    button.setAttribute("aria-pressed", String(read));
    button.innerHTML = icon("check") + (read ? "Đã đọc" : "Đánh dấu đã đọc");
  });
}

function toggleRead() {
  const id = state.current;
  state.read = state.read.includes(id) ? state.read.filter(value => value !== id) : [...state.read, id];
  save(storageKey, JSON.stringify(state));
  syncReadButtons();
  renderProgress();
  renderReaderIndex();
  renderContents();
}

function currentChapter() {
  return chapterMap.get(Number(location.hash.match(/^#(?:chu-de-|muc-|dap-an-)(\d+)(?:-\d+)?$/)?.[1]));
}

function focusTarget(target) {
  target?.focus({ preventScroll: true });
}

function route(initial = false) {
  const chapter = currentChapter();
  home.hidden = Boolean(chapter);
  reader.hidden = !chapter;
  root.dataset.view = chapter ? "reader" : "home";
  byId("skip").href = chapter ? "#chapter-title" : "#question-index";
  if (chapter) {
    const changed = renderedId !== chapter.id;
    state.current = chapter.id;
    hasStarted = true;
    save(storageKey, JSON.stringify(state));
    if (changed) {
      renderArticle(chapter, !initial);
      renderReaderIndex();
      renderedId = chapter.id;
    }
    byId("reader-position").textContent = "Câu " + chapter.id + " / " + chapters.length;
    document.title = chapter.title + " · Sổ tay CNXH";
    if (compact.matches && changed) contents.open = false;
    const subsection = byId(location.hash.slice(1));
    if (subsection) {
      const original = subsection.closest(".original");
      if (original) original.open = true;
      if (!initial) focusTarget(subsection);
      subsection.scrollIntoView({ block: "start" });
    } else if (changed || !initial) {
      window.scrollTo(0, 0);
      if (!initial) focusTarget(byId("chapter-title"));
    }
  } else {
    document.title = "Sổ tay CNXH · Chủ nghĩa xã hội khoa học";
    if (location.hash === "#question-index") {
      byId("question-index").scrollIntoView();
      if (!initial) focusTarget(byId("question-index"));
    } else if (!initial) {
      window.scrollTo(0, 0);
    }
  }
  renderProgress();
  updateScroll();
}

function updateScroll() {
  const range = document.documentElement.scrollHeight - innerHeight;
  const ratio = range > 0 ? Math.min(1, Math.max(0, scrollY / range)) : 0;
  byId("scroll-line").style.transform = "scaleX(" + ratio + ")";
  byId("back-to-top").hidden = scrollY < innerHeight * .65;
}

function requestScrollUpdate() {
  if (scrollFrame) return;
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0;
    updateScroll();
  });
}

function updateFont() {
  root.style.setProperty("--reading-size", fontSize + "px");
  byId("font-size").value = fontSize + " px";
  byId("font-down").disabled = fontSize === fontSizes[0];
  byId("font-up").disabled = fontSize === fontSizes.at(-1);
  requestScrollUpdate();
}

function changeFont(direction) {
  const next = fontSizes[fontSizes.indexOf(fontSize) + direction];
  if (!next) return;
  fontSize = next;
  save("cnxh-font-size", String(fontSize));
  updateFont();
}

function updateTheme() {
  const dark = root.dataset.theme === "dark";
  themeButton.setAttribute("aria-label", dark ? "Bật chế độ sáng" : "Bật chế độ tối");
  themeButton.innerHTML = icon(dark ? "sun" : "moon");
}

themeButton.addEventListener("click", () => {
  root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
  save("cnxh-theme", root.dataset.theme);
  updateTheme();
});
byId("font-down").addEventListener("click", () => changeFont(-1));
byId("font-up").addEventListener("click", () => changeFont(1));
byId("skip").addEventListener("click", event => {
  event.preventDefault();
  const target = byId(event.currentTarget.hash.slice(1));
  target.scrollIntoView();
  focusTarget(target);
});
byId("back-to-top").addEventListener("click", () => {
  focusTarget(byId("chapter-title"));
  if (location.hash !== chapterHref(state.current)) history.replaceState(null, "", chapterHref(state.current));
  window.scrollTo({ top: 0, behavior: reduced.matches ? "instant" : "smooth" });
});
article.addEventListener("click", event => {
  if (event.target.closest('[data-action="mark"]')) toggleRead();
});
readerIndex.addEventListener("click", event => {
  if (compact.matches && event.target.closest("a")) contents.open = false;
});
search.addEventListener("input", renderContents);
window.addEventListener("hashchange", () => route());
window.addEventListener("scroll", requestScrollUpdate, { passive: true });
window.addEventListener("resize", requestScrollUpdate);
compact.addEventListener("change", () => { contents.open = !compact.matches; });

document.addEventListener("keydown", event => {
  if (event.defaultPrevented || event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey ||
      event.target.closest("input, textarea, select, [contenteditable]")) return;
  event.preventDefault();
  if (!reader.hidden) {
    history.pushState(null, "", "#question-index");
    route();
  }
  search.focus();
});

contents.open = !compact.matches;
renderContents();
updateTheme();
updateFont();
route(true);
