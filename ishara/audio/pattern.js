// Display heuristics, not a trained cause-of-cry classifier. Store only labels
// and times. One YAMNet decision covers the preceding 15,600/16,000 seconds.
const FRAME = 15600/16000, HISTORY = 12, MAX_STEPS = 48;
const VALID = new Set(['babyCry','sob','whimper','wail']);
const number = new Intl.NumberFormat('en-US',{ maximumFractionDigits: 1 });
const digits = n => number.format(n);
const cry = x => x === 'babyCry' || x === 'sob';

function adjacent(a,b) {
  const dt = b.t-a.t;
  return dt >= .25 && dt <= .85;
}

// Count a bout only when at least two consecutive decisions agree on the
// vocal family. Two intervening non-candidate decisions split a bout. Neither
// a single missed decision nor repeated positive windows count as new bouts.
function segments(rows) {
  const chunks = [];
  let previous = -1;
  for (let i=0;i<rows.length;i++) {
    if (!rows[i].type) continue;
    if (previous < 0 || i-previous >= 3) {
      chunks.push({start:i, end:i, confirmed:false, whimpersOnly:true});
    }
    const group = chunks.at(-1);
    group.end = i;
    if (i > group.start && previous === i-1 && adjacent(rows[previous],rows[i])) {
      group.confirmed = true;
    }
    if (rows[i].type !== 'whimper') group.whimpersOnly = false;
    previous = i;
  }
  return chunks;
}

function consecutive(rows,end,accept) {
  let n=0;
  for (let i=end;i>=0 && accept(rows[i].type);i--) {
    if (i<end && !adjacent(rows[i],rows[i+1])) break;
    n++;
  }
  return n;
}

function shortWhimpers(group,rows) {
  return group.confirmed && group.whimpersOnly &&
    rows[group.end].t-rows[group.start].t + FRAME < 3;
}

export class CryPattern {
  constructor() {this.reset()}
  reset() {this.rows=[]}
  update(r,t) {
    if (!r || !Number.isFinite(t) || t<0) {this.reset();return null}
    const prior = this.rows.at(-1);
    if (prior && (t<=prior.t || t-prior.t>1.25)) this.reset();
    const type = VALID.has(r.subtype) ? r.subtype : r.kind === 'cry' ? 'sob' : null;
    this.rows.push({t,type,quiet:!type && r.kind==='quiet'});
    const rows = this.rows = this.rows.filter(row=>t-row.t<HISTORY).slice(-MAX_STEPS);
    const chunks = segments(rows), last=chunks.at(-1);
    if (!last || t-rows[last.end].t>=2) return null;
    const bouts = chunks.filter(c=>c.confirmed).length;
    // Union the overlapping windows. This estimates detector coverage only.
    // These are not seconds of proven crying, acoustic loudness or pain.
    let right=t-HISTORY, covered=0;
    for (const row of rows) if (row.type) {
      covered += row.t - Math.max(row.t-FRAME,right);
      right=row.t;
    }
    const seconds=Math.round(covered*10)/10;
    const active=!!type;
    const priorBout = chunks.at(-2);
    const gap = priorBout ? rows.slice(priorBout.end+1,last.start) : [];
    const quietGap = gap.length>=2 && gap.every(x=>x.quiet) && gap.at(-1).t-gap[0].t>=.25;
    const run = consecutive(rows,last.end,cry);
    const priorType=rows[last.end].type;
    let kind='single';
    let label=cry(priorType) ? 'Possible crying' :
      priorType==='wail' ? 'Possible wailing' : 'Possible whimpering';
    if (consecutive(rows,last.end,x=>x==='wail')>=2) {
      kind='wail';label='Possible repeated wailing';
    } else if (run>=5 && rows[last.end].t-rows[last.end-run+1].t>=1.8) {
      kind='run';label='Possible sustained crying';
    } else if (quietGap && shortWhimpers(last,rows) && shortWhimpers(priorBout,rows)) {
      kind='fuss';label='Possible intermittent whimpering';
    } else if (last.confirmed && bouts>=2) {
      kind='repeated';label='Separate bursts of sound';
    }
    const count=bouts===0?'Brief sound':bouts===1?'1 burst':bouts===2?'2 bursts':digits(bouts)+' bursts';
    const detail=count+' · About '+digits(seconds)+' s detected';
    return {kind,label,detail,bouts,seconds,active};
  }
}
