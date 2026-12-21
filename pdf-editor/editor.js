// SPDX-License-Identifier: GPL-3.0-only
import '../gesture-reader/pdf-compat.js';
import {Resources} from '../gesture-reader/gestures.js';
let pdfjsLib;
async function startEngine() {
  pdfjsLib = await import('../gesture-reader/pdfjs/pdf.mjs');
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('../gesture-reader/pdf-worker.js', import.meta.url).href;
}

let language = new URLSearchParams(location.search).get('lang') === 'ar' ? 'ar' : 'en';
const t = (en, ar) => language === 'ar' ? ar : en;
const $ = (id) => document.getElementById(id);
const els = {
  openBtn: $('openBtn'), saveBtn: $('saveBtn'), undoBtn: $('undoBtn'), redoBtn: $('redoBtn'),
  pdfInput: $('pdfInput'), imageInput: $('imageInput'), fileName: $('fileName'), pageCount: $('pageCount'),
  thumbs: $('thumbs'), viewer: $('viewer'), canvasArea: $('canvasArea'), canvasWrap: $('canvasWrap'), emptyState: $('emptyState'),
  pdfCanvas: $('pdfCanvas'), overlayCanvas: $('overlayCanvas'), loading: $('loading'), loadingText: $('loadingText'),
  zoomOutBtn: $('zoomOutBtn'), zoomInBtn: $('zoomInBtn'), zoomLabel: $('zoomLabel'), fitBtn: $('fitBtn'),
  moveUpBtn: $('moveUpBtn'), moveDownBtn: $('moveDownBtn'), duplicateBtn: $('duplicateBtn'),
  rotateLeftBtn: $('rotateLeftBtn'), rotateRightBtn: $('rotateRightBtn'), deletePageBtn: $('deletePageBtn'),
  imageBtn: $('imageBtn'), textInput: $('textInput'), fontSizeInput: $('fontSizeInput'), lineWidthInput: $('lineWidthInput'),
  colorInput: $('colorInput'), opacityInput: $('opacityInput'), selectionInfo: $('selectionInfo'),
  bringFrontBtn: $('bringFrontBtn'), sendBackBtn: $('sendBackBtn'), deleteSelectionBtn: $('deleteSelectionBtn'),
  status: $('status'), pageIndicator: $('pageIndicator')
};

let sourceBytes = null;
let pdfJsDoc = null;
let originalFileName = 'document.pdf';
let pages = [];
let currentPageIndex = 0;
let currentPdfPage = null;
let viewport = null;
let fitScale = 1;
let zoomFactor = 1;
let currentTool = 'select';
let selectedAnnotationId = null;
let interaction = null;
let tempShape = null;
let renderToken = 0;
let painting;
let undoStack = [];
let redoStack = [];
let nextAnnotationId = 1;

