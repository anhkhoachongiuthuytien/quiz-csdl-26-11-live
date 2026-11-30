"use strict";

const storageKey = "sql-sprint-26-11-v1";
const letters = "ABCD";
const questionById = new Map(questions.map(question => [question.id, question]));
const allIds = questions.map(question => question.id);
const total = allIds.length;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const area = document.querySelector("#question-area");
const mapGrid = document.querySelector("#map-grid");
const progressCount = document.querySelector("#progress-count");
const progressMeter = document.querySelector("#progress-meter");
const progressFill = document.querySelector("#progress-fill");
const resetDialog = document.querySelector("#reset-dialog");
const sideView = document.querySelector("#side-view");
const keyboardHelp = document.querySelector(".keyboard-help");
progressMeter.setAttribute("aria-valuemax", String(total));

let state = loadState();
let view = "quiz";
let filter = "all";

function newState() {
  return { current: allIds[0], answers: {}, flags: [], retry: null };
}

function loadState() {
  const clean = newState();
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    if (!saved || typeof saved !== "object") return clean;
    for (const question of questions) {
      const answer = saved.answers?.[question.id];
      if (Number.isInteger(answer?.choice) && answer.choice >= 0 && answer.choice < question.options.length) {
        clean.answers[question.id] = { choice: answer.choice, checked: answer.checked === true };
      }
    }
    clean.flags = allIds.filter(id => Array.isArray(saved.flags) && saved.flags.includes(id));
    if (Array.isArray(saved.retry)) {
      const retry = allIds.filter(id => saved.retry.includes(id));
      if (retry.length) clean.retry = retry;
    }
    const order = clean.retry ?? allIds;
    clean.current = order.includes(saved.current) ? saved.current : order[0];
  } catch {
    return clean;
  }
  return clean;
}

function saveState() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    const message = document.querySelector("#save-status");
    message.textContent = "Tiến độ chỉ giữ đến khi đóng trang";
  }
}

function escapeHtml(value) {
  const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(value).replace(/[&<>"']/g, character => entities[character]);
}

const sqlPattern = /'(?:''|[^'])*'|\b(?:SELECT|FROM|WHERE|BETWEEN|GROUP BY|HAVING|ORDER BY|LIMIT|DISTINCT|DESC|AS|JOIN|ON|USING|WITH|LEFT|INNER|ALTER TABLE|MODIFY COLUMN|UPDATE|CHANGE TYPE|NULL|COUNT|AVG|SUM|ROUND|CONCAT_WS|CONCAT|COALESCE|AND|OR|NOT)\b/gi;

function sqlMarkup(code) {
  let output = "";
  let offset = 0;
  for (const match of code.matchAll(sqlPattern)) {
    const token = match[0];
    output += escapeHtml(code.slice(offset, match.index));
    const className = token.startsWith("'") ? "code-string" : "code-key";
    output += '<span class="' + className + '">' + escapeHtml(token) + "</span>";
    offset = match.index + token.length;
  }
  return output + escapeHtml(code.slice(offset));
}

function sourceLabel(question) {
  const pages = question.pages ?? [question.id];
  return "Trang PDF " + pages.join(", ");
}

function questionStatus(question) {
  const answer = state.answers[question.id];
  if (!answer?.checked) return answer ? "chosen" : "todo";
  return answer.choice === question.answer ? "right" : "wrong";
}

const statusLabel = { right: "Đúng", wrong: "Sai", chosen: "Đã chọn", todo: "Chưa làm" };

function getProgress() {
  const statuses = questions.map(questionStatus);
  const correct = statuses.filter(status => status === "right").length;
  const wrong = statuses.filter(status => status === "wrong").length;
  return { correct, wrong, checked: correct + wrong };
}

