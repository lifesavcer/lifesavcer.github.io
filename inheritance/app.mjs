// SPDX-License-Identifier: GPL-3.0-only
import {keys,cap,digits,solve,estate,amounts} from './engine.mjs';
import {reasons} from './reasons.mjs';

const $=id=>document.getElementById(id);
const query=new URLSearchParams(location.search).get('lang');
let ar=query==='ar'||(query!=='en'&&navigator.language.toLowerCase().startsWith('ar'));
const t=(a,b)=>ar?a:b;
const family=[
  ['الزوج','Husband'],['الزوجات','Wives'],['الأب','Father'],['الأم','Mother'],
  ['الأبناء الذكور','Sons'],['البنات','Daughters'],['الإخوة الأشقاء','Full brothers'],
  ['الأخوات الشقيقات','Full sisters'],['الإخوة لأب','Paternal half-brothers'],
  ['الأخوات لأب','Paternal half-sisters'],['الإخوة لأم','Maternal half-brothers'],
  ['الأخوات لأم','Maternal half-sisters']
];
const label=(k,n)=> n===1 && k==='wives'?t('الزوجة','Wife'):t(...family[keys.indexOf(k)]);
const cases=[
  [{wives:1,sons:1,daughters:2},'120000','زوجة وابن وبنتان','Wife, son & two daughters'],
  [{husband:1,mother:1,father:1},'60000','إحدى العمريّتين','Spouse & parents'],
  [{husband:1,father:1,mother:1,daughters:2},'150000','العَول','Proportional reduction'],
  [{mother:1,daughters:1},'80000','الرَّدّ','Return of surplus'],
  [{husband:1,mother:1,mBrothers:2,brothers:1},'90000','المشتركة','Shared case']
];
const names=['gross','costs','debts','will'];
const swatches=['#116655','#b8742c','#416dab','#935588','#738336','#377984','#a24e56','#524384','#786f62','#94431e','#574f2b','#426063'];
const fraction=f=>'<bdi dir="ltr">'+(f.d===1?String(f.n):f.n+'/'+f.d)+'</bdi>';
const money=c=>'<bdi dir="ltr">'+(c/100n).toLocaleString('en-US')+'.'+String(c%100n).padStart(2,'0')+'</bdi>';
const readCount=v=>Number(digits(v));
let sample=-1, checking=false, snapshot=null, differences=[];
const icon=(path)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
const lock=icon('M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3M12 14v3');
const check=icon('M4 13l5 5L20 6');
const print=icon('M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6zM17 11h1');
const turn=icon('M4 6v5h5M4 11a8 8 0 1 1 1 5');
const plus=icon('M4 12h16M12 4v16');
const minus=icon('M4 12h16');
const book=icon('M3 4h6q3 0 3 3v14q0-3-3-3H3zM21 4h-6q-3 0-3 3v14q0-3 3-3h6z');
const arrow=icon('M5 12h14M12 5l7 7-7 7');
const circle=icon('M12 8v.1M12 12v4M3 12a9 9 0 1 1 18 0 9 9 0 1 1-18 0');
const titles=()=>[t('حصة المتوفى من الأموال','Assets owned by the deceased'),t('نفقات التجهيز','Funeral costs'),t('الديون','Debts'),t('وصية نافذة لغير وارث','Valid non-heir bequest')];
const countBox=(k)=>`<div class="countBox"><label for="${k}">${label(k)}</label>
  <div class="stepper" dir="ltr">
    <button type="button" data-key="${k}" data-delta="-1" aria-label="${t('إنقاص','Decrease')} ${label(k)}">${minus}</button>
    <input id="${k}" type="text" inputmode="numeric" value="0" autocomplete="off" aria-label="${label(k)}">
    <button type="button" data-key="${k}" data-delta="1" aria-label="${t('زيادة','Increase')} ${label(k)}">${plus}</button>
  </div></div>`;
