const cacheName = "cnxh-local-pdf";
const pdfObjectKey = "attached-file";

async function fileCache(operation) {
  const database = await new Promise((resolve, reject) => {
    const request = indexedDB.open(cacheName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("files");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction("files", operation ? "readwrite" : "readonly");
      const store = transaction.objectStore("files");
      const request = operation ? store.put(operation, pdfObjectKey) : store.get(pdfObjectKey);
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
      transaction.onerror = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

export function createPdfReader(byId) {
  const fileInput = byId("pdf-file");
  const fileLabel = byId("file-label");
  const status = byId("pdf-status");
  const description = byId("pdf-description");
  const dropArea = byId("drop-area");
  const content = byId("pdf-content");
  const stage = byId("pdf-stage");
  const canvas = byId("pdf-canvas");
  const transcript = byId("pdf-transcript");
  const pageNumber = byId("page-number");
  const before = byId("prev-page");
  const after = byId("next-page");
  const minus = byId("zoom-out");
  const plus = byId("zoom-in");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let library;
  let currentPdf;
  let page = 1;
  let zoom = 1;
  let pendingPage;
  let loadSequence = 0;
  let renderSequence = 0;
  let renderTask;
  let restoreStarted = false;
  let stageWidth = 0;

  function message(text, error = false) {
    status.textContent = text;
    status.classList.toggle("is-error", error);
  }

  function positionKey() {
    return "cnxh-pdf-page-" + currentPdf.fingerprints[0];
  }

  function rememberedPage() {
    try {
      return Number(localStorage.getItem(positionKey())) || 1;
    } catch {
      return 1;
    }
  }

  function savePage() {
    try {
      localStorage.setItem(positionKey(), String(page));
    } catch {
      // A blocked cache does not affect reading.
    }
  }

  function updateControls() {
    pageNumber.value = page;
    pageNumber.max = currentPdf.numPages;
    byId("page-total").textContent = "/ " + currentPdf.numPages;
    byId("zoom-label").textContent = Math.round(zoom * 100) + "%";
    before.disabled = page === 1;
    after.disabled = page === currentPdf.numPages;
    minus.disabled = zoom <= 0.75;
    plus.disabled = zoom >= 2;
  }

  async function drawPage(moving) {
    if (!currentPdf || stage.clientWidth === 0) return;
    const sequence = ++renderSequence;
    const document = currentPdf;
    const currentPage = page;
    if (renderTask) renderTask.cancel();
    updateControls();
    try {
      const pdfPage = await document.getPage(currentPage);
      if (sequence !== renderSequence) return;
      const base = pdfPage.getViewport({ scale: 1 });
      stageWidth = stage.clientWidth;
      const fit = Math.min(850, Math.max(170, stageWidth - 24)) / base.width;
      const viewport = pdfPage.getViewport({ scale: fit * zoom });
      const pixelRatio = Math.min(devicePixelRatio || 1, 1.75);
      const context = canvas.getContext("2d");
      canvas.width = Math.ceil(viewport.width * pixelRatio);
      canvas.height = Math.ceil(viewport.height * pixelRatio);
      canvas.style.width = viewport.width + "px";
      canvas.style.height = viewport.height + "px";
      transcript.textContent = "";
      renderTask = pdfPage.render({
        canvasContext: context,
        canvas,
        viewport,
        transform: pixelRatio === 1 ? null : [pixelRatio, 0, 0, pixelRatio, 0, 0]
      });
      await renderTask.promise;
      if (sequence !== renderSequence) return;
      renderTask = undefined;
      if (moving && !reduced.matches) {
        canvas.getAnimations().forEach(animation => animation.cancel());
        canvas.animate([{ opacity: 0.7 }, { opacity: 1 }], { duration: 230, easing: "ease-out" });
      }
      const text = await pdfPage.getTextContent();
      if (sequence !== renderSequence) return;
      transcript.textContent = text.items.map(item => item.str ? item.str + (item.hasEOL ? "\n" : " ") : "").join("").normalize("NFC").trim() ||
        "Trang này không có lớp văn bản. Bạn có thể đọc trực tiếp trên ảnh trang.";
    } catch (error) {
      if (sequence !== renderSequence || error.name === "RenderingCancelledException") return;
      message("Chưa hiển thị được trang này. Hãy thử chuyển trang hoặc chọn lại PDF.", true);
    }
  }

  async function changePage(selected) {
    if (!currentPdf) return;
    page = Math.min(currentPdf.numPages, Math.max(1, Math.trunc(selected) || page));
    savePage();
    stage.scrollTo({ top: 0, left: 0 });
    await drawPage(true);
  }

  async function openFile(file, remember) {
    if (!file || (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf"))) {
      message("Hãy chọn một tệp PDF.", true);
      return;
    }

    const sequence = ++loadSequence;
    message("Đang mở PDF…");
    try {
      const pdfjs = await (library ??= import("./vendor/pdfjs/pdf.mjs"));
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("./vendor/pdfjs/pdf.worker.mjs", import.meta.url).href;
      const bytes = await file.arrayBuffer();
      const loading = pdfjs.getDocument({ data: bytes, isEvalSupported: false, enableXfa: false, useSystemFonts: true });
      const opened = await loading.promise;
      if (sequence !== loadSequence) {
        await opened.destroy();
        return;
      }
      ++renderSequence;
      if (renderTask) renderTask.cancel();
      if (currentPdf) void currentPdf.destroy();
      currentPdf = opened;
      zoom = 1;
      page = Math.min(opened.numPages, Math.max(1, pendingPage ?? rememberedPage()));
      pendingPage = undefined;
      savePage();
      dropArea.hidden = true;
      content.hidden = false;
      fileLabel.textContent = "Đổi PDF";
      description.textContent = file.name;
      message("");
      await drawPage(false);
      if (remember && sequence === loadSequence) {
        try {
          await fileCache(file);
        } catch {
          message("PDF đang mở. Trình duyệt này yêu cầu chọn lại tệp khi bạn mở trang lần sau.");
        }
      }
    } catch {
      if (sequence === loadSequence) message("Không mở được tệp này. Hãy thử PDF khác hoặc kiểm tra tệp có mật khẩu.", true);
    }
  }

  async function show(selectedPage) {
    if (selectedPage) pendingPage = selectedPage;
    if (currentPdf) {
      if (pendingPage) {
        const target = pendingPage;
        pendingPage = undefined;
        await changePage(target);
      } else {
        await drawPage(false);
      }
      return;
    }
    if (restoreStarted) return;
    restoreStarted = true;
    const initialSequence = loadSequence;
    try {
      const file = await fileCache();
      if (file && initialSequence === loadSequence) await openFile(file, false);
    } catch {
      // Selecting a file remains available without IndexedDB.
    }
  }

  fileInput.addEventListener("change", () => {
    const file = fileInput.files[0];
    fileInput.value = "";
    if (file) void openFile(file, true);
  });
  dropArea.addEventListener("dragover", event => {
    event.preventDefault();
    dropArea.classList.add("is-dragging");
  });
  dropArea.addEventListener("dragleave", () => dropArea.classList.remove("is-dragging"));
  dropArea.addEventListener("drop", event => {
    event.preventDefault();
    dropArea.classList.remove("is-dragging");
    const file = event.dataTransfer.files[0];
    if (file) void openFile(file, true);
  });
  before.addEventListener("click", () => void changePage(page - 1));
  after.addEventListener("click", () => void changePage(page + 1));
  pageNumber.addEventListener("change", () => void changePage(Number(pageNumber.value)));
  minus.addEventListener("click", () => {
    zoom = Math.max(0.75, zoom - 0.25);
    void drawPage(false);
  });
  plus.addEventListener("click", () => {
    zoom = Math.min(2, zoom + 0.25);
    void drawPage(false);
  });
  new ResizeObserver(() => {
    if (stage.clientWidth > 0 && stage.clientWidth !== stageWidth) void drawPage(false);
  }).observe(stage);

  return { show };
}