const message = (en, ar) => ({en, ar});
let lastMessage = null;
function setStatus(value, type = '') {
  lastMessage = value;
  els.status.textContent = value[language];
  els.status.className = 'status ' + (type === 'ok' ? 'status-ok' : type === 'warn' ? 'status-warn' : '');
}
function setLoading(show, text = t(`Processing…`, 'جارٍ المعالجة...')) {
  els.loadingText.textContent = text;
  els.loading.classList.toggle('show', show);
  $('language').disabled = show;
}
function deepClone(value) { return JSON.parse(JSON.stringify(value)); }
function normalizedRotation(deg) { return ((deg % 360) + 360) % 360; }
function currentPageState() { return pages[currentPageIndex] || null; }
function snapshot() {
  undoStack.push(JSON.stringify({ pages, currentPageIndex, selectedAnnotationId }));
  if (undoStack.length > 60) undoStack.shift();
  redoStack = [];
  updateHistoryButtons();
}
function restoreSnapshot(serialized) {
  const state = JSON.parse(serialized);
  pages = state.pages;
  currentPageIndex = Math.min(state.currentPageIndex, pages.length - 1);
  selectedAnnotationId = state.selectedAnnotationId;
  renderThumbnails();
  renderCurrentPage();
  updateUIState();
}
function undo() {
  if (!undoStack.length) return;
  redoStack.push(JSON.stringify({ pages, currentPageIndex, selectedAnnotationId }));
  restoreSnapshot(undoStack.pop());
}
function redo() {
  if (!redoStack.length) return;
  undoStack.push(JSON.stringify({ pages, currentPageIndex, selectedAnnotationId }));
  restoreSnapshot(redoStack.pop());
}
function updateHistoryButtons() {
  els.undoBtn.disabled = !undoStack.length;
  els.redoBtn.disabled = !redoStack.length;
}
function enableDocumentControls(enabled) {
  [els.saveBtn, els.zoomOutBtn, els.zoomInBtn, els.fitBtn, els.moveUpBtn, els.moveDownBtn,
   els.duplicateBtn, els.rotateLeftBtn, els.rotateRightBtn, els.deletePageBtn].forEach(b => b.disabled = !enabled);
}
function updateUIState() {
  const hasDoc = pages.length > 0;
  enableDocumentControls(hasDoc);
  els.pageCount.textContent = pages.length;
  els.imageBtn.disabled = !hasDoc;
  els.pageIndicator.textContent = hasDoc ? t(`Page ${currentPageIndex + 1} of ${pages.length}`, `صفحة ${currentPageIndex + 1} من ${pages.length}`) : '—';
  els.moveUpBtn.disabled = !hasDoc || currentPageIndex === 0;
  els.moveDownBtn.disabled = !hasDoc || currentPageIndex === pages.length - 1;
  const selected = getSelectedAnnotation();
  els.deleteSelectionBtn.disabled = !selected;
  els.bringFrontBtn.disabled = !selected;
  els.sendBackBtn.disabled = !selected;
  if (!selected) {
    els.selectionInfo.textContent = t(`No item selected.`, 'لم يتم تحديد عنصر.');
  } else {
    const names = { text: t(`Text`, 'نص'), image: t(`Image or signature`, 'صورة/توقيع'), draw: t(`Drawing`, 'رسم حر'), rect: t(`Rectangle`, 'مستطيل'), whiteout: t(`Cover`, 'تغطية') };
    els.selectionInfo.textContent = t(`${names[selected.type] || selected.type} selected. Drag to move it. Use the corner handle to resize it.`, `العنصر المحدد: ${names[selected.type] || selected.type}. اسحبه لتحريكه، واسحب المربع الصغير لتغيير حجمه.`);
    if (selected.type === 'draw') els.selectionInfo.textContent = t('Drawing selected. Drag to move it.', 'الرسم محدد. اسحبه لتحريكه.');
    if (selected.color) els.colorInput.value = selected.color;
    if (selected.opacity != null) els.opacityInput.value = Math.round(selected.opacity * 100);
    if (selected.lineWidth) els.lineWidthInput.value = selected.lineWidth;
    if (selected.type === 'text') {
      els.textInput.value = selected.text;
      els.fontSizeInput.value = selected.fontSize;
    }
  }
  updateHistoryButtons();
}
function getSelectedAnnotation() {
  const page = currentPageState();
  return page ? page.annotations.find(a => a.id === selectedAnnotationId) || null : null;
}
function getTotalRotation(pageState) {
  return normalizedRotation((pageState.baseRotation || 0) + (pageState.rotationDelta || 0));
}

async function loadPdf(file) {
  if (!file) return;
  setLoading(true, t(`Opening PDF…`, 'جارٍ فتح ملف PDF...'));
  try {
    const arrayBuffer = await file.arrayBuffer();
    const incoming = new Uint8Array(arrayBuffer);
    const doc = await pdfjsLib.getDocument({data: incoming.slice(), BinaryDataFactory: Resources, useWorkerFetch: false, enableXfa: false, isEvalSupported: false}).promise;
    if (!doc.numPages) throw Error(t('No pages found.', 'الملف بلا صفحات.'));
    const freshPages = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const p = await doc.getPage(i);
      const view = p.view;
      freshPages.push({
        key: `p-${Date.now()}-${i}`,
        sourceIndex: i - 1,
        baseRotation: p.rotate || 0,
        rotationDelta: 0,
        width: Math.abs(view[2] - view[0]),
        height: Math.abs(view[3] - view[1]),
        annotations: []
      });
    }
    const previous = pdfJsDoc;
    pdfJsDoc = doc;
    sourceBytes = incoming;
    pages = freshPages;
    originalFileName = file.name || 'document.pdf';
    previous?.destroy().catch(() => {});
    currentPageIndex = 0;
    selectedAnnotationId = null;
    undoStack = [];
    redoStack = [];
    zoomFactor = 1;
    els.fileName.textContent = originalFileName;
    els.emptyState.hidden = true;
    els.canvasWrap.hidden = false;
    await renderThumbnails();
    await renderCurrentPage();
    updateUIState();
    setStatus(message(`Opened ${originalFileName} · ${pages.length} page${pages.length===1?"":"s"}`, `تم فتح ${originalFileName} — عدد الصفحات: ${pages.length}`), 'ok');
  } catch (error) {
    console.error(error);
    setStatus(message(`Could not open this PDF. It may be damaged or password-protected.`, 'تعذر فتح الملف. قد يكون محمياً بكلمة مرور أو تالفاً.'), 'warn');
    alert(t(`Unable to open the PDF.\n`, 'تعذر فتح ملف PDF.\n') + (error.message || error));
  } finally {
    setLoading(false);
  }
}

