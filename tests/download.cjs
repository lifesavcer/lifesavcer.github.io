const {JSDOM}=require('jsdom'),assert=require('node:assert/strict');
const dom=new JSDOM(require('fs').readFileSync('download-time/index.html','utf-8'),{runScripts:'dangerously'});
const d=dom.window.document;
const id=x=>d.getElementById(x);
let checks=0;
const eq=(a,b)=>{assert.equal(a,b);checks++};
function type(key,value){id(key).value=value;id(key).dispatchEvent(new dom.window.Event('input',{bubbles:true}))}
const msg=k=>id(k).textContent;
function set(s,u,v,r,h=0){for(const [k,val] of Object.entries({size:s,unit:u,speed:v,rate:r,overhead:h}))type(k,val)}
const time=t=>eq(msg('result'),t);
try {
  time('13 min 20 s');eq(msg('speedOut'),'6.25 MB/s');eq(msg('finish').includes('local time.'),true);
  set(1,'GB',1,'Gbps');time('8 s');
  set(1,'GiB',1,'MiB/s');time('17 min 4 s');
  set(100,'MB',8,'Mbps');time('1 min 40 s');type('slider',20);time('2 min 5 s');
  eq(msg('speedOut'),'800 KB/s');eq(msg('ideal'),'1 min 40 s');eq(msg('extra'),'25 s');eq(id('overhead').value,'20');
  type('overhead','');time('1 min 40 s');eq(id('slider').value,'0');
  for(const [a,b,t] of [['small',250,'3 min 20 s'],['video',5,'13 min 20 s'],['large',80,'2 h 50 min 40 s']]){
    d.querySelector('[data-preset='+a+']').click();eq(+id('size').value,b);time(t)
  }
  for(const [k,v] of [['size',0],['speed',-1],['overhead',-1],['overhead',100],['overhead',5.5]]){
    set(1,'GB',1,'Gbps');type(k,v);time('—');eq(id(k).getAttribute('aria-invalid'),'true');eq(msg('err').length>0,true);
  }
  set(1,'KB',1,'GB/s');time('1 s');
  set(1,'TB',1,'MB/s');time('11 d 13 h 46 min 40 s');
  set(1,'TiB',1,'GiB/s');time('17 min 4 s');
  set(1,'KiB',1,'KiB/s');time('1 s');
  set(1,'MB',1,'KB/s');time('16 min 40 s');
  set(3.6,'GB',1,'MB/s');time('1 h');
  set(1,'KB',1,'Kbps',99);time('13 min 20 s');
  set(1,'MB',1,'MB/s',90);time('10 s');
  set(1,'TiB',1e-18,'Kbps');time('—');
  d.querySelector('[type=reset]').click();time('—');eq(msg('err'),'');eq(id('speed').value,'');eq(id('size').value,'');eq(id('overhead').value,'0');eq(id('unit').value,'GB');eq(id('rate').value,'Mbps');
  console.log(checks+' download tests passed')
}finally{dom.window.close()}
