import {key,cueList,checkCues,types,contexts,actions,results,signLabels,report,dayStart,validate,numberOfMinutes} from './observations.js';
const $=id=>document.getElementById(id);
const mk=(tag,txt,cls='')=>{let e=document.createElement(tag);e.className=cls;e.textContent=txt;return e};
const num=n=>n.toLocaleString('en-US',{maximumFractionDigits:2});
const toDate=t=>new Date(t-new Date(t).getTimezoneOffset()*60000).toISOString().slice(0,16);
const localTime=t=>new Date(t).toLocaleString('en-US',{weekday:'short',hour:'numeric',minute:'2-digit'});
const update=(id,text)=>{$(id).textContent=text;$(id).hidden=!text};
const indicate=msg=>{update('trackNotice',msg);$('track').scrollTop=0};
function choices(id,items,chosen,onPick){
  const list=$(id);list.replaceChildren();
  for(const [k,v] of Object.entries(items)){
    const b=mk('button',v);b.type='button';b.setAttribute('aria-pressed',String(chosen.includes(k)));
    b.onclick=()=>{onPick(k);const btn=Array.from(list.children).find(e=>e.textContent===v);btn?.focus({preventScroll:true})};
    list.append(b);
  }
}
function selectItems(id,items){
  $(id).replaceChildren(...Object.entries(items).map(([v,t])=>new Option(t,v)));
}
function getRows(){
  const raw=localStorage.getItem(key);if(!raw)return [];
  const data=JSON.parse(raw);
  if(!Array.isArray(data))throw new Error('Bad record');
  const now=Date.now();
  const valid=data.filter(d=>validate(d,now)).sort((a,b)=>b.when-a.when);
  if(valid.length!==data.length)saveRows(valid);
  return valid;
}
function saveRows(rows){
  if(rows.length)localStorage.setItem(key,JSON.stringify(rows));else localStorage.removeItem(key);
}
function badge(){try{const n=getRows().length;update('logCount',n?num(n):'')}catch{update('logCount','')}}
const storageError='This browser couldn’t access the diary. Allow local storage and try again. Your changes weren’t saved.';
export function installDiary(snapshot){
  const d=$('track');
  let chosen=[],type='',response='unclear',editing=null,contextFilter='',pending=false;
  $('checkAge').replaceChildren(...Array.from($('age').options,o=>new Option(o.text,o.value)));
  selectItems('actionChoice',actions);selectItems('entryContext',contexts);
  function showCues(){
    const age=$('checkAge').value;
    choices('cueOptions',cueList(age),chosen,k=>{
      if(chosen.includes(k))chosen=chosen.filter(x=>x!==k);
      else if(k==='unsure')chosen=['unsure'];
      else chosen=[...chosen.filter(x=>x!=='unsure'),k];
      showCues();
    });
    const suggestion=checkCues(age,chosen);
    const out=$('reviewResult');
    out.replaceChildren(mk('h3',suggestion.title),mk('p',suggestion.body));
    if(suggestion.reason)out.append(mk('p',suggestion.reason,'subreason'));
    update('addedCues',chosen.length?'Selected cues · '+chosen.map(x=>signLabels[x]).join(', '):'');
  }
  $('checkAge').onchange=()=>{
    $('age').value=$('checkAge').value;$('age').dispatchEvent(new Event('change'));
    chosen=[];showCues();
  };
  function editFields(r=null){
    editing=r;type=r?.type||'';response=r?.response||'unclear';chosen=r?.signs?.slice()||[];
    $('duration').value=r?.duration??'';
    $('entryContext').value=r?.context??$('context').value;
    $('actionChoice').value=r?.action||'';
    const now=Date.now();$('entryTime').min=toDate(dayStart(now,-6));$('entryTime').max=toDate(now);$('entryTime').value=toDate(r?.when??now);
    $('saveEntry').textContent=r?'Save changes on this device':'Save entry on this device';
    drawForm();showCues();
  }
  function drawForm(){
    choices('stateChoices',types,[type],k=>{type=k;drawForm()});
    choices('responseChoices',results,[response],k=>{response=k;drawForm()});
  }
  function panel(mode){
    indicatorReset();
    document.querySelectorAll('#track [data-page]').forEach(n=>{if(n.parentElement.classList.contains('navPills'))n.setAttribute('aria-pressed',String(n.dataset.page===mode))});
    for(const n of ['new','check','history'])$(n+'Page').hidden=mode!==n;
    if(mode==='history')renderHistory();
    d.scrollTop=0;
  }
  function indicatorReset(){indicate('');$('eraseConfirm').hidden=true;$('requestErase').hidden=false}
  document.querySelectorAll('[data-page]').forEach(n=>n.onclick=()=>{
    if(n.dataset.page==='new'&&n.closest('#historyPage'))editFields();
    panel(n.dataset.page);
  });
  document.querySelectorAll('[data-track]').forEach(n=>n.onclick=()=>{
    const s=snapshot();
    $('checkAge').value=$('age').value;
    update('instant',s||'');
    contextFilter='';editFields();panel(n.dataset.track);
    d.showModal();d.scrollTop=0;
  });
  $('saveEntry').onclick=()=>{
    if(pending)return;
    const duration=numberOfMinutes($('duration').value),when=new Date($('entryTime').value).getTime(),now=Date.now();
    if(!type)return indicate('Choose what you observed. If you’re unsure, select “'+types.unsure+'”.');
    if(duration!==null&&(!Number.isFinite(duration)||duration<.01||duration>1440))return indicate('Enter a duration between 0.01 and 1,440 minutes, or leave it blank.');
    if(!Number.isFinite(when)||when<dayStart(now,-6)||when>now)return indicate('Choose a time earlier today or within the previous six days.');
    const row={when,duration,type,response,context:$('entryContext').value,action:$('actionChoice').value,signs:chosen.slice()};
    if(!validate(row))return indicate('Check your selections and try again.');
    try{
      pending=true;
      const rows=getRows();
      if(editing){
        const i=rows.findIndex(o=>JSON.stringify(o)===JSON.stringify(editing));
        if(i<0){indicate('This entry has changed. Reopen the diary to review it.');return}
        rows.splice(i,1);
      }
      if(rows.some(o=>JSON.stringify(o)===JSON.stringify(row)))return indicate('An entry with the same time and details already exists.');
      saveRows([row,...rows]);badge();contextFilter='';editFields();panel('history');indicate('Entry saved in this browser only.');
    }catch{indicate(storageError)}finally{pending=false}
  };
  function renderHistory(){
    const root=$('historyBody');root.replaceChildren();let all;
    try{all=getRows()}catch{indicate(storageError);return}
    badge();$('eraseWrap').hidden=!all.length;
    if(!all.length){
      root.append(mk('p','Your diary is empty. Try logging a moment of fussing and a moment of quiet play at a similar time of day.','empty'));
      const add=mk('button','Add your first entry','secondary');add.onclick=()=>{editFields();panel('new')};root.append(add);return;
    }
    const picker=mk('label','','picker journalFilter'),select=mk('select','');
    select.setAttribute('aria-label','Filter entries by situation');
    select.append(new Option('All situations',''));
    for(const k of Object.keys(contexts))if(k&&all.some(r=>r.context===k))select.append(new Option(contexts[k],k));
    select.value=contextFilter;if(select.selectedIndex<0)select.value=contextFilter='';
    select.onchange=()=>{contextFilter=select.value;renderHistory()};
    picker.append(select,mk('span','⌄'));root.append(picker);
    const rows=all.filter(r=>!contextFilter||r.context===contextFilter);
    const stats=report(rows),freq=k=>rows.filter(r=>r.type===k).length;
    const counts=mk('div','','counts');
    for(const [label,n] of [['Entries',rows.length],['Fussing',freq('fuss')],['Crying',freq('cry')]]){
      const col=mk('div','');col.append(mk('strong',num(n)),mk('span',label));counts.append(col);
    }
    root.append(counts);
    const chart=mk('div','','weekChart');const max=Math.max(1,...stats.days.map(d=>d.fuss+d.cry+d.other));
    for(const day of stats.days){
      const label=new Date(day.date).toLocaleDateString('en-US',{weekday:'short'}),total=day.fuss+day.cry+day.other;
      const group=mk('div','','dayCol'),bar=mk('div','','weekBar');
      for(const k of ['other','cry','fuss']){let seg=mk('b','',k);seg.style.height=(100*day[k]/max)+'%';bar.append(seg)}
      group.append(mk('span',total?num(total):'–'),bar,mk('span',label));
      group.title=label+' · Fussing '+num(day.fuss)+', crying '+num(day.cry)+', other '+num(day.other);
      group.setAttribute('aria-label',group.title);chart.append(group);
    }
    root.append(chart);
    const legend=mk('div','','legend');
    for(const [key,text] of [['fuss','Fussing'],['cry','Crying'],['other','Other']])legend.append(mk('span',text,key));
    root.append(legend);
    const info=mk('div','','suggestion');
    info.append(mk('h3','Patterns in your entries'));
    if(stats.known)info.append(mk('p','Median time spent crying or fussing was '+num(stats.median)+' min. Entries with a recorded duration · '+num(stats.known)+'.'));
    if(!contextFilter&&Object.keys(stats.settings).length)info.append(mk('p','When you recorded crying or fussing · '+Object.entries(stats.settings).sort((a,b)=>b[1]-a[1]).map(([k,n])=>contexts[k]+' ('+num(n)+')').join(', ')));
    for(const [k,v] of Object.entries(stats.attempts))info.append(mk('p',actions[k]+' · You recorded that your child settled fully in '+num(v.settled)+' of '+num(v.total)+(v.total===1?' entry':' entries')+' for crying or fussing with a known outcome.'));
    if(stats.turns)info.append(mk('p','After turning away, your child returned to the activity in '+num(stats.back)+' of '+num(stats.turns)+(stats.turns===1?' entry':' entries')+' with a recorded response.'));
    if(info.childElementCount===1)info.append(mk('p','Add a duration or record what you tried and how your child responded to see more detail.'));
    root.append(info,mk('p','A dash means no entry. Counts reflect what you logged. They cannot establish daily frequency, what helped your child settle or your child’s temperament.','dim'));
    const logs=mk('div','','diaryList');root.append(logs);
    for(const row of rows){
      const li=mk('div','','logRow'),words=mk('div','');
      words.append(mk('h3',types[row.type]+' · '+contexts[row.context]),mk('p',localTime(row.when)+(row.duration!==null?' · '+num(row.duration)+' min':'')+' · '+actions[row.action]+' · '+results[row.response]));
      if(row.signs.length)words.append(mk('p',row.signs.map(k=>signLabels[k]).join(', ')));
      const edit=mk('button','Edit'),del=mk('button','Delete','danger');
      edit.onclick=()=>{editFields(row);panel('new')};
      del.onclick=()=>{
        if(del.textContent==='Delete'){del.textContent='Confirm deletion';return}
        try{const copy=getRows(),i=copy.findIndex(o=>JSON.stringify(o)===JSON.stringify(row));if(i>=0){copy.splice(i,1);saveRows(copy)}renderHistory();indicate('Entry deleted.')}catch{indicate(storageError)}
      };
      li.append(words,edit,del);logs.append(li);
    }
  }
  $('requestErase').onclick=()=>{$('requestErase').hidden=true;$('eraseConfirm').hidden=false;$('eraseConfirm').scrollIntoView({block:'nearest'})};
  $('keepAll').onclick=indicatorReset;
  $('eraseAll').onclick=()=>{try{saveRows([]);editFields();panel('history');indicate('All diary entries were removed from this browser.')}catch{indicate(storageError)}};
  d.addEventListener('close',()=>{update('instant','');$('historyBody').replaceChildren();editFields()});
  window.addEventListener('storage',e=>{if(e.key===key){badge();if(d.open&&!$('historyPage').hidden)renderHistory()}});
  badge();
}