async function renderCurrentPage() {
  if (!pages.length) return;
  const token = ++renderToken;
  const state = currentPageState();
  setLoading(true, t(`Rendering the page…`, 'جارٍ عرض الصفحة...'));
  try {
    const nextPage = await pdfJsDoc.getPage(state.sourceIndex + 1);
    if (token !== renderToken) return;
    if (painting) {
      painting.cancel();
      await painting.promise.catch(() => {});
      if (token !== renderToken) return;
    }
    currentPdfPage = nextPage;
    const rotation = getTotalRotation(state);
    const unitViewport = currentPdfPage.getViewport({ scale: 1, rotation });
    const availableWidth = Math.max(100, els.viewer.clientWidth - (innerWidth<=800 ? 30 : 70));
    const availableHeight = Math.max(150, els.viewer.clientHeight - (innerWidth<=800 ? 75 : 105));
    fitScale = Math.min(availableWidth / unitViewport.width, availableHeight / unitViewport.height, 1.8);
    const renderScale = Math.max(.2, fitScale * zoomFactor);
    viewport = currentPdfPage.getViewport({ scale: renderScale, rotation });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    els.pdfCanvas.width = Math.floor(viewport.width * dpr);
    els.pdfCanvas.height = Math.floor(viewport.height * dpr);
    els.pdfCanvas.style.width = `${viewport.width}px`;
    els.pdfCanvas.style.height = `${viewport.height}px`;
    els.overlayCanvas.width = Math.floor(viewport.width * dpr);
    els.overlayCanvas.height = Math.floor(viewport.height * dpr);
    els.overlayCanvas.style.width = `${viewport.width}px`;
    els.overlayCanvas.style.height = `${viewport.height}px`;
    els.canvasWrap.style.width = `${viewport.width}px`;
    els.canvasWrap.style.height = `${viewport.height}px`;

    const ctx = els.pdfCanvas.getContext('2d', { alpha: false });
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0, 0, els.pdfCanvas.width, els.pdfCanvas.height);
    painting = currentPdfPage.render({ canvasContext: ctx, viewport, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null });
    await painting.promise;
    if (token !== renderToken) return;
    renderOverlay();
    els.zoomLabel.textContent = `${Math.round(zoomFactor * 100)}%`;
    document.querySelectorAll('.thumb').forEach((el, i) => el.classList.toggle('active', i === currentPageIndex));
    updateUIState();
  } catch (error) {
    if (token !== renderToken) return;
    console.error(error);
    setStatus(message(`Could not display this page.`, 'حدث خطأ أثناء عرض الصفحة.'), 'warn');
  } finally {
    if (token === renderToken) { painting=null; setLoading(false); }
  }
}

async function renderThumbnails() {
  els.thumbs.innerHTML = '';
  const tasks = pages.map(async (state, index) => {
    const box = document.createElement('div');
    box.className = 'thumb' + (index === currentPageIndex ? ' active' : '');
    box.dataset.index = index;
    const canvas = document.createElement('canvas');
    const label = document.createElement('div');
    label.className = 'thumb-label';
    label.textContent = t(`Page ${index + 1}`, `صفحة ${index + 1}`);
    box.append(canvas, label);
    box.addEventListener('click', () => {
      currentPageIndex = Number(box.dataset.index);
      selectedAnnotationId = null;
      renderCurrentPage();
    });
    els.thumbs.appendChild(box);
    try {
      const p = await pdfJsDoc.getPage(state.sourceIndex + 1);
      const vp1 = p.getViewport({ scale: 1, rotation: getTotalRotation(state) });
      const scale = Math.min(155 / vp1.width, 190 / vp1.height);
      const vp = p.getViewport({ scale, rotation: getTotalRotation(state) });
      canvas.width = Math.max(1, Math.floor(vp.width));
      canvas.height = Math.max(1, Math.floor(vp.height));
      await p.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
    } catch (e) { console.warn('Thumbnail error', e); }
  });
  await Promise.all(tasks);
  els.pageCount.textContent = pages.length;
}