const people=()=>`<div class="familyLine">
    <label class="spouse">${t('الزوج أو الزوجات','Surviving spouse(s)')}
      <select id="spouse">${[t('لا يوجد','None'),t('زوج','Husband'),t('زوجة واحدة','One wife'),t('زوجتان','Two wives'),t('ثلاث زوجات','Three wives'),t('أربع زوجات','Four wives')].map((v,i)=>'<option value="'+[0,-1,1,2,3,4][i]+'">'+v+'</option>').join('')}</select>
    </label>
    ${['father','mother'].map(k=>'<label class="parent"><input type="checkbox" id="'+k+'">'+label(k)+'</label>').join('')}
  </div><div class="grid">${countBox('sons')}${countBox('daughters')}</div>
  <details id="siblings"><summary>${t('الإخوة والأخوات','Brothers and sisters')} <b id="sibCount"></b></summary>
    <p class="hint">${t('أدخل الأشقاء والإخوة لأحد الأبوين حتى مع وجود الأب. قد يُنقصون نصيب الأم وإن حُجبوا.','Include half-siblings and siblings excluded by the father. They can still affect the mother’s share.')}</p>
    <div class="grid">${keys.slice(6).map(countBox).join('')}</div>
  </details>`;
function draw(){
  document.documentElement.lang=t('ar','en');document.documentElement.dir=t('rtl','ltr');
  document.title=t('فرائض · حاسبة الميراث في الإسلام','Faraid · Islamic Inheritance Calculator');
  $('app').innerHTML=`
  <header><a class="brand" href="../"><img src="mark.svg" height="40" width="40" alt=""><span>${t('فرائض','Faraid')}<small>${t('كل الأدوات','All tools')}</small></span></a>
    <div class="right"><a href="#method" id="reference">${book}${t('المنهج والمراجع','Method & sources')}</a>
    <button id="language" type="button" lang="${t('en','ar')}">${t('English','العربية')}</button></div>
  </header>
  <main>
    <div class="intro">
      <div><h1>${t('حاسبة الميراث في الإسلام','Islamic inheritance calculator')}</h1>
      <p>${t('تعرّف على نصيب كل وارث، وكيف تغيّره صلة القرابة وبقية الورثة.','See each heir’s share and how it changes with the other relatives present.')}</p></div>
      <div class="private">${lock} ${t('الحساب على جهازك','Calculations stay on this device')}</div>
    </div>
    <section class="examples" aria-label="${t('أمثلة','Examples')}"><b>${t('جرّب مثالاً','Try an example')}</b>
      ${cases.map(([, ,a,b],i)=>'<button type="button" data-example="'+i+'">'+t(a,b)+'</button>').join('')}
    </section>
    <div class="layout">
      <form id="form" autocomplete="off" novalidate>
        <div class="topline"><h2>${t('بيانات المسألة','Case details')}</h2><button type="button" class="link" id="reset">${turn} ${t('مسح الكل','Clear all')}</button></div>
        <div id="reviewNote" hidden></div>
        <section id="estate">
          <h3><span>1</span>${t('التركة','Estate')}<small>${t('اختياري','Optional')}</small></h3>
          <div class="grid money">${names.map((k,i)=>'<label>'+titles()[i]+'<input type="text" dir="ltr" id="'+k+'" inputmode="decimal" placeholder="'+(i?'0.00':t('المبلغ','Amount'))+'" autocomplete="off"></label>').join('')}</div>
          <p class="hint">${t('استعمل عملة واحدة. أدخل ما يملكه المتوفى فقط، أو اترك الحقول فارغة لعرض الكسور وحدها.','Use one currency. Include only the deceased’s property. Leave all four fields blank for fractions only.')}</p>
        </section>
        <section class="heirs">
          <h3 id="heirsTitle"><span>2</span>${t('الأقارب الأحياء وقت الوفاة','Relatives alive at death')}</h3>
          ${people()}
        </section>
        <section id="scope">
          <h3><span>3</span>${t('حدود الحساب','Check the scope')}</h3>
          <p class="hint">${t('توقّف إذا وُجد جدّ أو جدّة أو حفيد أو وارث محتمل آخر، أو حمل أو مفقود أو وفاة متتابعة أو وصية واجبة أو مانع إرث أو نزاع. يلزم حينها مراجعة مختص.','Stop for grandparents, grandchildren, other potential heirs, pregnancy, missing persons, successive deaths, compulsory bequests, eligibility issues or disputes. These require individual review.')}</p>
          <label class="ack"><input type="checkbox" id="complete"><span>${t('أدخلت جميع الورثة المحتملين، ولا تنطبق حالة مستثناة.','I included all possible heirs and none of these exceptions apply.')}</span></label>
        </section>
        <div id="diff" role="status" hidden></div>
        <p id="error" role="alert" tabindex="-1" hidden></p>
        <button id="run" type="submit" class="primary"></button>
        <button type="button" id="compare" class="link secondary"></button>
        <button type="button" id="cancel" class="link secondary" hidden>${t('إلغاء المراجعة والعودة','Cancel review and return')}</button>
      </form>
      <section id="output" tabindex="-1" aria-label="${t('الحصص','Shares')}">
        <div id="result" aria-live="polite"></div>
        <aside class="notice">${circle}<div><strong>${t('للتعلّم فقط','For learning only')}</strong>
        <p>${t('نموذج سنّي محدّد. قد تختلف الأحكام حسب المذهب وقانون البلد. هذه النتيجة ليست فتوى أو حصر إرث. راجع جهة مختصة قبل توزيع أي مال.','A limited Sunni model. Schools and local laws differ. This is neither a fatwa nor a legal determination. Ask a qualified local authority before distributing assets.')}</p></div></aside>
      </section>
    </div>
    <details id="method" class="method"><summary>${t('كيف تُحسب الأنصبة؟ المنهج والمراجع','How the shares work · Method & sources')}</summary>
      <p>${t('نبدأ بنفقات التجهيز ثم الديون ثم الوصية النافذة لغير وارث ضمن ثلث ما بقي. لا نخصم ثلثاً تلقائياً. قيمة الوصية وصحتها تُحدّدان خارج الأداة.','We subtract funeral expenses and debts, then a valid non-heir bequest up to one third of the remainder. Nothing is set aside automatically. Verify the bequest independently.')}</p>
      <p>${t('نحسب الفروض ثم الباقي للعصبة. عند العَول تُخفض الفروض بالتناسب. عند الردّ يعود الفائض إلى أصحاب الفروض غير الزوجين إذا غابت العصبة. في المشتركة تتساوى حصص الأشقاء والإخوة لأم في الثلث إذا تحققت شروطها. في العمريّتين تأخذ الأم ثلث ما بقي بعد نصيب أحد الزوجين.','We apply fixed shares, then distribute residue. Excess fixed shares are proportionally reduced (awl). Without a residuary, surplus returns to eligible fixed-share heirs excluding spouses (radd). In the shared case, full and maternal half-siblings split one third equally. In the two Umariyya cases, the mother takes one third of the remainder after the spouse.')}</p>
      <p>${t('لبيان الاختيارات التي قد تختلف بين المذاهب، استُخدمت أحكام مختارة من المرسوم بقانون اتحادي إماراتي رقم 41 لسنة 2024، خاصة المواد 201 و211–233 و240. لا تحاكي الأداة القانون الإماراتي كاملاً أو أحكام أي دولة أخرى.','Selected rules follow UAE Federal Decree-Law 41 of 2024, especially articles 201, 211–233 and 240, to identify specific choices where views differ. This calculator does not implement any jurisdiction’s entire law.')}</p>
      <div class="refs">${[11,12,176].map(v=>'<a rel="noopener noreferrer" target="_blank" href="https://quran.com/4/'+v+'">'+t('النساء ','Quran 4 · ')+v+' ↗</a>').join('')}
        <a rel="noopener noreferrer" target="_blank" href="https://sunnah.com/bukhari:6732">${t('البخاري 6732','Bukhari 6732')} ↗</a>
        <a rel="noopener noreferrer" target="_blank" href="https://uaelegislation.gov.ae/${t('ar','en')}/legislations/2770/download#page=${t(54,77)}">${t('النص القانوني الرسمي','Official law (PDF)')} ↗</a>
        <a href="https://github.com/lifesavcer/lifesavcer.github.io/blob/main/tests/inheritance.mjs">${t('حالات الاختبار','Test cases')} ↗</a>
      </div>
    </details>
  </main>
  <footer><span>${t('تطوير','Developed by')} <a href="https://github.com/lifesavcer" dir="ltr">Dr. Msallam Alhamada</a></span>
    <a href="https://github.com/lifesavcer/lifesavcer.github.io/tree/main/inheritance">${t('الكود والملاحظات','Source & notes')} ↗</a></footer>`;
  bind();
}
let lastResult=null,matched=false;
function read(){
  return {spouse:$('spouse').value,father:$('father').checked,mother:$('mother').checked,
    amounts:names.map(k=>$(k).value),counts:keys.slice(4).map(k=>$(k).value),complete:$('complete').checked,
    sib:$('siblings').open};
}
function load(data){
  $('spouse').value=data.spouse;$('father').checked=data.father;$('mother').checked=data.mother;
  names.forEach((k,i)=>$(k).value=data.amounts[i]);
  keys.slice(4).forEach((k,i)=>$(k).value=data.counts[i]);
  $('complete').checked=data.complete;$('siblings').open=data.sib;
}
function familyFrom(data){
  const n=Number(data.spouse);
  const c={husband:n===-1?1:0,wives:Math.max(n,0),mother:+data.mother,father:+data.father};
  keys.slice(4).forEach((k,i)=>{
    const val=digits(data.counts[i]);
    if(!/^\d{1,2}$/.test(val))throw new Error('count');
    c[k]=readCount(val);
  });
  return c;
}
function clear(){
  HTMLFormElement.prototype.reset.call($('form'));
  $('siblings').open=false;
  for(const k of keys.slice(4))$(k).value='0';
}
function sync(){
  document.querySelectorAll('[data-delta]').forEach(btn=>{
    const v=readCount($(btn.dataset.key).value);
    btn.disabled=btn.dataset.delta==='1'?v>=99:v<=0;
  });
  const num=keys.slice(6).reduce((s,k)=>s+readCount($(k).value),0);
  $('sibCount').textContent=Number.isInteger(num)&&num>0?String(num):'';
  document.querySelectorAll('[data-example]').forEach(btn=>{
    btn.setAttribute('aria-pressed',String(Number(btn.dataset.example)===sample));btn.disabled=checking;
  });
  $('estate').hidden=$('scope').hidden=$('compare').hidden=checking;
  $('reviewNote').hidden=$('cancel').hidden=!checking;
  $('reviewNote').textContent=t('مراجعة مستقلة. أدخل أعداد الأقارب مرة أخرى دون الاطلاع على القائمة الأولى. المقارنة تشمل الأعداد فقط.','Independent check. Re-enter relatives without seeing the first list. Only the counts are compared.');
  $('heirsTitle').querySelector('span').hidden=checking;
  $('diff').hidden=!differences.length;
  $('diff').innerHTML=differences.length?`<strong>${t('اختلفت القائمتان. راجع هذه الأعداد مع العائلة.','The lists differ. Check these counts with the family.')}</strong><p>${t('آخر مقارنة · الأولى / الثانية','Last check · first / second')}</p>`+differences.map(([k,a,b])=>'<p>'+label(k)+' <bdi dir="ltr">'+a+' / '+b+'</bdi></p>').join(''):'';
  $('run').innerHTML=(checking?t('قارن القائمتين','Compare both lists'):t('احسب الأنصبة','Calculate shares'))+arrow;
  $('compare').textContent=differences.length?t('أعد المقارنة بعد التحقق','Repeat independent check'):t('راجع أعداد الورثة مع شخص آخر','Check counts with a second person');
}
const messages=()=>({
  count:t('أدخل عدداً صحيحاً من 0 إلى 99 في كل خانة للأقارب.','Enter a whole number from 0 to 99 for every count.'),
  amount:t('تحقّق من المبالغ. أدخل حتى 15 رقماً ومنزلتين عشريتين، مثل 12000.50.','Check amounts. Use up to 15 digits and two decimal places, e.g. 12000.50.'),
  will:t('الوصية تتجاوز ثلث ما بقي بعد التجهيز والديون. تحتاج المسألة إلى مراجعة مختص.','The bequest exceeds a third of the estate after costs and debts. Seek specialist review.'),
  net:t('لا يوجد مبلغ موجب للقسمة. راجع التركة والالتزامات.','There is no positive estate to divide. Check the assets and obligations.'),
  empty:t('اختر قريباً واحداً على الأقل.','Select at least one relative.'),
  alone:t('وجود زوج أو زوجات فقط خارج نطاق هذه الحاسبة. راجع مختصاً لتحديد مستحق الباقي.','A surviving spouse or wives alone fall outside this calculator. Seek advice about the remainder.'),
  scope:t('راجع الاستثناءات وأكّد اكتمال قائمة الورثة أولاً. عند الشك راجع مختصاً.','Check the exclusions and confirm the list is complete. If unsure, ask a specialist.'),
  mismatch:t('الحساب متوقف حتى تتطابق أعداد الورثة. صحّح القائمة الأولى عند اللزوم ثم أعد المقارنة.','Calculation is paused until both lists match. Correct the first list as needed and repeat the check.'),
  math:t('تعذّر التحقق من الحساب. لا تعتمد نتيجة لهذه الحالة.','This calculation could not be verified. Do not rely on a result for this case.')
});
function error(code){
  $('error').textContent=messages()[code]||messages().math;
  $('error').hidden=false;$('error').focus();
}
function blank(){
  lastResult=null;
  $('result').innerHTML=`<div class="blank"><img src="mark.svg" width="57" height="57" alt="">
    <h2>${checking?t('القائمة الأولى مخفية','First list hidden'):differences.length?t('بانتظار مطابقة الأعداد','Counts need review'):t('كيف تتوزّع التركة؟','How is the estate divided?')}</h2>
    <p>${checking?t('لن تظهر الحصص أثناء المراجعة.','Shares stay hidden during the check.'):differences.length?messages().mismatch:t('حدّد الأقارب ثم اضغط على «احسب الأنصبة»، أو اختر مثالاً لعرض طريقة الحل.','Select relatives and calculate, or choose an example to explore the reasoning.')}</p></div>`;
}
function show(data){
  const {result:r,net}=data;
  const cash=net===null?null:amounts(net,r.rows);
  const meta={
    awl:[t('العَول','Proportional reduction'), t('مجموع الفروض أكبر من التركة، فخُفِّضت جميعها بالنسبة نفسها.','Fixed shares exceeded the estate. Each was reduced by the same proportion.')],
    radd:[t('الرَّدّ','Return of surplus'),t('لا عاصب هنا. يُردّ الفائض على أصحاب الفروض غير الزوجين بحسب فروضهم.','No residuary is present. The surplus goes to non-spousal fixed-share heirs in proportion to their shares.')],
    mushtaraka:[t('المشتركة','Shared case'),t('في هذا الاختيار يتقاسم الأشقاء والإخوة لأم الثلث بالتساوي. تختلف فيها المذاهب.','Here full and maternal half-siblings share one third equally. Schools differ on this case.')],
    normal:[r.umariyya?t('إحدى العمريّتين','Umariyya case'):r.residue.n?t('التعصيب','Residuary inheritance'):t('الفروض','Fixed shares'),
      r.umariyya?t('بعد نصيب الزوج أو الزوجات تأخذ الأم ثلث الباقي، ويأخذ الأب ما تبقّى.','The mother receives a third of the balance after the spouse, and the father takes the rest.'):
      r.residue.n?t('يأخذ أصحاب الفروض حصصهم أولاً، ثم يوزّع الباقي على العصبة المستحقين.','After fixed shares, any balance goes to the eligible residuaries.'):
      t('استغرقت الفروض كامل التركة.','The fixed shares account for the full estate.')]
  }[r.mode];
  const familyRows=r.rows.map((v,i)=>{
    const isGroup=v.count>1;
    const percent=(100*v.n/v.d).toFixed(2).replace(/\.00$/,'');
    return `<article class="row${v.n?'':' excluded'}">
      <div class="rowHead"><b><i style="background:${v.n?swatches[i]:'#a8aea7'}"></i>${label(v.key,v.count)}${isGroup?' × '+v.count:''}</b>
      <span class="share">${v.n?fraction(v)+' <small><bdi dir="ltr">'+percent+'%</bdi></small>':t('لا نصيب','No share')}</span></div>
      ${v.n && (isGroup||cash)?'<div class="per">'+(isGroup?t('لكل فرد','Per person')+' '+fraction(v.each)+(cash?' · ':''):'')+(cash?money(cash.each[i]):'')+'</div>':''}
      <p>${t(...reasons[v.reason])}</p>
      ${v.before.n && (v.n*v.before.d!==v.before.n*v.d)?'<small>'+t('الفرض الأصلي للمجموعة','Initial fixed share for the group')+' '+fraction(v.before)+'</small>':''}
    </article>`;
  }).join('');
  $('result').innerHTML=`<div class="summary">
      <div class="topline"><span>${sample>=0?t('مثال افتراضي','Worked example'):t('نتيجة تعليمية','Learning estimate')}</span><span class="good">${check} <bdi>100%</bdi></span></div>
      <small>${net===null?t('مجموع الأنصبة','Total shares'):t('صافي التركة','Net estate')}</small>
      <div class="total">${net===null?'<bdi>1 / 1</bdi>':money(net)}</div>
      <div class="bar" aria-hidden="true">${r.rows.map((v,i)=>v.n?'<span style="width:'+100*v.n/v.d+'%;background:'+swatches[i]+'"></span>':'').join('')}</div>
    </div>
    <div class="body">
      ${matched?'<p class="match">'+check+' '+t('تطابق تعداد الأقارب في القائمتين.','Relative counts match in both lists.')+'</p>':''}
      <div class="topline"><h2>${t('تفصيل الأنصبة','Share breakdown')}</h2><button id="print" class="link" type="button">${print}${t('طباعة','Print')}</button></div>
      <div class="why"><strong>${meta[0]}</strong><p>${meta[1]}</p>
      <p>${t('مجموع الفروض قبل التعديل','Initial fixed shares')} ${fraction(r.fixed)}${r.residue.n?' · '+t('الباقي','Remainder')+' '+fraction(r.residue):''}</p></div>
      ${familyRows}
      <div class="precision">${t('الكسر يخص المجموعة كلها. النِّسب المئوية تقريبية.','Fractions beside a group cover everyone in it. Percentages are approximate.')}
      ${cash&&cash.balance?'<p>'+t('عُرض نصيب الفرد حتى منزلتين دون زيادة. فرق العرض غير الموزّع','Individual amounts are rounded down to two decimals. Unassigned display balance')+' '+money(cash.balance)+'. '+t('اعتمد الكسور الدقيقة عند المراجعة.','Use the exact fractions for review.')+'</p>':''}</div>
    </div>`;
  $('print').onclick=()=>window.print();
}
function calculate(scroll=true){
  $('error').hidden=true;
  if(checking) return finishReview();
  try{
    if(differences.length) throw Error('mismatch');
    const data=read(),counts=familyFrom(data);
    const net=estate(...data.amounts);
    const result=solve(counts);
    if(!data.complete) throw Error('scope');
    lastResult={net,result};show(lastResult);
    if(scroll && matchMedia('(max-width: 850px)').matches)$('output').focus();
  } catch(e){blank();error(e.message);}
}
function startReview(){
  try{
    const original=read();
    solve(familyFrom(original));
    snapshot={original,previous:sample,prior:matched,issues:differences};
    checking=true;differences=[];sample=-1;matched=false;
    clear();sync();blank();$('error').hidden=true;$('spouse').focus();
  } catch(e){error(e.message);}
}
function finishReview(cancel=false){
  try{
    const a=familyFrom(snapshot.original),b=cancel?null:familyFrom(read());
    differences=cancel?snapshot.issues:keys.filter(k=>a[k]!==b[k]).map(k=>[k,a[k],b[k]]);
    matched=cancel?snapshot.prior:!differences.length;
    load(snapshot.original);sample=snapshot.previous;checking=false;snapshot=null;
    $('error').hidden=true;
    sync();blank();
    if(differences.length){$('diff').scrollIntoView({block:'center'});return;}
    if($('complete').checked)calculate(!cancel);
    else if(matched){
      $('diff').hidden=false;
      $('diff').textContent=t('تطابق التعداد. راجع الاستثناءات وأكّد القائمة لعرض الأنصبة.','The counts match. Confirm the scope to calculate.');
      $('complete').focus();
    }
  } catch(e){error(e.message);}
}
function update(k){
  if(k!=='complete'){
    if(sample>=0 || !names.includes(k))$('complete').checked=false;
    sample=-1;
    if(!names.includes(k))matched=false;
  }
  $('error').hidden=true;
  sync();blank();
}
function bind(){
  $('form').onsubmit=e=>{e.preventDefault();calculate()};
  $('form').oninput=e=>update(e.target.id);
  $('form').onclick=e=>{
    const button=e.target.closest('[data-delta]');if(!button)return;
    const k=button.dataset.key, current=readCount($(k).value);
    if(!Number.isInteger(current)||current<0||current>cap(k)){error('count');return;}
    $(k).value=Math.max(0,Math.min(cap(k),current+Number(button.dataset.delta)));
    update(k);
  };
  $('reset').onclick=()=>{
    checking=false;differences=[];matched=false;sample=-1;snapshot=null;clear();sync();blank();$('error').hidden=true;
    $('gross').focus();
  };
  $('reference').onclick=()=>{$('method').open=true};
  $('compare').onclick=startReview;$('cancel').onclick=()=>finishReview(true);
  $('language').onclick=()=>{
    const saved=read(),prior=lastResult,opened=$('method').open;
    ar=!ar;draw();load(saved);$('method').open=opened;sync();if(prior){lastResult=prior;show(prior)}else blank();
    $('language').focus({preventScroll:true});
  };
  for(const btn of document.querySelectorAll('[data-example]'))btn.onclick=()=>{
    if(checking)return;
    sample=Number(btn.dataset.example);
    const [f,cash]=cases[sample];matched=false;differences=[];clear();
    $('gross').value=cash;$('spouse').value=f.husband?-1:f.wives||0;
    $('father').checked=!!f.father;$('mother').checked=!!f.mother;
    for(const k of keys.slice(4))$(k).value=f[k]||0;
    $('siblings').open=keys.slice(6).some(k=>f[k]);
    $('complete').checked=true;sync();calculate();
  };
}
draw();sync();blank();
if(location.hash==='#method')$('method').open=true;

