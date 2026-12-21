// Caregiver-confirmed observations. No detector output is written to the diary.
export const infantSigns={toFeed:'Turned toward the breast or bottle',lips:'Made sucking motions with the lips',hand:'Brought a hand to the mouth'};
export const mealSigns={food:'Reached for food',offer:'Opened their mouth when offered food',more:'Signaled for more with a gesture or sound'};
export const extraSigns={stop:'Closed their mouth or turned away when offered food or milk',rest:'Turned away during play',tired:'Yawned or was due for sleep',contact:'Reached toward me',whimper:'Whimpered briefly between quiet spells',cry:'Cried repeatedly',comfort:'I noticed a wet diaper or uncomfortable clothing',unsure:'I’m not sure'};
export function cueList(age){
  let base=age==='baby'?infantSigns:['infant','toddler'].includes(age)?mealSigns:{};
  return {...base,...extraSigns};
}
export function checkCues(age,selected=[]){
  const has=k=>selected.includes(k),young=age==='baby',older=['young','older'].includes(age);
  const hits=Object.keys(young?infantSigns:mealSigns).filter(has).length;
  const food=young?'a feed':'food';
  let title='Sound alone cannot tell you why',body='Think about what happened just before the crying. Check your child’s comfort and see how they respond. If they seem ill, seek help without waiting for the app.';
  let reason='';
  if(has('stop')){
    title='Pause the feed or meal';
    body='Closing their mouth or turning away may mean they are full or need a break. Respect that cue even if they seemed hungry earlier.';
    reason='If your baby is refusing feeds and this is unusual for them, seek urgent medical advice.';
  }else if(!age){
    title='Choose an age group to review feeding cues';
    body='A young baby may show hunger differently from a child who eats solid food. The other cues can help you understand the situation.';
  }else if(!older&&hits>=2){
    title='Hunger is one possibility';
    body='You noticed several cues that may mean your child wants '+food+'. '+(young?'Gently offer their usual feed and see how they respond.':'Offer familiar food suitable for their age and see how they respond.')+' Stop if they turn away or refuse.';
    reason='Settling after '+food+' does not prove they were hungry. Being close to you may also have helped.';
  }else if(!older&&hits===1){
    title='One possible hunger cue';
    body=young?'Sucking can be soothing. See if your baby turns toward the breast or bottle and accepts a feed.':'Your child may be hungry or curious about the food. See if they ask for it and open their mouth when you offer it.';
    reason='You can respond without waiting for another cue.';
  }else if(has('comfort')){
    title='Check the discomfort you noticed';body='Check the diaper and clothing. Adjust anything that seems uncomfortable and see whether your child settles.';
  }else if(has('rest')||has('tired')){
    title='They may need a break';body='Reduce noise and activity. Let your child decide whether to return to play or rest. Avoid insisting on eye contact.';
  }else if(has('contact')){
    title='They may want to be close';body='Move closer, open your arms and see if they lean toward you. They may also be reaching for something or asking for help.';
  }else if(has('whimper')&&!has('cry')){
    title='Short bursts of fussing';body='Brief whimpers with quiet spells can sound like fussing. Note what happened beforehand and what helped. One moment tells you little about a child’s temperament.';
  }else if(older){
    title='Offer a simple choice';body='The feeding cues here are for children under two. Ask whether your child wants to eat or rest. Give them time to answer with a word or gesture.';
  }
  if(has('cry')&&!has('stop'))reason='Seek emergency medical help if your child’s cry is unusually weak, high-pitched or continuous.';
  return {title,body,reason};
}
export const types={fuss:'Fussing or restlessness',cry:'Crying',turn:'Turned away',move:'Especially active at this moment',play:'Played quietly',unsure:'Unclear'};
export const contexts={'':'Unspecified',play:'During play',feed:'At feeding time',bed:'Before sleep',away:'When I moved away',stop:'When an activity stopped',talk:'During a conversation',wake:'After waking',noise:'Noise or crowds'};
export const actions={'':'No action recorded',feed:'Offered food or milk',hold:'Held them or stayed close',rest:'Reduced stimulation',care:'Changed diaper or adjusted clothing',play:'Joined in play',wait:'Paused and waited',speak:'Responded to their sound',other:'Other action'};
export const results={settle:'Settled',partly:'Partly settled',again:'Returned to the activity',gesture:'Responded with a gesture',voice:'Responded with a sound',same:'No change',unclear:'Unclear'};
export const signLabels={...infantSigns,...mealSigns,...extraSigns};
export const key='ishara.observations.1';
export function dayStart(now,n=0){
  const d=new Date(now);return new Date(d.getFullYear(),d.getMonth(),d.getDate()+n).getTime();
}
export function validate(row,now=Date.now()){
  return row&&Number.isFinite(row.when)&&row.when>=dayStart(now,-6)&&row.when<=now&&
    Object.hasOwn(types,row.type)&&Object.hasOwn(contexts,row.context)&&Object.hasOwn(actions,row.action)&&Object.hasOwn(results,row.response)&&
    (row.duration===null||(Number.isFinite(row.duration)&&row.duration>0&&row.duration<=1440))&&
    Array.isArray(row.signs)&&row.signs.every(k=>Object.hasOwn(signLabels,k));
}
export function report(rows,now=Date.now()){
  const days=Array.from({length:7},(_,i)=>({date:dayStart(now,i-6),fuss:0,cry:0,other:0}));
  const known=[],attempts={},settings={};
  let turns=0,back=0;
  for(const r of rows){
    if(!validate(r,now))continue;
    const day=days.find(x=>x.date===dayStart(r.when));
    if(r.type==='turn'&&r.response!=='unclear'){turns++;if(r.response==='again')back++}
    if(r.type==='fuss'||r.type==='cry'){
      day[r.type]++;
      if(r.duration!=null)known.push(r.duration);
      if(r.context)settings[r.context]=(settings[r.context]||0)+1;
      if(r.action&&['settle','partly','same'].includes(r.response)){
        const a=attempts[r.action]??={total:0,settled:0};a.total++;if(r.response==='settle')a.settled++;
      }
    }else day.other++;
  }
  known.sort((a,b)=>a-b);
  const k=known.length,median=k?(known[Math.floor(k/2)]+known[Math.floor((k-1)/2)])/2:null;
  return {days,known:k,median,settings,attempts,turns,back};
}
export function numberOfMinutes(str){
  const s=str.trim().replace(/[\u0660-\u0669]/gu,c=>String(c.charCodeAt(0)-0x660)).replace(/[\u06f0-\u06f9]/gu,c=>String(c.charCodeAt(0)-0x6f0)).replace(/[,\u060c\u066b]/gu,'.');
  return !s?null:/^(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)$/.test(s)?Number(s):NaN;
}