function pdfToView(x, y) {
  return viewport.convertToViewportPoint(x, y);
}
function viewToPdf(x, y) {
  return viewport.convertToPdfPoint(x, y);
}
function annotationViewBox(ann) {
  if (ann.type === 'draw') {
    const pts = ann.points.map(p => pdfToView(p.x, p.y));
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs)-Math.min(...xs), h: Math.max(...ys)-Math.min(...ys) };
  }
  const corners = [
    pdfToView(ann.x, ann.y),
    pdfToView(ann.x + ann.width, ann.y),
    pdfToView(ann.x, ann.y - ann.height),
    pdfToView(ann.x + ann.width, ann.y - ann.height)
  ];
  const xs = corners.map(p => p[0]), ys = corners.map(p => p[1]);
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs)-Math.min(...xs), h: Math.max(...ys)-Math.min(...ys) };
}
function containsArabic(text) { return /[\u0600-\u06FF\u0750-\u077F]/.test(text); }
function hexToRgba(hex, alpha = 1) {
  const h = hex.replace('#','');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c+c).join('') : h, 16);
  return `rgba(${(n>>16)&255},${(n>>8)&255},${n&255},${alpha})`;
}
function renderOverlay() {
  if (!viewport) return;
  const canvas = els.overlayCanvas;
  const dpr = canvas.width / parseFloat(canvas.style.width || canvas.width);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,parseFloat(canvas.style.width),parseFloat(canvas.style.height));
  const page = currentPageState();
  if (!page) return;

  for (const ann of page.annotations) drawAnnotation(ctx, ann);
  if (tempShape) drawAnnotation(ctx, tempShape, true);
  const selected = getSelectedAnnotation();
  if (selected) drawSelection(ctx, selected);
}
function drawAnnotation(ctx, ann, temporary = false) {
  ctx.save();
  ctx.globalAlpha = ann.opacity == null ? 1 : ann.opacity;
  if (ann.type === 'draw') {
    if (ann.points.length < 2) return ctx.restore();
    ctx.strokeStyle = ann.color || '#111827';
    ctx.lineWidth = (ann.lineWidth || 2) * viewport.scale;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    ann.points.forEach((p,i) => {
      const v = pdfToView(p.x,p.y);
      if (!i) ctx.moveTo(v[0],v[1]); else ctx.lineTo(v[0],v[1]);
    });
    ctx.stroke();
  } else {
    const box = annotationViewBox(ann);
    if (ann.type === 'whiteout') {
      ctx.fillStyle = '#ffffff'; ctx.fillRect(box.x,box.y,box.w,box.h);
      if (temporary) { ctx.strokeStyle='#98a2b3'; ctx.setLineDash([5,4]); ctx.strokeRect(box.x,box.y,box.w,box.h); }
    } else if (ann.type === 'rect') {
      ctx.strokeStyle = ann.color || '#111827';
      ctx.lineWidth = (ann.lineWidth || 2) * viewport.scale;
      ctx.strokeRect(box.x,box.y,box.w,box.h);
    } else if (ann.type === 'image') {
      if (ann.imageObject && ann.imageObject.complete) ctx.drawImage(ann.imageObject, box.x, box.y, box.w, box.h);
      else if (ann.dataUrl) {
        const img = new Image(); img.onload = () => { ann.imageObject = img; renderOverlay(); }; img.src = ann.dataUrl;
      }
    } else if (ann.type === 'text') {
      const lines = String(ann.text || '').split(/\r?\n/);
      const fontPx = ann.fontSize * viewport.scale;
      const lineHeight = fontPx * 1.28;
      ctx.font = `${fontPx}px Tahoma, Arial, sans-serif`;
      ctx.fillStyle = ann.color || '#111827';
      ctx.textBaseline = 'top';
      const rtl = containsArabic(ann.text || '');
      ctx.direction = rtl ? 'rtl' : 'ltr';
      ctx.textAlign = rtl ? 'right' : 'left';
      const tx = rtl ? box.x + box.w : box.x;
      lines.forEach((line,i) => ctx.fillText(line, tx, box.y + i*lineHeight));
    }
  }
  ctx.restore();
}
function drawSelection(ctx, ann) {
  const b = annotationViewBox(ann);
  ctx.save();
  ctx.strokeStyle = '#0b84a5'; ctx.lineWidth = 1.5; ctx.setLineDash([5,3]);
  ctx.strokeRect(b.x-3,b.y-3,b.w+6,b.h+6);
  ctx.setLineDash([]); ctx.fillStyle = '#0b84a5';
  ctx.fillRect(b.x+b.w-5,b.y+b.h-5,10,10);
  ctx.restore();
}
function getPointer(event) {
  const rect = els.overlayCanvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}
function hitTest(point) {
  const anns = currentPageState().annotations;
  for (let i = anns.length - 1; i >= 0; i--) {
    const b = annotationViewBox(anns[i]);
    if (point.x >= b.x-6 && point.x <= b.x+b.w+6 && point.y >= b.y-6 && point.y <= b.y+b.h+6) return anns[i];
  }
  return null;
}
function isResizeHandle(point, ann) {
  const b = annotationViewBox(ann);
  return Math.abs(point.x-(b.x+b.w)) <= 13 && Math.abs(point.y-(b.y+b.h)) <= 13;
}
function addAnnotation(ann) {
  snapshot();
  ann.id = nextAnnotationId++;
  currentPageState().annotations.push(ann);
  selectedAnnotationId = ann.id;
  currentTool = 'select';
  updateToolButtons();
  renderOverlay(); updateUIState();
}
function currentStyle() {
  return {
    color: els.colorInput.value,
    opacity: Math.max(.1, Math.min(1, Number(els.opacityInput.value || 100)/100)),
    lineWidth: Math.max(.5, Number(els.lineWidthInput.value || 2))
  };
}
function measureText(text, fontSize) {
  const c = document.createElement('canvas'); const ctx = c.getContext('2d');
  ctx.font = `${fontSize}px Tahoma, Arial, sans-serif`;
  const lines = String(text).split(/\r?\n/);
  return { width: Math.max(10, ...lines.map(l => ctx.measureText(l || ' ').width)), height: Math.max(fontSize*1.28, lines.length*fontSize*1.28) };
}