function updateProgress() {
  const { checked } = getProgress();
  progressCount.textContent = checked + " / " + total;
  progressMeter.setAttribute("aria-valuenow", String(checked));
  progressFill.style.width = 100 * checked / total + "%";

  mapGrid.innerHTML = questions.map(question => {
    const status = questionStatus(question);
    const current = view === "quiz" && question.id === state.current;
    const marked = state.flags.includes(question.id);
    const label = "Câu " + question.id + ", " + statusLabel[status] + (marked ? ", đã đánh dấu" : "");
    return '<button type="button" class="map-button is-' + status + (marked ? ' is-flag' : '') +
      '" data-goto="' + question.id + '" aria-label="' + label + '" title="' + label + '"' +
      (current ? ' aria-current="step"' : "") + '>' + String(question.id).padStart(2, "0") + '</button>';
  }).join("");
}

function choiceMarkup(question, option, index, answer) {
  const checked = answer?.checked === true;
  const selected = answer?.choice === index;
  const correct = checked && index === question.answer;
  const incorrect = checked && selected && !correct;
  const style = correct ? " is-correct" : incorrect ? " is-error" : "";
  const optionText = /^(SELECT|ALTER TABLE)\b/.test(option)
    ? "<code>" + sqlMarkup(option) + "</code>"
    : escapeHtml(option);
  const status = correct ? "Đáp án đúng" : incorrect ? "Bạn đã chọn" : "";
  return '<div class="choice-wrap"><input type="radio" class="choice-input" ' +
    'name="choice" value="' + index + '" id="choice-' + index + '"' +
    (selected ? " checked" : "") + (checked ? " disabled" : "") + '>' +
    '<label class="choice' + style + (checked ? ' is-locked' : '') + '" for="choice-' + index + '">' +
    '<span class="choice-letter" aria-hidden="true">' + letters[index] + '</span>' +
    '<span class="choice-body">' + optionText + '</span>' +
    (status ? '<span class="choice-state">' + status + '</span>' : "") +
    '</label></div>';
}

function codeBlock(code) {
  return '<div class="code-frame"><span class="code-language" aria-hidden="true">SQL</span>' +
    '<pre class="code-block"><code>' + sqlMarkup(code) + '</code></pre></div>';
}

function feedbackMarkup(question, answer) {
  if (!answer?.checked) return "";
  const correct = answer.choice === question.answer;
  const title = correct ? "Chính xác!" : "Đáp án đúng là " + letters[question.answer];
  const solution = question.solution
    ? '<details><summary>Xem truy vấn đối chiếu</summary>' + codeBlock(question.solution) + '</details>'
    : "";
  return '<section class="feedback' + (correct ? '' : ' feedback-wrong') + '" aria-labelledby="feedback-title">' +
    '<h3 id="feedback-title" tabindex="-1">' + title + '</h3><p>' + escapeHtml(question.explanation) + '</p>' +
    solution + '</section>';
}

function renderQuestion(animate) {
  const question = questionById.get(state.current);
  const order = state.retry ?? allIds;
  const ordinal = order.indexOf(question.id);
  const answer = state.answers[question.id];
  const checked = answer?.checked === true;
  const marked = state.flags.includes(question.id);
  const atEnd = ordinal === order.length - 1;
  const context = question.context ? '<p class="context">' + escapeHtml(question.context) + '</p>' : "";
  const header = '<div class="question-meta"><div class="question-meta-text">' +
    '<span class="position">Câu ' + question.id + '</span><span class="topic">' + escapeHtml(question.topic) + '</span>' +
    (state.retry ? '<span class="topic">Ôn lại ' + (ordinal + 1) + ' / ' + order.length + '</span>' : "") +
    '</div><button class="quiet flag-button" type="button" data-action="flag" aria-pressed="' + marked + '">' +
    '<i class="flag-mark" aria-hidden="true"></i>Đánh dấu</button></div>';
  const next = atEnd ? "Xem kết quả" : "Câu tiếp";
  const nextAction = atEnd ? "results" : "next";
  const actions = checked
    ? '<button class="primary" type="button" data-action="' + nextAction + '">' + next + ' <span class="icon-arrow" aria-hidden="true"></span></button>'
    : (atEnd ? "" : '<button class="quiet" type="button" data-action="next">Bỏ qua</button>') +
      '<button class="primary" type="button" id="check-answer" data-action="check"' + (answer ? '' : ' disabled') + '>Kiểm tra đáp án <span class="icon-arrow" aria-hidden="true"></span></button>';

  area.innerHTML = '<article class="panel' + (animate ? ' panel-enter' : '') + '">' +
    header + '<h2 class="question-title" id="question-title" tabindex="-1">' + escapeHtml(question.title) + '</h2>' +
    context + (question.code ? codeBlock(question.code) : "") +
    '<fieldset class="questions"><legend class="sr-only">Chọn một đáp án</legend><div class="choice-list">' +
    question.options.map((option, index) => choiceMarkup(question, option, index, answer)).join("") +
    '</div></fieldset>' + feedbackMarkup(question, answer) +
    '<div class="question-actions"><button class="ghost" type="button" data-action="prev"' + (ordinal === 0 ? ' disabled' : '') +
    '><span class="icon-arrow icon-back" aria-hidden="true"></span> Câu trước</button><div class="actions-end">' + actions + '</div></div>' +
    '<p class="question-source">' + sourceLabel(question) + '</p></article>';
}

