let fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let src=fs.readFileSync('anki-gesture/src/touchpad.js','utf8');
let t=0, events={},messages=[],el={closest:()=>false},ctx=vm.createContext({window:{},performance:{now:()=>t},document:{addEventListener:(name,h)=>events[name]=h},getSelection:()=>'',setTimeout,clearTimeout,pycmd:msg=>messages.push(msg)});
function attach(id,side){vm.runInContext(src.replace('PARAMS',JSON.stringify([id,side,250])),ctx)}
function drag(x){for(const [ev,pos] of [['pointerdown',100],['pointerup',100+x]])events[ev]({button:0,target:el,clientX:pos,clientY:100})}
attach('42','question');drag(75);assert.deepEqual(messages,['ankiPad:42:question:show']);attach('42','answer');t=150;drag(-80);assert.equal(messages.length,1);assert.equal(ctx.window.ankiPad.sent,false);t=330;drag(90);assert.equal(messages.at(-1),'ankiPad:42:answer:right');drag(95);assert.equal(messages.length,2);
attach('43','answer');t=650;drag(-90);assert.equal(messages.at(-1),'ankiPad:43:answer:left');attach('44','answer');t=976;ctx.window.ankiPad.enabled=false;drag(80);assert.equal(messages.length,3);console.log('PASS early swipe, retry, repeated swipe, both ratings, disabled')