els.overlayCanvas.addEventListener('pointerdown', (event) => {
  if (!pages.length || !viewport) return;
  // Apply pending form edits before changing the selection or recording undo.
  if (document.activeElement?.matches('.properties input, .properties textarea')) {
    document.activeElement.blur();
  }
  const p = getPointer(event);
  els.overlayCanvas.setPointerCapture(event.pointerId);
  if (currentTool === 'select') {
    const hit = hitTest(p);
    if (!hit) { selectedAnnotationId = null; renderOverlay(); updateUIState(); return; }
    selectedAnnotationId = hit.id;
    const pdfPoint = viewToPdf(p.x,p.y);
    interaction = {
      type: isResizeHandle(p, hit) && hit.type !== 'draw' ? 'resize' : 'move',
      annId: hit.id, startPdf: {x:pdfPoint[0],y:pdfPoint[1]}, original: deepClone(hit), changed:false
    };
    renderOverlay(); updateUIState();
  } else if (currentTool === 'text') {
    const text = els.textInput.value.trim();
    if (!text) { setStatus(message(`Enter text in the text box first.`, 'اكتب النص أولاً في مربع النص.'), 'warn'); return; }
    const fontSize = Math.max(6, Number(els.fontSizeInput.value || 18));
    const m = measureText(text, fontSize);
    const pdfPoint = viewToPdf(p.x,p.y);
    addAnnotation({ type:'text', x:pdfPoint[0], y:pdfPoint[1], width:m.width, height:m.height, text, fontSize, ...currentStyle() });
    setStatus(message(`Text added. Drag it to reposition it.`, 'تمت إضافة النص. يمكنك سحبه لتغيير مكانه.'), 'ok');
  } else if (currentTool === 'draw') {
    const pdfPoint = viewToPdf(p.x,p.y);
    interaction = { type:'draw', points:[{x:pdfPoint[0],y:pdfPoint[1]}] };
    tempShape = { type:'draw', points:interaction.points, ...currentStyle() };
  } else if (currentTool === 'whiteout' || currentTool === 'rect') {
    const pdfPoint = viewToPdf(p.x,p.y);
    interaction = { type:'shape', shapeType:currentTool, start:{x:pdfPoint[0],y:pdfPoint[1]}, end:{x:pdfPoint[0],y:pdfPoint[1]} };
    tempShape = rectFromPoints(currentTool, interaction.start, interaction.end);
  }
});

els.overlayCanvas.addEventListener('pointermove', (event) => {
  if (!interaction || !viewport) return;
  const p = getPointer(event);
  const pdfPointArray = viewToPdf(p.x,p.y);
  const pdfPoint = {x:pdfPointArray[0],y:pdfPointArray[1]};
  if (interaction.type === 'move' || interaction.type === 'resize') {
    const ann = currentPageState().annotations.find(a => a.id === interaction.annId);
    if (!ann) return;
    if (interaction.type === 'move') {
      ann.x = interaction.original.x + (pdfPoint.x - interaction.startPdf.x);
      ann.y = interaction.original.y + (pdfPoint.y - interaction.startPdf.y);
      if (ann.type === 'draw') {
        const dx = pdfPoint.x - interaction.startPdf.x, dy = pdfPoint.y - interaction.startPdf.y;
        ann.points = interaction.original.points.map(pt => ({x:pt.x+dx,y:pt.y+dy}));
      }
    } else {
      ann.width = Math.max(5, Math.abs(pdfPoint.x - ann.x));
      ann.height = Math.max(5, Math.abs(ann.y - pdfPoint.y));
    }
    interaction.changed = true;
    renderOverlay();
  } else if (interaction.type === 'draw') {
    interaction.points.push(pdfPoint);
    tempShape.points = interaction.points;
    renderOverlay();
  } else if (interaction.type === 'shape') {
    interaction.end = pdfPoint;
    tempShape = rectFromPoints(interaction.shapeType, interaction.start, interaction.end);
    renderOverlay();
  }
});

els.overlayCanvas.addEventListener('pointerup', (event) => {
  if (!interaction) return;
  if ((interaction.type === 'move' || interaction.type === 'resize') && interaction.changed) {
    const changed = deepClone(currentPageState().annotations.find(a => a.id === interaction.annId));
    const currentState = { pages: deepClone(pages), currentPageIndex, selectedAnnotationId };
    const ann = currentPageState().annotations.find(a => a.id === interaction.annId);
    Object.assign(ann, interaction.original);
    undoStack.push(JSON.stringify({ pages, currentPageIndex, selectedAnnotationId }));
    Object.assign(ann, changed);
    redoStack = [];
    updateHistoryButtons();
  } else if (interaction.type === 'draw' && interaction.points.length > 1) {
    snapshot();
    const ann = { id:nextAnnotationId++, type:'draw', points:interaction.points, ...currentStyle() };
    currentPageState().annotations.push(ann); selectedAnnotationId = ann.id;
  } else if (interaction.type === 'shape') {
    const ann = rectFromPoints(interaction.shapeType, interaction.start, interaction.end);
    if (ann.width > 2 && ann.height > 2) {
      snapshot(); ann.id = nextAnnotationId++; currentPageState().annotations.push(ann); selectedAnnotationId = ann.id;
    }
  }
  interaction = null; tempShape = null; renderOverlay(); updateUIState();
});