const filters = [
  ["all", "Tất cả"],
  ["wrong", "Sai"],
  ["pending", "Chưa kiểm tra"],
  ["marked", "Đánh dấu"]
];

function isInFilter(question) {
  const status = questionStatus(question);
  if (filter === "wrong") return status === "wrong";
  if (filter === "pending") return status === "todo" || status === "chosen";
  if (filter === "marked") return state.flags.includes(question.id);
  return true;
}

function renderResults(animate) {
  const { correct, wrong, checked } = getProgress();
  const stats = checked + " đã kiểm tra · " + wrong + " sai · " + (total - checked) + " chưa kiểm tra";
  const matching = questions.filter(isInFilter);
  const rows = matching.map(question => {
    const status = questionStatus(question);
    return '<li><button class="result-row" type="button" data-goto="' + question.id + '">' +
      '<span class="result-number">' + String(question.id).padStart(2, "0") + '</span>' +
      '<span class="result-title">' + escapeHtml(question.title) + '</span>' +
      '<span class="result-state is-' + status + '">' + statusLabel[status] + '</span>' +
      '</button></li>';
  }).join("");

  area.innerHTML = '<article class="panel' + (animate ? ' panel-enter' : '') + '">' +
    '<header class="results-head"><div><h2 id="results-title" tabindex="-1">Kết quả luyện tập</h2><p>' + stats + '</p></div>' +
    '<p class="score" aria-label="' + correct + ' câu đúng trong ' + total + ' câu">' + correct + '<span> / ' + total + '</span></p></header>' +
    '<div class="result-actions"><button class="primary" type="button" data-action="quiz">Quay lại luyện tập</button>' +
    (wrong ? '<button class="ghost" type="button" data-action="retry">Luyện lại câu sai</button>' : '') +
    '<button class="quiet" type="button" data-action="reset">Làm lại toàn bộ</button></div>' +
    '<div class="filters" role="group" aria-label="Lọc câu hỏi">' + filters.map(([id, label]) =>
      '<button class="quiet filter" type="button" data-filter="' + id + '" aria-pressed="' + (id === filter) + '">' + label + '</button>'
    ).join("") + '</div>' +
    (rows ? '<ul class="result-list">' + rows + '</ul>' : '<p class="empty" role="status">Không có câu nào trong nhóm này.</p>') +
    '</article>';
}

