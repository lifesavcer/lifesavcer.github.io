const fs=require('node:fs'),assert=require('node:assert/strict');
const {JSDOM,VirtualConsole}=require('jsdom');
const file=process.argv[2]||'health-calculators/index.html';
const src=fs.readFileSync(file,'utf-8'), errors=[];
const v=new VirtualConsole();v.on('jsdomError',e=>errors.push(String(e)));
const d=new JSDOM(src,{url:'https://local.test/health-calculators/',runScripts:'dangerously',virtualConsole:v});
const w=d.window, doc=w.document,el=id=>doc.getElementById(id);
let tests=0;
function ck(a,b){assert.deepStrictEqual(a,b);tests++}
function input(i,v){const field=el('field-'+i);field.value=v;field.dispatchEvent(new w.Event('input',{bubbles:true}))}
const answer=()=>el('number').textContent;
function set(values){values.forEach((v,i)=>input(i,v))}
function calc(values,s){set(values);ck(answer(),String(s))}
const expected=['2','4.5','NT','441','65','20','5'];
async function suite(){
 ck(errors,[]);ck(doc.querySelectorAll('nav button').length,7);
 ck(doc.documentElement.lang,'en');
 ck(/\b(fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|document\.cookie|indexedDB)\b/i.test(src),false);

 for(let i=0;i<7;i++){
  const b=doc.querySelectorAll('nav button')[i]; b.click();
  await new Promise(resolve=>w.setTimeout(resolve,10));
  ck(el('choose').value,String(i)); ck(answer(),'—'); ck(el('working').textContent,'');ck(el('tip').textContent,'');
  el('sample').click(); console.log(b.textContent,answer(),el('units').textContent);
  ck(answer(),expected[i]);ck(el('example').hidden,false);ck(el('tip').textContent,'');
  ck(doc.querySelectorAll('.refs a[href^="https:"]').length>=1,true);
  ck(doc.querySelectorAll('#fields label').length,doc.querySelectorAll('#fields select,#fields input').length);
  el('reset').click();ck(answer(),'—');ck(el('example').hidden,true);ck(el('working').textContent,'');
 }
 w.draw(0);
 calc([64,7,29,0,90,61],0);calc([65,7,29,0,90,61],1);calc([65,7.01,30,1,89,60],5);calc([64,7,29,0,90,60],1);calc([64,7,29,0,89,61],1);
 calc([64,7,30,1,90,95],'—');ck(el('tip').textContent.includes('Diastolic'),true);
 calc([15,1,28,0,112,68],'—');calc([18,0,28,0,112,68],'—');calc([18,7,28,'',112,68],'—');
 w.draw(1);calc([1,0,100,0,0,1,0],4);ck(el('units').textContent.includes('unlikely'),true);
 calc([0,0,101,1,1,0,0],4.5);ck(el('units').textContent.includes('PE likely'),true);
 calc([1,1,105,1,1,1,1],12.5);calc([0,0,100,0,0,0,0],0);
 w.draw(2);calc([1,1,1],3);calc([4,5,6],15);calc([3,'NT',5],'NT');ck(el('working').textContent.includes('VNT'),true);
 w.draw(3);calc([400,1000],400);ck(el('units').textContent.includes('400 ms'),true);calc([350,500],441);calc([500,500],'—');
 w.draw(4);calc([58,'F',1,'mg'],65);calc([58,'F',88.4,'si'],65);calc([70,'M',0.9,'mg'],92);
 calc([50,'M',1,'si'],'—');calc([17,'F',1,'mg'],'—');calc([50,'M',0,'mg'],'—');
 w.draw(5);calc([140,104,24],12);calc([140,110,30],0);calc([140,112,30],-2);calc([140,110,''],'—');
 w.draw(6);calc([295,140,90,14,0],5);calc([295,140,90,14,46],-5);calc([295,140,90,14,''],'—');
 el('choose').value='1';el('choose').dispatchEvent(new w.Event('change'));await new Promise(r=>w.setTimeout(r,10));ck(w.location.hash,'#wells');ck(el('area').textContent,'Wells for PE');ck(errors,[]);
 console.log('Checks passed',tests);w.close();
}
suite().catch(e=>{console.error(e,errors);process.exit(1)});