function rectFromPoints(type, a, b) {
  return {
    type, x:Math.min(a.x,b.x), y:Math.max(a.y,b.y), width:Math.abs(b.x-a.x), height:Math.abs(b.y-a.y), ...currentStyle()
  };
}
function updateToolButtons() {
  document.querySelectorAll('.tool-btn[data-tool]').forEach(b => b.classList.toggle('active', b.dataset.tool === currentTool));
  els.overlayCanvas.style.cursor = currentTool === 'select' ? 'default' : currentTool === 'text' ? 'text' : 'crosshair';
}

document.querySelectorAll('.tool-btn[data-tool]').forEach(btn => btn.addEventListener('click', () => {
  currentTool = btn.dataset.tool;
  if (currentTool === 'whiteout') setStatus(message('Cover leaves the original content recoverable. Do not use it to redact sensitive data.', 'التغطية لا تحذف المحتوى الأصلي. لا تستخدمها لحجب معلومات سرّية.'), 'warn');
  selectedAnnotationId = currentTool === 'select' ? selectedAnnotationId : null;
  updateToolButtons(); renderOverlay(); updateUIState();
}));

els.openBtn.addEventListener('click', () => els.pdfInput.click());
els.pdfInput.addEventListener('change', e => {const file=e.target.files[0]; e.target.value=''; loadPdf(file);});
els.undoBtn.addEventListener('click', undo);
els.redoBtn.addEventListener('click', redo);
els.zoomInBtn.addEventListener('click', () => { zoomFactor = Math.min(4, zoomFactor + .15); renderCurrentPage(); });
els.zoomOutBtn.addEventListener('click', () => { zoomFactor = Math.max(.25, zoomFactor - .15); renderCurrentPage(); });
els.fitBtn.addEventListener('click', () => { zoomFactor = 1; renderCurrentPage(); });

els.moveUpBtn.addEventListener('click', () => movePage(-1));
els.moveDownBtn.addEventListener('click', () => movePage(1));
function movePage(direction) {
  const target = currentPageIndex + direction;
  if (target < 0 || target >= pages.length) return;
  snapshot(); [pages[currentPageIndex], pages[target]] = [pages[target], pages[currentPageIndex]]; currentPageIndex = target;
  renderThumbnails(); renderCurrentPage();
}
els.duplicateBtn.addEventListener('click', () => {
  if (!pages.length) return; snapshot();
  const copy = deepClone(currentPageState()); copy.key = `copy-${Date.now()}`;
  copy.annotations.forEach(a => a.id = nextAnnotationId++);
  pages.splice(currentPageIndex + 1, 0, copy); currentPageIndex++;
  selectedAnnotationId = null; renderThumbnails(); renderCurrentPage(); setStatus(message(`Page duplicated.`, 'تم نسخ الصفحة.'), 'ok');
});
els.rotateLeftBtn.addEventListener('click', () => rotatePage(-90));
els.rotateRightBtn.addEventListener('click', () => rotatePage(90));
function rotatePage(deg) {
  if (!pages.length) return; snapshot();
  currentPageState().rotationDelta = normalizedRotation(currentPageState().rotationDelta + deg);
  selectedAnnotationId = null; renderThumbnails(); renderCurrentPage(); setStatus(message(`Page rotated. Check the position of your edits before saving.`, 'تم تدوير الصفحة. راجع مواضع العناصر المضافة قبل الحفظ.'), 'ok');
}
els.deletePageBtn.addEventListener('click', () => {
  if (!pages.length) return;
  if (pages.length === 1) return alert(t(`A PDF must have at least one page.`, 'لا يمكن حذف الصفحة الوحيدة.'));
  if (!confirm(t(`Delete page ${currentPageIndex + 1}?`, `حذف الصفحة ${currentPageIndex + 1}؟`))) return;
  snapshot(); pages.splice(currentPageIndex,1); currentPageIndex = Math.min(currentPageIndex, pages.length-1); selectedAnnotationId=null;
  renderThumbnails(); renderCurrentPage(); setStatus(message(`Page deleted.`, 'تم حذف الصفحة.'), 'ok');
});