function render(animate = true) {
  for (const button of document.querySelectorAll(".top-tab")) {
    const active = button.dataset.action === view;
    button.classList.toggle("is-current", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  }
  const showingQuiz = view === "quiz";
  keyboardHelp.hidden = !showingQuiz;
  sideView.dataset.action = showingQuiz ? "results" : "quiz";
  sideView.innerHTML = showingQuiz ? 'Xem kết quả <span class="icon-arrow" aria-hidden="true"></span>' : 'Về câu hiện tại <span class="icon-arrow" aria-hidden="true"></span>';
  if (showingQuiz) renderQuestion(animate);
  else renderResults(animate);
  updateProgress();
}

function focusCurrent({ scroll = false } = {}) {
  const heading = document.querySelector(view === "quiz" ? "#question-title" : "#results-title");
  heading.focus({ preventScroll: true });
  if (scroll) {
    area.scrollIntoView({ behavior: reducedMotion.matches ? "instant" : "smooth", block: "start" });
  }
}

function showView(nextView) {
  if (view === nextView) {
    focusCurrent({ scroll: true });
    return;
  }
  view = nextView;
  if (view === "results") filter = "all";
  render();
  focusCurrent({ scroll: true });
}

function goTo(id) {
  if (!questionById.has(id)) return;
  if (state.retry && !state.retry.includes(id)) state.retry = null;
  state.current = id;
  saveState();
  view = "quiz";
  render();
  const areaTop = area.getBoundingClientRect().top;
  focusCurrent({ scroll: areaTop < 0 || areaTop > innerHeight * .62 });
}

function moveBy(offset) {
  const order = state.retry ?? allIds;
  const next = order[order.indexOf(state.current) + offset];
  if (next !== undefined) goTo(next);
}

function toggleFlag(button) {
  const marked = state.flags.includes(state.current);
  state.flags = marked ? state.flags.filter(id => id !== state.current) : [...state.flags, state.current];
  button.setAttribute("aria-pressed", String(!marked));
  saveState();
  updateProgress();
}

function checkAnswer() {
  const answer = state.answers[state.current];
  if (!answer || answer.checked) return;
  answer.checked = true;
  saveState();
  render(false);
  const feedbackTitle = document.querySelector("#feedback-title");
  feedbackTitle.focus({ preventScroll: true });
  feedbackTitle.scrollIntoView({ behavior: reducedMotion.matches ? "instant" : "smooth", block: "nearest" });
}

function retryMistakes() {
  const ids = questions.filter(question => questionStatus(question) === "wrong").map(question => question.id);
  if (!ids.length) return;
  for (const id of ids) delete state.answers[id];
  state.retry = ids;
  goTo(ids[0]);
}

document.addEventListener("change", event => {
  if (!event.target.matches('input[name="choice"]')) return;
  state.answers[state.current] = { choice: Number(event.target.value), checked: false };
  saveState();
  document.querySelector("#check-answer").disabled = false;
  updateProgress();
});

document.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button || button.disabled) return;
  if (button.dataset.goto) {
    goTo(Number(button.dataset.goto));
    return;
  }
  if (button.dataset.filter) {
    filter = button.dataset.filter;
    renderResults(false);
    area.querySelector('[data-filter="' + filter + '"]').focus();
    return;
  }
  switch (button.dataset.action) {
    case "quiz":
    case "results":
      showView(button.dataset.action);
      break;
    case "flag": toggleFlag(button); break;
    case "check": checkAnswer(); break;
    case "prev": moveBy(-1); break;
    case "next": moveBy(1); break;
    case "retry": retryMistakes(); break;
    case "reset":
      resetDialog.returnValue = "";
      resetDialog.showModal();
      break;
  }
});

resetDialog.addEventListener("close", () => {
  if (resetDialog.returnValue !== "reset") return;
  resetDialog.returnValue = "";
  state = newState();
  goTo(state.current);
});

document.addEventListener("keydown", event => {
  if (view !== "quiz" || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
      resetDialog.open || event.target.closest("input, textarea, select, button, a, summary, [contenteditable]")) return;
  if (/^[1-4]$/.test(event.key)) {
    const radio = area.querySelector("#choice-" + (Number(event.key) - 1));
    if (radio && !radio.disabled) {
      event.preventDefault();
      radio.click();
    }
  }
});

render(false);
