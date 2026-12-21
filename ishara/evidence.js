// Reviewed sources are attached to the specific question they inform.
// Paper performance metrics apply only to the studies that reported them.
const sources={
  natural:['Lockhart-Bouron et al. · Communications Psychology, 2023','https://doi.org/10.1038/s44271-023-00022-z'],
  parga:['Parga et al. · Pediatric Research, 2020','https://doi.org/10.1038/s41390-019-0592-4'],
  review:['Systematic review of 17 studies · Science Progress, 2026','https://pubmed.ncbi.nlm.nih.gov/41533681/'],
  fuss:['Galhotra et al. · Interspeech, 2026 · Table 3','https://www.isca-archive.org/interspeech_2026/galhotra26_interspeech.pdf'],
  feed:['CDC · Signs Your Child Is Hungry or Full','https://www.cdc.gov/infant-toddler-nutrition/mealtime/signs-your-child-is-hungry-or-full.html'],
  rest:['NHS · Understanding your baby','https://www.nhs.uk/best-start-in-life/baby/baby-basics/bonding-with-your-baby/understanding-your-baby/'],
  soothe:['NHS · Soothing a crying baby','https://www.nhs.uk/baby/caring-for-a-newborn/soothing-a-crying-baby/'],
  pain:['Canadian Paediatric Society · Pain assessment in children','https://cps.ca/en/documents/position/pain-assessment-and-management'],
  urgent:['NHS · Urgent medical help for children under five','https://www.nhs.uk/baby/health/when-to-get-urgent-medical-help-for-babies-and-children-under-5/'],
  nice:['NICE NG127 · Recommendations 1.17.1 and 1.18.2','https://www.nice.org.uk/guidance/ng127/chapter/Recommendations-for-children-aged-under-16'],
  head:['Schmitow et al. · Head direction and attention, 2013','https://doi.org/10.1177/0165025413495749'],
  play:['Yu & Smith · PLOS ONE, 2013','https://doi.org/10.1371/journal.pone.0079659'],
  face:['Zaharieva et al. · Behavior Research Methods, 2024','https://pubmed.ncbi.nlm.nih.gov/38273072/'],
  arms:['CDC · Communication at 9 months','https://www.cdc.gov/act-early/milestones/9-months.html'],
  point:['CDC · Communication at 15 months','https://www.cdc.gov/act-early/milestones/15-months.html'],
  share:['Liszkowski · Gesture, 2005','https://doi.org/10.1075/gest.5.1.11lis'],
  turns:['Ferjan Ramírez et al. · PNAS, 2020','https://doi.org/10.1073/pnas.1921653117'],
  respond:['Harvard Center on the Developing Child · Serve and Return','https://developingchild.harvard.edu/resources/handouts-tools/5-steps-for-brain-building-serve-and-return/'],
  course:['Vermillet et al. · Child Development, 2022','https://doi.org/10.1111/cdev.13760'],
  logs:['Barr et al. · Archives of Disease in Childhood, 1988','https://doi.org/10.1136/adc.63.4.380'],
  traits:['Rothbart laboratory · Infant Behavior Questionnaire','https://research.bowdoin.edu/rothbart-temperament-questionnaires/instrument-descriptions/the-infant-behavior-questionnaire/'],
  clips:['Piczak · ESC-50 sound dataset','https://github.com/karolpiczak/ESC-50'],
  audio:['TensorFlow · YAMNet audio events','https://www.tensorflow.org/tutorials/audio/transfer_learning_audio'],
  mesh:['Google AI Edge · Face Landmarker','https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker'],
  pose:['Google AI Edge · Pose Landmarker','https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker'],
  speech:['Whisper Tiny · Model card and limitations','https://huggingface.co/openai/whisper-tiny']
};
const chapters=[
  ['Crying','Can you hear why a baby cries?',
    'You can often hear a change in the sound. To understand the need, check what happened just before it and how your baby responds.',
    [
      ['Why a hunger prediction can mislead','Researchers analysed 39,201 short cries from just 24 babies aged 15 days to 3½ months. They inferred the cause mainly from what settled the baby. A model distinguished hunger, physical discomfort and isolation with 36% accuracy on held-out recordings, close to the 33% expected by chance. The comparison excluded pain.',['natural']],
      ['Why some studies report stronger results','A different study classified 1,000 cries as fussiness, hunger or pain with 71.5% accuracy. Its pain examples came from vaccination or ear piercing. Different labels and recording conditions change the task. A review of 17 studies also found widely varying results. None of these figures measures Ishara’s accuracy.',['parga','review']],
      ['Fussing can sound like short whimpers','In 66 hours of preselected home audio, a research system had a macro F1 score of 0.803 for distress versus other sounds. When researchers separated crying, fussing and other sounds, the macro F1 fell to 0.624. Precision for fussing was just 0.328, so many alerts were false. F1 combines precision and recall. Macro F1 gives each category equal weight. It is not a probability for your child.',['fuss']],
      ['What you can try','Check comfort and safety first. Notice whether the child is reaching, rooting, turning away, or seeking closeness. Try a gentle response, then record what changed. A baby who settles during a feed may also have been comforted by contact.',['soothe','feed']]
    ]],
  ['Feeding','What makes hunger plausible?',
    'Crying can come late. Feeding cues that appeared before the sound are often more useful. A pause or refusal takes priority over an earlier request.',
    [
      ['Birth through 5 months','Look for a hand near the mouth together with turning toward the breast or bottle, or lip movements. Hand-to-mouth activity alone is ambiguous. Follow the baby’s usual feeding plan. Pause if the baby closes their mouth or turns away.',['feed']],
      ['6 through 23 months','Check whether a reach is actually directed toward food. Does the child open their mouth when food is offered or ask for more? Pushing food away, turning away or keeping the mouth closed is a reason to pause.',['feed']],
      ['Age 2 years and up','The CDC guide above ends at 23 months. Ishara does not extend its infant feeding rule to older children. Ask what the child wants, offer a simple choice and listen to the answer.',['feed','respond']],
      ['If the signals conflict','The app uses only the signs you select for this check. A stop cue overrides hunger prompts. Two supporting signs trigger a stronger prompt than one. This count is a conservative design choice without a validated diagnostic threshold.',['feed']]
    ]],
  ['Face & attention','Where did the face turn?',
    'Describe the visible movement. A child who looks away from your face may still be playing with you.',
    [
      ['A toy can be the shared focus','In a study using eye trackers, parents and one-year-olds coordinated attention through the objects they held. Watch what the child reaches for and whether they return to the activity after a pause. You can mark that response in the diary.',['play']],
      ['Head direction has limits','A study in 6- and 12-month-olds found that head turns could fall short of the target direction. Ishara reports left or right on the screen and approximate forward orientation. The return counter describes a head position change. Only you can confirm a return to play.',['head']],
      ['Why the app describes the mouth','Among 58 infants studied at 4 and 8 months, an infant-specific system could separate positive from other displays better than it could distinguish negative from neutral ones. For the latter task, the area under the curve was 0.58, close to 0.50 for chance. Ishara uses different software and reports visible movements such as an open mouth or raised lip corners.',['face']],
      ['A pause can be helpful','When your baby turns away during play, reduce noise or movement briefly and wait for another cue. If a child abruptly stops an activity and seems to lose awareness, seek urgent paediatric assessment. If they are unresponsive now, call emergency services.',['rest','nice','urgent']]
    ]],
  ['Interaction','A request, or something to share?',
    'A child extends an arm toward a toy. First name the toy and pause. If they keep reaching, offer help and watch what happens.',
    [
      ['Requests and shared interest','Raising both arms can be a request to be picked up. A pointing gesture may request help or draw your attention to an event. The CDC gives age-related examples. A pose estimate cannot establish what a child meant or whether they achieved a developmental milestone.',['arms','point','share']],
      ['Tapping and kicking','A hand moving down twice near the same spot may be exploring a sound. A foot can move during play or when a child shifts position. Check what is actually there. A nearby object in a flat picture may be far away in depth.',['arms']],
      ['Leave space for a reply','In a randomised study of 71 families, coaching from 6 to 14 months increased parent–child conversational turns over the study period. Respond to a sound or gesture, pause and let the next response be a sound, a look or a movement. The diary lets you record the response yourself.',['turns','respond']],
      ['Whose voice was it?','A phone microphone can pick up siblings, adults or a TV. The Arabic text draft can contain words nobody said. Only confirm words you personally heard from the child. Language suggestions use a small set of phrases.',['speech']]
    ]],
  ['Patterns','What is worth tracking across days?',
    'Start with one question, such as “Does fussing tend to happen when play ends?” Include ordinary, calm moments at comparable times.',
    [
      ['Fussing describes an episode','A review covering 7,580 infants in 57 studies and 17 countries found wide variation in crying across the first year. A few selected recordings cannot establish a typical daily amount. Record the episode without assigning a personality label.',['course']],
      ['What changed after your response?','A small diary study compared parent reports for ten six-week-olds with a full day of sound recordings. The methods agreed only partly. Keep your own observation separate from automatic detections. Include the situation, duration, what you tried and the response.',['logs','soothe']],
      ['Read the denominator','“Settled after holding in 3 of 4 logged episodes” describes what followed the response. It cannot prove that holding caused the change or predict the next episode. The diary excludes unknown responses from that comparison and shows the number of entries with known duration.',[]],
      ['Temperament takes broader observation','Researchers distinguish dimensions such as soothability and how long a baby attends to an object. They use tools designed for specific ages and situations. Ishara does not administer a questionnaire or score temperament, attention or developmental risk.',['traits']]
    ]],
  ['How it works','What does Ishara actually measure?',
    'These rules are exploratory. We have no clinical validation or child-specific accuracy estimate for this combination of models and rules.',
    [
      ['Sound windows','About twice each second YAMNet reviews roughly one second of sound. The app groups possible sobs, baby cries, whimpers and wails. Pitch in Hz describes periodic sound. The digital level in dBFS depends on the microphone and the recording. Neither value measures pain.',['audio','pain']],
      ['A rolling 12-second view','Two adjacent vocal detections support a bout. Five consecutive cry detections can form a run. Two short whimper-only bouts under about three seconds each, separated by two or more quiet decisions, may prompt a fussing check. Displayed seconds estimate the combined length of overlapping positive windows. The rules can miss soft sounds and confuse speech with crying.',['fuss']],
      ['A small check of this version','We used 16 five-second ESC-50 clips, four each of baby crying, laughter, dog sounds and sneezing. At least one window matched crying in three of the four crying clips and none of the other twelve. Only one of the four laughter clips produced a laughter label. One crying clip triggered laughter and speech without any cry detection. The sample is too small to estimate accuracy. It does not test fussing or hunger.',['clips']],
      ['Face and body','The app estimates body landmarks with MediaPipe or MoveNet and nearby objects with EfficientDet. When available, a face mesh estimates lip separation and corner position. Basic mode estimates head direction only. Turns require several consistent samples. Coverage is the share of samples yielding a usable direction, not a measure of engagement. Poor lighting, an obscured face or more than one person may interrupt tracking.',['mesh','pose']],
      ['What is saved','Processing runs in the browser. Eight seconds of sound are buffered for optional transcription. Session data is cleared on exit. Only entries you deliberately save stay in this browser. The diary filters to today and the previous six calendar days and prunes old entries on access. No video, audio, face templates or free text go into the diary.',[]],
      ['When to stop using the app','If a child struggles to breathe, has blue lips, is unresponsive or has a seizure, call emergency services now. A weak, unusually high-pitched or continuous cry in a young child also needs immediate medical help. Never wait for an app reading to act.',['urgent','pain']]
    ]]
];
export function buildEvidence(){
  const root=document.getElementById('scienceArea'),dialog=document.getElementById('science');
  const nav=document.createElement('div'),page=document.createElement('article');
  nav.className='sciNav';nav.setAttribute('aria-label','Evidence topics');root.append(nav,page);
  function open(k){
    const [,title,summary,rows]=chapters[k];
    Array.from(nav.children).forEach((el,i)=>el.setAttribute('aria-pressed',String(i===k)));
    const block=document.createDocumentFragment();
    const h=document.createElement('h3');h.textContent=title;
    const sub=document.createElement('p');sub.textContent=summary;block.append(h,sub);
    for(const [headline,copy,refs] of rows){
      const section=document.createElement('section'),title=document.createElement('h4'),body=document.createElement('p');
      title.textContent=headline;body.textContent=copy;section.append(title,body);
      for(const ref of refs){
        const [text,url]=sources[ref],a=document.createElement('a');
        a.href=url;a.rel='noopener noreferrer';a.target='_blank';a.textContent=text;section.append(a);
      }
      block.append(section);
    }
    const note=document.createElement('p');note.className='sourceNote';note.textContent='Selected studies and clinical guidance reviewed 18 December 2026. Study results refer to the populations and methods described above.';block.append(note);
    page.replaceChildren(block);dialog.scrollTop=0;
  }
  chapters.forEach(([text],i)=>{const b=document.createElement('button');b.textContent=text;b.onclick=()=>open(i);nav.append(b)});
  open(0);
  return open;
}
