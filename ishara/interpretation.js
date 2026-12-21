// Prompts for the caregiver to verify. No intent scores or diagnoses.
const option=(title,idea,tryIt='')=>({title,idea,tryIt});
export const idle=option('What happened just before?','Compare the prompts with what you saw and heard. Ishara can’t tell why a child is crying.');
export function wordsMeaning(phrase,signal){
  const words=String(phrase).trim();
  const s=words.toLowerCase().replace(/['’]/g,'').replace(/[^a-z]+/g,' ').trim();
  const reach=signal?.kind==='reach' && signal.region ? ' An arm also extended toward the '+signal.region+' of the frame.' : '';
  const say=(title,note,action)=>option(title,'“'+words+'”'+reach+' '+note,action);
  if(/\b(pain|ouch|hurts?|sore|ow|owie|sick|tummy ache|boo boo)\b/.test(s))
    return say('Check for discomfort','Check on the child directly. A transcript can miss important words.','Ask “Where does it hurt?” and let them point. Seek medical care if they seem unwell.');
  if(/\b(no|nope|not|dont|stop|enough|finished|all done|go away|leave me|let go)\b/.test(s))
    return say('Is it time for a pause?','They may be declining something or correcting a misunderstanding.','Pause and ask “What would you like to change?” Wait for a word or gesture.');
  if(/\b(what|whats|where|wheres|why|how|who|whos|which)\b/.test(s))
    return say('Was that a question?','They may be asking about something around them.','Name what they are looking at or offer a short answer, then give them time to respond.');
  if(/\b(pick me up|hold me|hug|cuddle|come here|carry me|up please)\b/.test(s))
    return say('Would they like you nearby?','They may be asking for company or comfort.','Move closer and offer open arms. Wait for them to respond.');
  if(/\b(water|drink|milk|thirsty|hungry|eat|food|snack|bottle|juice)\b/.test(s))
    return say('Are they talking about food or a drink?','They might be naming an item or asking for it.','Point to the item and check. Follow their usual age-appropriate feeding routine and respect a refusal.');
  if(/\b(open|help|close|fix|stuck|fell|dropped|bring|give me|pass me|get me)\b/.test(s))
    return say('Would help be welcome?','They might want to do something or reach an object.','Ask “Can I help?” and wait for them to show you.');
  if(/\b(more|again|another|one more|repeat)\b/.test(s))
    return say('Another turn?','They may want more of something or a repeat of an activity.','Ask “Again?” and wait for a response before continuing.');
  if(/\b(look|watch|see|there|over here)\b/.test(s))
    return say('What caught their attention?','They may be inviting you to look with them.','Follow their gesture, name what you see and wait.');
  if(/\b(want|that|this|those|these|mine)\b/.test(s))
    return say('Which one?','They may be identifying an object or asking for it.','Offer two safe choices and leave time for them to point or respond.');
  if(/\b(mama|mom|mum|mommy|mummy|dad|daddy|papa|grandma|grandpa)\b/.test(s))
    return say('Are they calling someone?','A name can be a way to get someone’s attention.','Acknowledge them and wait for a look, word or gesture.');
  return say('Listen for the next clue','One phrase can mean different things in different situations.','Repeat what you heard and wait for a response. Correct any transcript errors first.');
}
export function explain(signal,sound,age,context,words=''){
  if(words.trim())return wordsMeaning(words,signal);
  const k=signal?.kind, region=signal?.region||'center';
  const where=' at the '+region+' of the frame'+(signal?.object?', near a possible object ('+signal.object+')':'');
  const a=sound?.kind, cry=a==='cry', talk=a==='speech', play=context==='play', feed=context==='feed';
  const little=age==='baby';
  if(k==='handMouth'&&little)return option('What other cues did you see?','A hand near the mouth can be a feeding cue or a way to settle. A single movement cannot distinguish the two.','Think about their last feed and look for other cues. Follow their usual feeding routine and pause if they turn away.');
  if(cry&&k==='armsUp'&&!little)return option('Would they like you close?','Raised arms coincided with a sound like crying. Check their comfort and surroundings first.','Move closer and offer comfort. Wait to see whether they lean toward you.');
  if(cry)return option('Check on the child first','A sound resembled crying. The recording cannot tell you the cause.',(context==='bed'?'Reduce noise and light if helpful. ':'Check for discomfort and changes in the surroundings. ')+'Stay with them and look for signs they need help. If concerned, seek medical care.');
  if(['handTap','footTap'].includes(k))return option(a==='knock'?'Movement and a tapping sound':'Repeated movement','The '+(k==='handTap'?'hand':'foot')+' moved repeatedly'+where+'. Video alone cannot confirm contact.','Look at what is within reach. If they seem to be playing, pause to see whether they repeat the action.');
  if(k==='armsUp'&&!little)return option('An invitation to come closer?',context==='away'?'Raised arms during a goodbye can be a request for closeness.':'Raised arms can be a stretch, play or an invitation.','Offer open arms and wait for a response.');
  if(k==='reach'&&!little){
    if(feed)return option('Which item caught their eye?','An arm extended'+where+'. They may be exploring the food or a utensil.','Name one item and wait for a response. Pause if they turn away.');
    return option('Follow the reach','An arm extended'+where+(talk?' as a speech-like sound was heard.':'.')+' They may want to share your attention.',(play?'Name a nearby toy':'Look in the same direction')+' and wait for a response. Try “Can you show me?”');
  }
  if(a==='laugh')return option('A moment to share?','The sound resembled laughter. It may have come from someone else.','If the child is engaged, pause and let them signal whether to continue.');
  if(talk)return option('Whose voice did you hear?','Speech-like sounds can come from anyone nearby, including a screen.','If the child spoke, repeat what you heard and wait. Check a transcript before using it.');
  if(k==='footMove'||k==='kick')return option('Look at the space around their feet','The feet moved'+where+'. Movement alone cannot tell you how they feel.',play?'Pause the activity and watch what changes.':'Check that they can move comfortably and watch what happens next.');
  if(k==='handMouth')return option('What was near their mouth?','A hand came close to the mouth. The camera may misjudge distance.','Check what they are holding and make sure it is safe.');
  if(k)return option('Look at the surrounding activity',(signal.label||'Movement')+where+'. One movement has several possible explanations.',context==='stop'?'Pause and ask “Another turn?”':'Notice what happened just before the movement and what changed afterward.');
  if(a==='knock')return option('Where did the sound come from?','A short tapping sound was heard. The source is unclear.','Look for a nearby object moving at the same time.');
  if(a==='music')return option('Background audio','Music or a nearby screen can make quiet sounds harder to hear.','If helpful, reduce background noise and listen again.');
  return option('Wait for a clearer cue','There is too little information to suggest a specific prompt.','Notice what happened just before and after the sound or movement.');
}