els.imageBtn.addEventListener('click', () => els.imageInput.click());
els.imageInput.addEventListener('change', async e => {
  const file = e.target.files[0]; if (!file || !pages.length) return;
  try {
    const dataUrl = await normalizeImageToPng(file);
    const img = await loadImage(dataUrl);
    const page = currentPageState();
    const width = Math.min(page.width * .35, 220);
    const height = width * img.naturalHeight / img.naturalWidth;
    addAnnotation({ type:'image', x:(page.width-width)/2, y:(page.height+height)/2, width, height, dataUrl, imageObject:img, opacity:1 });
    setStatus(message(`Image placed in the middle of the page.`, 'تمت إضافة الصورة/التوقيع في منتصف الصفحة.'), 'ok');
  } catch (err) { alert(t(`Could not read the image.`, 'تعذر قراءة الصورة.')); }
  e.target.value = '';
});
function loadImage(src) { return new Promise((resolve,reject) => { const i=new Image(); i.onload=()=>resolve(i); i.onerror=reject; i.src=src; }); }
async function normalizeImageToPng(file) {
  const src = await new Promise((resolve,reject) => { const r=new FileReader(); r.onload=()=>resolve(r.result); r.onerror=reject; r.readAsDataURL(file); });
  const img = await loadImage(src); const c=document.createElement('canvas'); c.width=img.naturalWidth; c.height=img.naturalHeight;
  c.getContext('2d').drawImage(img,0,0); return c.toDataURL('image/png');
}

els.deleteSelectionBtn.addEventListener('click', deleteSelected);
function deleteSelected() {
  const page=currentPageState(); const idx=page?.annotations.findIndex(a=>a.id===selectedAnnotationId) ?? -1;
  if (idx<0) return; snapshot(); page.annotations.splice(idx,1); selectedAnnotationId=null; renderOverlay(); updateUIState();
}
els.bringFrontBtn.addEventListener('click', () => reorderSelected(1));
els.sendBackBtn.addEventListener('click', () => reorderSelected(-1));
function reorderSelected(direction) {
  const anns=currentPageState().annotations; const idx=anns.findIndex(a=>a.id===selectedAnnotationId); if(idx<0)return;
  snapshot(); const [a]=anns.splice(idx,1); direction>0?anns.push(a):anns.unshift(a); renderOverlay();
}

['textInput','fontSizeInput','lineWidthInput','colorInput','opacityInput'].forEach(id => els[id].addEventListener('change', applyPropertiesToSelected));
function applyPropertiesToSelected() {
  const ann=getSelectedAnnotation(); if(!ann)return;
  snapshot();
  ann.color=els.colorInput.value; ann.opacity=Math.max(.1,Math.min(1,Number(els.opacityInput.value||100)/100)); ann.lineWidth=Math.max(.5,Number(els.lineWidthInput.value||2));
  if(ann.type==='text') {
    ann.text=els.textInput.value; ann.fontSize=Math.max(6,Number(els.fontSizeInput.value||18));
    const m=measureText(ann.text,ann.fontSize); ann.width=m.width; ann.height=m.height;
  }
  renderOverlay(); updateUIState();
}

function dataUrlBytes(dataUrl) {
  const base64=dataUrl.split(',')[1]; const bin=atob(base64); const out=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++) out[i]=bin.charCodeAt(i); return out;
}
function pdfColor(hex) {
  const h=hex.replace('#',''); const n=parseInt(h.length===3?h.split('').map(c=>c+c).join(''):h,16);
  return PDFLib.rgb(((n>>16)&255)/255,((n>>8)&255)/255,(n&255)/255);
}
function textToPngDataUrl(ann) {
  const scale=4; const width=Math.max(2,Math.ceil(ann.width*scale)); const height=Math.max(2,Math.ceil(ann.height*scale));
  const c=document.createElement('canvas'); c.width=width; c.height=height; const ctx=c.getContext('2d');
  ctx.clearRect(0,0,width,height); ctx.font=`${ann.fontSize*scale}px Tahoma, Arial, sans-serif`; ctx.fillStyle=ann.color||'#111827'; ctx.textBaseline='top';
  const rtl=containsArabic(ann.text||''); ctx.direction=rtl?'rtl':'ltr'; ctx.textAlign=rtl?'right':'left';
  const x=rtl?width:0; const lineHeight=ann.fontSize*1.28*scale;
  String(ann.text||'').split(/\r?\n/).forEach((line,i)=>ctx.fillText(line,x,i*lineHeight));
  return c.toDataURL('image/png');
}

