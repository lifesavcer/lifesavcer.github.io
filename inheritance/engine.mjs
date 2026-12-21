// SPDX-License-Identifier: GPL-3.0-only
// Educational Sunni model. Scope, conditions and sources are documented in README.md.
// Fixed shares start in twenty-fourths. Group and per-person ratios stay exact.
export const keys = ['husband','wives','father','mother','sons','daughters',
  'brothers','sisters','pBrothers','pSisters','mBrothers','mSisters'];
export const cap = key => ['husband','father','mother'].includes(key) ? 1 : key==='wives' ? 4 : 99;

function fail(code) { throw new RangeError(code); }
function gcd(a,b){ while (b) [a,b]=[b,a%b]; return a; }
export function ratio(n,d) {
  if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d) || n<0 || d<=0) fail('math');
  const g=gcd(n,d);
  return {n:n/g,d:d/g};
}
export function solve(input) {
  if (!input || typeof input!=='object' || Array.isArray(input) ||
    ![Object.prototype,null].includes(Object.getPrototypeOf(input)) ||
    Object.keys(input).some(k=>!keys.includes(k))) fail('unknown');
  const c=Object.fromEntries(keys.map(k=>[k,Object.hasOwn(input,k)?input[k]:0]));
  for (const [k,v] of Object.entries(c)) {
    if (!Number.isInteger(v) || v<0 || v>cap(k)) fail('count');
  }
  const {husband:h,wives:w,father:f,mother:m,sons:s,daughters:d,brothers:b,sisters:z,
    pBrothers:pb,pSisters:pz,mBrothers:mb,mSisters:mz}=c;
  if (h&&w) fail('spouses');
  if (!keys.some(k=>c[k])) fail('empty');
  if (!keys.slice(2).some(k=>c[k])) fail('alone');
  const child=s+d, maternal=mb+mz, siblings=b+z+pb+pz+maternal;
  const spouse=h?(child?6:12):w?(child?3:6):0;
  const umariyya=!!(spouse && f && m && !child && siblings<2);
  const shared=!!(h && m && !child && !f && maternal>=2 && b);
  const rows=keys.filter(k=>c[k]).map(key=>({key,count:c[key],fixed:0,weight:0,reason:'',n:0,d:1}));
  const row=Object.fromEntries(rows.map(r=>[r.key,r]));
  function put(k,fixed,weight,reason) {
    if (c[k]) Object.assign(row[k],{fixed,weight,reason});
  }
  function block(list,reason){for(const k of list)put(k,0,0,reason);}
  function pair(male,female,reason){
    put(male,0,2*c[male],reason);put(female,0,c[female],reason);
  }
  function femaleShare(k){put(k,c[k]===1?12:16,0,c[k]===1?'half':'twoThirds');}
  put(h?'husband':'wives',spouse,0,child?'spouseChildren':'spouseOnly');
  put('mother',umariyya?(24-spouse)/3:child||siblings>=2?4:8,0,
      umariyya?'umariyya':child?'motherChild':siblings>=2?'motherSibs':'motherThird');
  put('father',child?4:0,s?0:1,s?'fatherSon':d?'fatherDaughter':'fatherRest');
  if (s) pair('sons','daughters',d?'double':'sonsRest');
  else femaleShare('daughters');

  const halves=['pBrothers','pSisters'];
  if (f||s) block(keys.slice(6),f?'blockedFather':'blockedSon');
  else {
    if (d) block(['mBrothers','mSisters'],'blockedChild');
    if (!shared) {
      if (b) {
        pair('brothers','sisters',z?'double':'brothersRest');
        block(halves,'blockedBrother');
      } else if (z && d) {
        put('sisters',0,z,'sistersRest');
        block(halves,'blockedSister');
      } else {
        femaleShare('sisters');
        if (pb) pair('pBrothers','pSisters',pz?'double':'brothersRest');
        else if (d) put('pSisters',0,pz,'sistersRest');
        else if (z>=2) block(['pSisters'],'blockedTwo');
        else if (z===1) put('pSisters',4,0,'completeSixth');
        else femaleShare('pSisters');
      }
    } else block(halves,'blockedBrother');
  }
  // The maternal half-siblings form one fixed-share pool. The shared case (art. 240)
  // includes full siblings in that same pool, with equal shares per person.
  const pool = (!f && !child && maternal) ? (maternal===1?4:8) : 0;
  const members=shared?maternal+b+z:maternal;
  const poolKeys=shared?['mBrothers','mSisters','brothers','sisters']:['mBrothers','mSisters'];
  if(pool)for(const k of poolKeys)put(k,0,0,shared?'shared':maternal===1?'maternalOne':'maternalMany');
  const base=pool+rows.reduce((v,r)=>v+r.fixed,0);
  const weights=rows.reduce((v,r)=>v+r.weight,0);
  const mode=shared?'mushtaraka':base>24?'awl':base<24&&!weights?'radd':'normal';
  const rest=Math.max(0,24-base);
  // Radd leaves the spousal share intact and scales the eligible fixed shares.
  for(const r of rows) {
    const pooled=pool && poolKeys.includes(r.key);
    const fixed=pooled?ratio(pool*r.count,members):ratio(r.fixed,1);
    r.before=ratio(fixed.n,24*fixed.d);
    const isSpouse=['husband','wives'].includes(r.key);
    let result=r.before;
    if(mode==='awl') result=ratio(fixed.n,base*fixed.d);
    else if(mode==='radd'&&!isSpouse) result=ratio(fixed.n*(24-spouse),24*fixed.d*(base-spouse));
    else if (r.weight && rest) result=ratio(r.fixed*weights+rest*r.weight,24*weights);
    Object.assign(r,result,{each:ratio(result.n,result.d*r.count)});
    if (!r.n && r.weight) r.reason='exhausted';
    if (!r.reason) fail('math');
  }
  let sum=ratio(0,1);
  for(const r of rows) sum=ratio(sum.n*r.d+r.n*sum.d,sum.d*r.d);
  if(sum.n!==1 || sum.d!==1) fail('math');
  return {rows,mode,umariyya,fixed:ratio(base,24),residue:ratio(rest,24)};
}

export function digits(value){
  return String(value).trim().replace(/[٠-٩]/g,t=>String(t.charCodeAt(0)-1632))
    .replace(/[۰-۹]/g,t=>String(t.charCodeAt(0)-1776)).replace(/٫/g,'.').replace(/٬/g,',');
}
export function cents(raw){
  const s=digits(raw);
  if (!/^(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)(?:\.[0-9]{1,2})?$/.test(s)) fail('amount');
  const [whole,fraction='']=s.replaceAll(',','').split('.');
  if(whole.length>15) fail('amount');
  return BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0'));
}
// Accept only independently verified deductions. Never assume a bequest.
export function estate(gross,costs='',debts='',will=''){
  const money=[gross,costs,debts,will].map(v=>digits(v)?cents(v):0n);
  const [value,funeral,owed,bequest]=money;
  if(!digits(gross) && !funeral && !owed && !bequest) return null;
  const assets=value-funeral-owed;
  if(assets<=0n || bequest>=assets) fail('net');
  if(bequest*3n>assets) fail('will');
  return assets-bequest;
}
export function amounts(net,rows){
  const each=rows.map(({each:{n,d}})=>net*BigInt(n)/BigInt(d));
  const balance=rows.reduce((v,r,i)=>v-each[i]*BigInt(r.count),net);
  return {each,balance};
}

