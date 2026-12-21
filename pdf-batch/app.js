'use strict';
const el = id => document.getElementById(id);
const value = id => el(id).value;
const ratio = id => Number(value(id)) / 100;
const canvas = el('previewCanvas');
const today = new Date();
today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
el('date').value = today.toISOString().slice(0,10);
let items = [], batch = false, busy = false, source = null, currentURL = '';
let imageSequence = 0, selectionSequence = 0, pageShape = 210 / 297;

function status(message, error=false) {
  el('status').textContent = message;
  el('status').classList.toggle('error', error);
}
function row(parent, text, failed=false) {
  const li = document.createElement('li');
  li.textContent = text;
  if (failed) li.className = 'failed';
  el(parent).append(li);
}
function resetResults() {
  if (currentURL) URL.revokeObjectURL(currentURL);
  currentURL = '';
  el('download').removeAttribute('href');
  el('report').replaceChildren();
  el('result').hidden = true;
}
function folderMode() {
  return batch && !!window.showDirectoryPicker && value('outputMode') === 'folder';
}
function updateAction() {
  el('rangeField').hidden = el('rangeNote').hidden = value('pageMode') !== 'custom';
  el('details').hidden = value('signatureStyle') === 'image';
  el('outputField').hidden = !batch || !window.showDirectoryPicker;
  el('processBtn').disabled = !!(busy || !source || !items.length || !window.PDFLib || !window.JSZip);
  el('processBtn').textContent = busy ? 'Preparing copies…' : folderMode() ? 'Choose save location' : batch ? 'Download ZIP' : 'Download PDF';
}
function edited() {
  resetResults();
  updateAction();
  status(!items.length ? 'Select one or more PDF files.' : !source ? 'Choose your signature image.' : 'Review placement before saving.');
}
function cleanName(name) {
  const clean = name.replace(/[\\/:*?"<>|\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, '_').trim().replace(/[. ]+$/g, '');
  return !clean || /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(clean) ? '_' + clean : clean;
}
function uniquePath(file, used) {
  const parts = (file.webkitRelativePath || file.name).split('/').map(cleanName);
  const name = parts.pop().replace(/\.pdf$/i, '') || 'document';
  let n=1, path;
  do { path = [...parts, name + (n===1 ? '' : ' ('+n+')') + '.pdf'].join('/'); n++; }
  while (used.has(path.toLowerCase()));
  used.add(path.toLowerCase());
  return path;
}
async function select(files, folder) {
  if (busy) return;
  const sequence = ++selectionSequence;
  const used = new Set();
  items = Array.from(files).filter(f => /\.pdf$/i.test(f.name)).map(file => ({file,path:uniquePath(file,used)}));
  batch = items.length>1 || folder;
  el('selection').hidden = !items.length;
  el('fileList').replaceChildren();
  const bytes = items.reduce((a,item)=>a+item.file.size,0);
  const size = bytes < 1024 ? bytes+' B' : bytes<1048576 ? (bytes/1024).toFixed(1)+' KB' : (bytes/1048576).toFixed(2)+' MB';
  el('summary').textContent = items.length + (items.length===1 ? ' PDF' : ' PDFs') + ' · ' + size;
  for (const item of items) row('fileList',item.path);
  pageShape = 210 / 297;
  el('previewNote').textContent = 'Sample page. Drag the mark to position it.';
  edited();
  place();
  if (!items.length) return status('No PDF files found. Please choose another source.',true);
  try {
    const doc = await PDFLib.PDFDocument.load(await items[0].file.arrayBuffer(),{updateMetadata:false});
    if (sequence !== selectionSequence) return;
    const frame = pageFrame(doc.getPages()[0]);
    pageShape = frame.width/frame.height;
    el('previewNote').textContent = 'First page proportions only. Drag the mark to position it. Document content is hidden.';
    place();
  } catch {
    if (sequence === selectionSequence && !busy) status('Cannot preview the first PDF. Check that it opens without a password.',true);
  }
}
for (const [button,id] of [['pick','pdfInput'],['pickFolder','folderInput']]) {
  el(button).onclick = () => el(id).click();
  el(id).onchange = e => {
    if (e.target.files.length) select(e.target.files,id==='folderInput');
    e.target.value = '';
  };
}
async function signatureFileToCanvas(file) {
  if (!file || !/\.(png|jpe?g|webp)$/i.test(file.name) || file.size>10*1048576)
    throw Error('Choose a PNG, JPG or WebP under 10 MB.');
  const header = new Uint8Array(await file.slice(0,12).arrayBuffer());
  const isPng = [137,80,78,71,13,10,26,10].every((n,i)=>header[i]===n);
  const isJpeg = header[0]===255 && header[1]===216 && header[2]===255;
  const isWebp = /^RIFF....WEBP$/s.test(String.fromCharCode(...header));
  if (!isPng && !isJpeg && !isWebp) throw Error('Unsupported image.');
  const bitmap = await createImageBitmap(file);
  const result = document.createElement('canvas');
  const scale = Math.min(1,2400/Math.max(bitmap.width,bitmap.height));
  result.width = Math.max(1,Math.round(bitmap.width*scale));
  result.height = Math.max(1,Math.round(bitmap.height*scale));
  result.getContext('2d').drawImage(bitmap,0,0,result.width,result.height);
  bitmap.close();
  return result;
}
async function signature(file) {
  if (busy || !file) return;
  const seq = ++imageSequence;
  source = null;
  el('imageName').textContent = 'Reading image…';
  edited(); renderMark();
  try {
    const image = await signatureFileToCanvas(file);
    if (seq!==imageSequence) return;
    source = image;
    el('imageName').textContent = file.name;
    edited(); renderMark();
  } catch {
    if (seq!==imageSequence) return;
    el('imageName').textContent = 'Choose a different image';
    status('Use a valid PNG, JPG or WebP image up to 10 MB.',true);
  }
}
el('signatureInput').onchange = e => {signature(e.target.files[0]);e.target.value='';};
for (const type of ['dragover','drop','dragleave']) {
  el('imageDrop').addEventListener(type, event=>{
    event.preventDefault();
    el('imageDrop').classList.toggle('drag',type==='dragover');
    if(type==='drop') signature(event.dataTransfer.files[0]);
  });
}
function renderMark() {
  canvas.hidden = !source;
  el('mark').querySelector('span').hidden = !!source;
  if (!source) return place();
  const ink = document.createElement('canvas');
  ink.width=source.width; ink.height=source.height;
  const context = ink.getContext('2d',{willReadFrequently:true});
  context.drawImage(source,0,0);
  const pixels = context.getImageData(0,0,ink.width,ink.height);
  let visible = false;
  const data = pixels.data;
  for (let i=0;i<data.length;i+=4) {
    const min = Math.min(data[i],data[i+1],data[i+2]);
    if (el('removeWhite').checked && min>235) data[i+3] = Math.round(data[i+3]*(255-min)/20);
    if (data[i+3]>16 && min<247) visible=true;
  }
  if (!visible) {
    el('processBtn').disabled = true;
    status('No visible ink detected. Choose a darker signature image.',true);
    source=null;canvas.hidden=true;el('mark').querySelector('span').hidden=false;
    return place();
  }
  context.putImageData(pixels,0,0);
  const card = value('signatureStyle') === 'card';
  canvas.width=card?1500:ink.width;
  canvas.height=card?510:ink.height;
  const ctx=canvas.getContext('2d');
  if (card) {
    ctx.fillStyle='white';ctx.fillRect(0,0,1500,510);
    ctx.strokeStyle='#126656';ctx.lineWidth=7;ctx.strokeRect(4,4,1492,502);
    const scale=Math.min(520/ink.width,340/ink.height);
    ctx.drawImage(ink,300-ink.width*scale/2,255-ink.height*scale/2,ink.width*scale,ink.height*scale);
    ctx.fillStyle='#126656';ctx.font='600 34px sans-serif';ctx.fillText('VISUAL SIGNATURE',620,78);
    ctx.fillStyle='#182a36';ctx.font='bold 59px sans-serif';ctx.fillText(value('signerName').trim(),620,160,815);
    ctx.font='39px sans-serif';
    const lines=['role','organization','date','reference'].map(id=>value(id).trim()).filter(Boolean);
    lines.forEach((text,i)=>ctx.fillText(text,620,230+i*65,815));
  } else ctx.drawImage(ink,0,0);
  place();
}
function dimensions(aspect) {
  const shape = source ? canvas.height/canvas.width : .40;
  const width = Math.min(ratio('signatureWidth'),.35/(aspect*shape));
  const height = width*aspect*shape;
  return {width,height,left:(1-width)*ratio('xPosition'),top:(1-height)*ratio('yPosition')};
}
function place() {
  const box=dimensions(pageShape);
  el('paper').style.aspectRatio=String(pageShape);
  el('paper').style.width='min(100%,'+(Math.min(307*pageShape,360))+'px)';
  for(const key of ['width','height','left','top']) el('mark').style[key]=(100*box[key])+'%';
  canvas.style.opacity=ratio('opacity');
  for(const out of document.querySelectorAll('output')) out.textContent=value(out.getAttribute('for'))+'%';
  for(const button of document.querySelectorAll('#presets button'))
    button.setAttribute('aria-pressed',String(button.dataset.x===value('xPosition') && button.dataset.y===value('yPosition')));
}
el('editor').oninput=e=>{
  if(e.target.type==='file') return;
  edited();
  if (e.target.type==='range' || ['pageMode','pageRange','outputMode'].includes(e.target.id)) place();
  else renderMark();
};
el('presets').onclick=e=>{
  if (!e.target.dataset.x) return;
  el('xPosition').value=e.target.dataset.x;
  el('yPosition').value=e.target.dataset.y;
  edited(); place();
};
const mark=el('mark');
let shift;
mark.onpointerdown=e=>{
  if (busy) return;
  const rect=mark.getBoundingClientRect();
  shift=[e.clientX-rect.left,e.clientY-rect.top];
  mark.setPointerCapture(e.pointerId);
};
mark.onpointermove=e=>{
  if (busy || !mark.hasPointerCapture(e.pointerId)) return;
  const paper=el('paper').getBoundingClientRect(), box=mark.getBoundingClientRect();
  el('xPosition').value=100*(e.clientX-paper.left-shift[0])/(paper.width-box.width);
  el('yPosition').value=100*(e.clientY-paper.top-shift[1])/(paper.height-box.height);
  edited(); place();
};

function targetPages(count) {
  if (!count) throw Error('Empty PDF.');
  switch(value('pageMode')) {
    case 'all':return Array.from({length:count},(_,i)=>i);
    case 'first':return [0];
    case 'last':return [count-1];
  }
  const selected=new Set();
  for(const item of value('pageRange').split(',')) {
    const match=/^\s*(\d+)(?:\s*-\s*(\d+))?\s*$/.exec(item);
    if(!match) throw Error('Enter pages like 1, 3-6, 10.');
    let start=Number(match[1]), end=Number(match[2]||match[1]);
    if (start>end) [start,end]=[end,start];
    if(start<1 || end>count) throw Error('Requested pages fall outside 1–'+count+'.');
    for(let n=start;n<=end;n++) selected.add(n-1);
  }
  return [...selected];
}
// Convert a position on the visible page back into the PDF's native coordinates.
function pageFrame(page) {
  const {x,y,width:w,height:h}=page.getCropBox();
  const angle=(page.getRotation().angle%360+360)%360;
  if (![0,90,180,270].includes(angle) || !(w>0 && h>0)) throw Error('Unsupported page format.');
  const vertical=angle===90||angle===270;
  return {angle,width:vertical?h:w,height:vertical?w:h,point:(u,v)=>{
    const [dx,dy]=[[u,v],[w-v,u],[w-u,h-v],[v,h-u]][angle/90];
    return {x:x+dx,y:y+dy};
  }};
}
async function signPdfItem(file,pngBytes) {
  const doc=await PDFLib.PDFDocument.load(await file.arrayBuffer(),{ignoreEncryption:false,updateMetadata:false});
  const pages=doc.getPages(), selected=targetPages(pages.length);
  const image=await doc.embedPng(pngBytes);
  for(const index of selected) {
    const page=pages[index];
    const frame=pageFrame(page), box=dimensions(frame.width/frame.height);
    page.drawImage(image,{
      ...frame.point(box.left*frame.width,(1-box.top-box.height)*frame.height),
      width:frame.width*box.width,height:frame.height*box.height,
      opacity:ratio('opacity'),rotate:PDFLib.degrees(frame.angle)
    });
  }
  return {bytes:await doc.save({useObjectStreams:true,updateFieldAppearances:false}),count:selected.length};
}
async function newDestination() {
  const parent=await window.showDirectoryPicker({mode:'readwrite'});
  const name='Signed PDFs '+new Date().toISOString().replace(/[:.]/g,'-');
  try {
    await parent.getDirectoryHandle(name);
    throw Error('Folder already exists. Please try again.');
  } catch(e) { if(e.name!=='NotFoundError') throw e; }
  return parent.getDirectoryHandle(name,{create:true});
}
async function writeCopy(directory,path,bytes) {
  const parts=path.split('/'), filename=parts.pop();
  for(const part of parts) directory=await directory.getDirectoryHandle(part,{create:true});
  const file=await directory.getFileHandle(filename,{create:true});
  const writer=await file.createWritable();
  try { await writer.write(bytes); await writer.close(); }
  catch(e) { await writer.abort().catch(()=>{}); throw e; }
}
function offer(blob,name) {
  currentURL=URL.createObjectURL(blob);
  const link=el('download');
  link.href=currentURL;
  link.download=name;
  link.hidden=false;
  link.click();
}
el('processBtn').onclick=async()=>{
  if (busy || !items.length || !source) return;
  if (value('signatureStyle')==='card' && !value('signerName').trim()) {
    el('signerName').focus();
    return status('Enter a name to show next to the signature.',true);
  }
  if (value('pageMode')==='custom' && !value('pageRange').trim()) {
    el('pageRange').focus();
    return status('Enter page numbers or a range.',true);
  }
  resetResults();
  busy=el('editor').disabled=el('reset').disabled=true;
  updateAction();
  el('progress').max=items.length;
  el('progress').value=0;
  el('progress').hidden=el('result').hidden=false;
  el('download').hidden=true;
  let successes=0,total=0;
  try {
    const directory=folderMode()?await newDestination():null;
    const zip=batch&&!directory?new JSZip():null;
    const image=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if(!image) throw Error('Could not render the image.');
    const png=await image.arrayBuffer();
    for(const {file,path} of items) {
      status('Processing '+path);
      await new Promise(resolve=>setTimeout(resolve,0));
      try {
        const {bytes,count}=await signPdfItem(file,png);
        if(directory) await writeCopy(directory,path,bytes);
        else if(zip) zip.file(path,bytes);
        else offer(new Blob([bytes],{type:'application/pdf'}),path.replace(/\.pdf$/i,'-signed.pdf'));
        row('report',path+' · '+count+(count===1?' page':' pages'));
        successes++;total+=count;
      } catch(error) {
        const message=/encrypted|password/i.test(error.message)?'Password-protected PDF.':
          /^(Requested pages|Enter pages|Unsupported page|Empty PDF)/.test(error.message)?error.message:
          'Unable to process this PDF. Check the file and save location.';
        row('report',path+' · Skipped. '+message,true);
      }
      el('progress').value++;
    }
    if(!successes) return status('No copies created. Review the errors below.',true);
    if(zip) {
      status('Building ZIP…');
      offer(await zip.generateAsync({type:'blob',compression:'STORE'}),'signed-pdfs.zip');
    }
    const skipped=items.length-successes;
    status((items.length===1?'PDF processed':successes+' of '+items.length+' PDFs processed')+' · '+total+(total===1?' page':' pages')+
      (skipped?' · '+skipped+' skipped.':'.')+(directory?' Saved in '+directory.name+'.':''),!!skipped);
  } catch(e) {
    status(e.name==='AbortError'?'Save canceled.':'Could not save your copies. Try a smaller batch or ZIP download.',true);
  } finally {
    busy=el('editor').disabled=el('reset').disabled=false;
    el('progress').hidden=true;
    updateAction();
  }
};
el('reset').onclick=()=>{
  if (busy) return;
  ++selectionSequence;
  ++imageSequence;
  items=[]; source=null; batch=false; pageShape=210/297;
  for(const field of el('editor').querySelectorAll('input,select')){
    if(field.tagName==='SELECT') field.selectedIndex=0;
    else if(field.type==='checkbox') field.checked=field.defaultChecked;
    else field.value=field.defaultValue;
  }
  el('date').value=today.toISOString().slice(0,10);
  el('selection').hidden=true;
  el('fileList').replaceChildren();
  el('summary').textContent='';
  el('previewNote').textContent='Sample page. Drag the mark to position it.';
  el('imageName').textContent='Choose a signature image or drop it here';
  canvas.width=1;canvas.height=1;
  edited();renderMark();
  el('pick').focus();
};
window.addEventListener('pagehide',event=>{if(!event.persisted && currentURL) URL.revokeObjectURL(currentURL);});
updateAction();place();
if (!window.PDFLib || !window.JSZip) status('Required files are missing. Reopen this tool with its vendor folder.',true);