async function savePdf() {
  if (!sourceBytes || !pages.length) return;
  setLoading(true, t(`Creating your edited copy…`, 'جارٍ إنشاء النسخة المعدلة...'));
  try {
    const srcDoc = await PDFLib.PDFDocument.load(sourceBytes, { ignoreEncryption: false, updateMetadata: false });
    const outDoc = await PDFLib.PDFDocument.create();
    outDoc.setProducer('Local PDF Editor');
    outDoc.setCreator('Local PDF Editor');

    for (let i=0; i<pages.length; i++) {
      els.loadingText.textContent = t(`Processing page ${i+1} of ${pages.length}…`, `جارٍ معالجة الصفحة ${i+1} من ${pages.length}...`);
      const state=pages[i];
      const [copied] = await outDoc.copyPages(srcDoc,[state.sourceIndex]);
      outDoc.addPage(copied);
      const page=outDoc.getPage(outDoc.getPageCount()-1);
      page.setRotation(PDFLib.degrees(getTotalRotation(state)));

      for (const ann of state.annotations) {
        const opacity=ann.opacity==null?1:ann.opacity;
        if (ann.type==='whiteout') {
          page.drawRectangle({x:ann.x,y:ann.y-ann.height,width:ann.width,height:ann.height,color:PDFLib.rgb(1,1,1),opacity:1});
        } else if (ann.type==='rect') {
          page.drawRectangle({x:ann.x,y:ann.y-ann.height,width:ann.width,height:ann.height,borderColor:pdfColor(ann.color||'#111827'),borderWidth:ann.lineWidth||2,borderOpacity:opacity});
        } else if (ann.type==='draw') {
          for(let j=1;j<ann.points.length;j++) {
            page.drawLine({start:ann.points[j-1],end:ann.points[j],thickness:ann.lineWidth||2,color:pdfColor(ann.color||'#111827'),opacity,lineCap:PDFLib.LineCapStyle.Round});
          }
        } else if (ann.type==='image') {
          const img=await outDoc.embedPng(dataUrlBytes(ann.dataUrl));
          page.drawImage(img,{x:ann.x,y:ann.y-ann.height,width:ann.width,height:ann.height,opacity});
        } else if (ann.type==='text') {
          const img=await outDoc.embedPng(dataUrlBytes(textToPngDataUrl(ann)));
          page.drawImage(img,{x:ann.x,y:ann.y-ann.height,width:ann.width,height:ann.height,opacity});
        }
      }
    }
    const bytes=await outDoc.save({useObjectStreams:true,addDefaultPage:false});
    const blob=new Blob([bytes],{type:'application/pdf'});
    const a=document.createElement('a'); a.href=URL.createObjectURL(blob);
    const base=originalFileName.replace(/\.pdf$/i,''); a.download=`${base}_edited.pdf`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),1500);
    setStatus(message(`Edited copy created. Check your downloads.`, 'تم إنشاء النسخة المعدلة وتنزيلها بنجاح.'), 'ok');
  } catch(error) {
    console.error(error); alert(t(`Unable to save the PDF. It may be encrypted or use an unsupported format.\n`, 'تعذر حفظ الملف. قد يكون PDF محمياً أو يحتوي بنية غير مدعومة.\n')+(error.message||error));
    setStatus(message(`Could not save your copy.`, 'فشل حفظ الملف.'), 'warn');
  } finally { setLoading(false); }
}
els.saveBtn.addEventListener('click', savePdf);

window.addEventListener('keydown', e => {
  if ((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='s') { e.preventDefault(); savePdf(); }
  if (e.target.matches('input, textarea')) return;
  if ((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='z') { e.preventDefault(); e.shiftKey?redo():undo(); }
  if ((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='y') { e.preventDefault(); redo(); }
  if ((e.key==='Delete'||e.key==='Backspace') && document.activeElement.tagName!=='TEXTAREA' && document.activeElement.tagName!=='INPUT') deleteSelected();
});
window.addEventListener('resize', () => { if (pages.length) renderCurrentPage(); });

function applyLanguage() {
  const root = document.documentElement;
  root.lang = language;
  root.dir = t('ltr', 'rtl');
  const draft = els.textInput.value;
  document.querySelectorAll('[data-en]').forEach(node => {
    node.textContent = node.dataset[language];
  });
  document.querySelectorAll('[data-title-en]').forEach(node => {
    node.title = node.getAttribute('data-title-' + language);
    node.setAttribute('aria-label', node.title);
  });
  els.textInput.placeholder = els.textInput.getAttribute('data-placeholder-' + language);
  $('language').textContent = t('العربية','English');
  $('language').lang = t('ar','en');
  document.querySelectorAll('.thumb-label').forEach((node,i) => {
    node.textContent = t('Page ', 'صفحة ') + (i+1);
  });
  if (sourceBytes) els.fileName.textContent = originalFileName;
  if (lastMessage) els.status.textContent = lastMessage[language];
  updateToolButtons();
  updateUIState();
  els.textInput.value = draft;
}
$('chooseBtn').onclick = () => els.pdfInput.click();
$('language').onclick = () => {
  language = t('ar', 'en');
  applyLanguage();
};
applyLanguage();
try {
  await startEngine();
  if (!window.PDFLib) throw Error('Missing PDF library');
  els.openBtn.disabled = $('chooseBtn').disabled = false;
} catch (error) {
  console.error(error);
  setStatus(message('Could not start the PDF editor. Open it in an up-to-date browser.', 'تعذّر تشغيل المحرّر. افتحه بمتصفّح حديث.'),'warn');
  $('emptyState').querySelector('p').textContent = els.status.textContent;
}
