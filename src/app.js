{
/*@STANDALONE@*/
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const T=(q,a,b,x)=>x?{q,a,b,s:[].concat(x)}:{q,a,b};
const BANK=/*@BANK@*/{};
/*@CASES@*/
const CATS=Object.keys(BANK).sort((a,b)=>a.localeCompare(b));
const SUBS={'Anime':['Naruto','One Piece','Attack on Titan','Hunter x Hunter','Jujutsu Kaisen','Vinland Saga'],'Popular Video Games':['GTA','Halo','Valorant','Overwatch','Apex Legends','Roblox','Marvel Rivals'],'Superheroes':['Batman','Superman','Iron Man','Spider-Man','The Boys']};
const SUBNOTE={'GTA':'GTA 5 and GTA 6 only'};
const subSel=c=>((S.cfg.subs||{})[c]||[]).filter(x=>(SUBS[c]||[]).includes(x));
const topicsOf=c=>{const sel=subSel(c);return sel.length?BANK[c].filter(t=>t.s&&t.s.some(x=>sel.includes(x))):BANK[c]};
const subCount=(c,x)=>BANK[c].filter(t=>t.s&&t.s.includes(x)).length;
const ALL=CATS.flatMap(c=>BANK[c].map(t=>({...t,cat:c})));
const MODES={single:['Single topic','Best of three debates. If a team leads after two, they win. A tie means a third. Pick each topic from the bank, shuffle, or write your own.'],pick:['Pick for your opponent','Each team picks a topic and side for the other. If a team leads after two debates, they win. A tie means a third, and a 50/50 spin decides which topic you debate.']};
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const other=t=>t==='red'?'blue':'red';
const DEFCFG={red:'Red team',blue:'Blue team',mode:'single',research:60,opening:60,open:5,ints:2,tb:'replay',judge:'human',cap:5,cats:null,subs:{}};
const DEFCC={judge:'human',jury:false,jurors:6,review:120,opening:60,build:4,objs:2,match:'bo',bo:3};
/* who decides in court: 'judge' (judge only), 'jury' (jury only) or 'both'. cc.jury stays true whenever there's a jury */
const normCC=c=>{if(!['judge','jury','both'].includes(c.dec))c.dec=c.jury?'both':'judge';c.jury=c.dec!=='judge';return c};
const hasJudge=()=>S.cc.dec!=='jury';
/* "Robberies · Armed robbery", but just "Money Laundering" when the charge says the same thing */
const ctTag=cs=>{const a=CTYPES[cs.type][0];return cs.charge.toLowerCase()===a.toLowerCase()?a:a+' · '+cs.charge};
const ctName=k=>k==='mixed'?'Mixed cases':CTYPES[k][0];
const cTrials=()=>S.cc.match==='quick'?1:(+S.cc.bo||3);
const cNeed=()=>Math.ceil(cTrials()/2);
let saved={};try{saved=JSON.parse(localStorage.getItem('dt-cfg4')||'{}')}catch(e){}
const fixMode=c=>{if(!MODES[c.mode])c.mode='single';return c};
const fresh=()=>({screen:'home',cfg:fixMode({...DEFCFG,...(saved.cfg||{}),...(STANDALONE?{judge:'human'}:{})}),cc:normCC({...DEFCC,...(saved.cc||{}),...(STANDALONE?{judge:'human'}:{})}),score:{red:0,blue:0},turn:'red',round:0,debate:null,log:[],used:[],pick:{cat:'All',sel:null,list:[]},verdict:null,p3:null,q:'',trial:null,ctype:null,usedCases:[],pros:'red',cdeck:[],clog:[],cwin:null});
let S;
let D=null,SAMPLE=null,listening=false,partial='',actx=null;
const glowQ=new Set();
const name=t=>S.cfg[t]||(t==='red'?'Red team':'Blue team');
const TOTAL=3;
const capNow=()=>+S.cfg.cap||5;
const fitCap=(r,b,cap)=>{r=Math.max(0,Math.min(cap,r));b=Math.max(0,Math.min(cap-r,b));return[r,b]};
/* Pick for your opponent: Red picks topic 1, Blue picks topic 2. Tiebreaker (cfg.tb): 'replay' = a 50/50 spin picks topic 1 or topic 2 to debate again;
   'new' = both teams pick a new topic (Red first), then a 50/50 spin chooses which pick is played */
const tbNew=()=>S.cfg.tb==='new';
const picker=()=>S.round===0?'red':S.round===1?'blue':(S.p3&&S.p3.red?'blue':'red');
const p3Ready=()=>S.cfg.mode==='pick'&&S.round>=2&&!!(S.p3&&S.p3.red&&S.p3.blue);
/* the 50/50 wheel, used for every coin-flip style pick in every mode (Zuhair, Dec 17): a circle split into the
   teams' colors, and a thick line that circles inside it for about two seconds before landing on a random spot.
   With 3 teams it's split in thirds. spinMake picks the spot (and so the winner) up front. */
const SPIN_MS=2200;
function spinMake(ids){const ang=Math.random()*360,n=ids.length;return{id:Date.now().toString(36),ids,ang,w:ids[Math.min(n-1,Math.floor(ang/(360/n)))],at:Date.now()}}
const spinning=sp=>!!sp&&Date.now()-sp.at<SPIN_MS;
const spinPub=sp=>sp?{id:sp.id,ids:sp.ids,ang:Math.round(sp.ang*10)/10,w:sp.w,el:Date.now()-sp.at}:null;
/* on a phone: when this spin started here (first time it arrived), so the line keeps turning smoothly between updates */
const spinSeen={};
function spinLocal(sp,wantEl){if(!sp)return wantEl?0:false;if(!spinSeen[sp.id])spinSeen[sp.id]=Date.now()-Math.min(+sp.el||0,SPIN_MS);const el=Date.now()-spinSeen[sp.id];
 if(el<SPIN_MS&&!spinSeen[sp.id+'t']){spinSeen[sp.id+'t']=1;setTimeout(()=>{try{render()}catch(e){}},SPIN_MS-el+60)}return wantEl?el:el<SPIN_MS}
// a 2-way wheel is turned half a circle so the first team sits on the left, like the cards beside it
function wheelHTML(cols,labels,sp,el){const n=cols.length,seg=360/n,O=n===2?180:0,done=!!sp&&el>=SPIN_MS,go=!!sp&&!done,to=sp?1080+sp.ang+O:0,wi=sp?sp.ids.indexOf(sp.w):-1;
 const grad=`from ${O}deg,`+cols.map((c,i)=>`${c} ${i*seg}deg ${(i+1)*seg}deg`).join(',');
 const lab=labels.map((l,i)=>{const m=((i+.5)*seg+O)*Math.PI/180;return`<span class="wl${done&&i===wi?' win':''}" style="left:${50+33*Math.sin(m)}%;top:${50-33*Math.cos(m)}%">${esc(String(l).slice(0,12))}</span>`}).join('');
 return`<div class="wheel${done?' done':''}" aria-hidden="true" style="background:conic-gradient(${grad})">${lab}<div class="wring${go?' go':''}${sp?'':' idle'}" style="--to:${to}deg${go?`;animation-delay:-${Math.round(el)}ms`:''}"></div><div class="whub"></div></div>`}
const FLIP_MS=SPIN_MS;
const flipSpin=()=>!!(S.p3&&S.p3.flip&&Date.now()-S.p3.at<FLIP_MS);
const LOOKS=[['clean','Clean','Soft cards, rounded, light',['#fff1f1','#fff','#eef3ff']],['broadcast','Broadcast','Bold TV scoreboard',['#e5484d','#1a1f33','#3e63dd']],['playful','Playful','Bubbly and colorful',['#ffc7d3','#6c5ce7','#bfe0ff']],['minimal','Minimal','White, thin lines, quiet',['#fff','#e5484d','#3e63dd']]];
let look='clean';try{look=localStorage.getItem('dt-look')||'clean'}catch(e){}
function setLook(k){look=k;document.documentElement.dataset.look=k;const sel=$('#lookSel');if(sel)sel.value=k;try{localStorage.setItem('dt-look',k)}catch(e){}}
const saveCfg=()=>{try{localStorage.setItem('dt-cfg4',JSON.stringify({cfg:S.cfg,cc:S.cc}))}catch(e){}};
/* ---------- keep the game through a refresh (per tab, so a second tab starts fresh) ---------- */
const GAME_KEY='dt-game',PARTY_KEY='dt-party',KEEP_MS=6*3600e3;
const SETUPS=['home','modes','cats','subs','setup','ctype','csetup','tmodes','tsetup'];
const revive=s=>{if(s&&s.cfg&&!MODES[s.cfg.mode])return null;if(s&&s.cc)normCC(s.cc);if(s&&s.trial&&s.trial.cs)s.trial.cs=CASES.find(c=>c.title===s.trial.cs.title)||s.trial.cs;return s};
function saveGame(){if(!S||(party&&!party.host))return;try{if(SETUPS.includes(S.screen))sessionStorage.removeItem(GAME_KEY);else{const x=timer();if(x&&x.run)x.left=Math.max(0,(x.endAt-Date.now())/1000);sessionStorage.setItem(GAME_KEY,JSON.stringify({at:Date.now(),s:S}))}}catch(e){}}
function loadGame(){try{const o=JSON.parse(sessionStorage.getItem(GAME_KEY)||'null');if(o&&o.s&&o.s.screen&&o.s.cc&&Date.now()-o.at<KEEP_MS)return revive(o.s)}catch(e){}return null}
let savedParty=null;try{const o=JSON.parse(sessionStorage.getItem(PARTY_KEY)||'null');if(o&&o.code&&Date.now()-o.at<KEEP_MS)savedParty=o}catch(e){}
function saveParty(){try{if(!party)sessionStorage.removeItem(PARTY_KEY);else sessionStorage.setItem(PARTY_KEY,JSON.stringify({at:Date.now(),code:party.code,host:party.host,nick:party.nick||'',role:party.role||null,lead:!!party.lead,next:party.next||null,nextLead:!!party.nextLead}))}catch(e){}}
/* ---------- keep the screen awake during a game ---------- */
let wl=null,wlBusy=false;
async function wakeSync(){if(wlBusy||!navigator.wakeLock)return;const want=document.visibilityState==='visible'&&(!!party||(S&&!SETUPS.includes(S.screen)));
 wlBusy=true;try{if(want&&!wl){wl=await navigator.wakeLock.request('screen');wl.addEventListener('release',()=>{wl=null})}else if(!want&&wl){const w=wl;wl=null;await w.release()}}catch(e){}wlBusy=false}
document.addEventListener('visibilitychange',()=>{wakeSync();if(document.visibilityState==='hidden')saveGame()});
window.addEventListener('pagehide',saveGame);
/* warn before closing the tab in the middle of a game (host only; phones rejoin on their own) */
window.addEventListener('beforeunload',e=>{saveGame();if(S&&LIVE.includes(S.screen)&&!(party&&!party.host)){e.preventDefault();e.returnValue=''}});
/* ---------- sound cues ---------- */
function tone(f,t0,dur,vol){const o=actx.createOscillator(),g=actx.createGain();o.type='sine';o.frequency.value=f;o.connect(g);g.connect(actx.destination);const t=actx.currentTime+t0;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.start(t);o.stop(t+dur)}
function cue(k){try{if(!actx)return;if(actx.state==='suspended')actx.resume();
 if(k==='turn'){tone(523,0,.22,.16);tone(784,.14,.32,.16)}           // new speaker: soft rising chime
 else if(k==='int'){[0,.09,.18].forEach(t=>tone(1175,t,.08,.2))}    // interruption / objection: quick triple
 else if(k==='tick')tone(1000,0,.06,.1)                             // last 3 seconds
 else if(k==='warn')tone(880,0,.3,.2)                               // 10 seconds left
 else beep(3)}catch(e){}}
const selCats=()=>{const c=(S.cfg.cats||[]).filter(x=>BANK[x]);return c.length?c:CATS};

/* ---------- debate phases ---------- */
function phases(d){const c=S.cfg,f=d.first;return[
 {k:'prep',name:'Get ready',secs:0,who:null,step:0},
 {k:'research',name:'Research',secs:c.research,who:null,step:0},
 {k:'o1',name:'Opening speech',secs:c.opening,who:f,step:1},
 {k:'o2',name:'Opening speech',secs:c.opening,who:other(f),step:1},
 {k:'open',name:'Open round',secs:c.open*60,who:'floor',step:2}]}
const curPh=()=>S.trial&&S.screen==='trial'?cphases(S.trial)[S.trial.ph]:phases(S.debate)[S.debate.ph];
const speaker=()=>{if(S.screen==='trial'){const p=curPh();return p.who?tside(p.who):null}const p=curPh();return p.who==='floor'?S.debate.floor:p.who};
const stance=(d,t)=>d.topic[d.side[t]];
const tcol=t=>t==='red'?'var(--redt)':'var(--bluet)';
const ccol=(t,P)=>t===P?'var(--prost)':'var(--deft)';
const timer=()=>S.screen==='trial'?S.trial:S.debate;

/* ---------- courtroom phases ---------- */
function cphases(tr){const c=S.cc;return[
 {k:'prep',name:'Read the case file',secs:0,who:null},
 {k:'review',name:'Prepare your case',secs:+c.review,who:null},
 {k:'op',name:'Opening statement',secs:+c.opening,who:'pros'},
 {k:'od',name:'Opening statement',secs:+c.opening,who:'def'},
 {k:'bp',name:'Make your case',secs:c.build*60,who:'pros'},
 {k:'bd',name:'Make your case',secs:c.build*60,who:'def'}]}
const tside=r=>r==='pros'?S.trial.pros:other(S.trial.pros);
const rname=t=>S.trial&&t===S.trial.pros?'Prosecution':'Defense';

function newDebate(topic,opts={}){
 const side=opts.side||(Math.random()<.5?{red:'a',blue:'b'}:{red:'b',blue:'a'});
 const first=opts.first||(S.round%2?'blue':'red');
 S.used.push(topic.q);if(opts.picked&&S.round<2)(S.picks=S.picks||[]).push({topic,side,picked:opts.picked,first});
 S.debate={topic,side,value:opts.value||0,tile:opts.tile||null,speakers:{red:'',blue:''},ph:0,left:0,run:false,endAt:0,ints:{red:+S.cfg.ints,blue:+S.cfg.ints},floor:first,tx:[],notes:'',bonus:{red:0,blue:0},first,picked:opts.picked||null};
 S.verdict=null;S.undo=null;go('debate');
}
function pickList(){const cats=S.pick.cat==='All'?selCats():[S.pick.cat];const pool=cats.flatMap(c=>topicsOf(c).map(x=>({...x,cat:c}))).filter(t=>!S.used.includes(t.q)&&!(S.p3&&S.p3.red&&S.p3.red.topic.q===t.q));return shuffle(pool).slice(0,6)}
function toPick(){S.pick={cat:'All',sel:null,list:[]};S.pick.list=pickList();S.screen='pick';
 if(S.cfg.mode==='pick'&&S.round>=2&&!tbNew()&&!S.p3){const P=S.picks||[],r=P.find(x=>x.picked==='red'),b=P.find(x=>x.picked==='blue');if(r&&b)S.p3={red:r,blue:b,re:1}}}
/* shuffle a fresh deck each game: cases not seen in recent games come first, no repeats within a game */
function newDeck(){const pool=CASES.filter(c=>S.ctype==='mixed'||c.type===S.ctype);const fresh=pool.filter(c=>!S.usedCases.includes(c.title)),seen=pool.filter(c=>S.usedCases.includes(c.title));
 if(fresh.length<cTrials())S.usedCases=S.usedCases.filter(t=>!pool.some(c=>c.title===t));
 S.cdeck=[...shuffle(fresh),...shuffle(seen)].map(c=>c.title)}
/* courtroom with a jury: if the game starts with exactly one juror and nobody in the judge's seat, that juror becomes the judge
   and this game runs as Judge only (settings go back to what they were next time the host opens court setup) */
function loneJuror(){S.fj=null;if(!S.cc.jury)return;const P=party&&party.host;
 const jurors=P?[...(party.role==='jury'?['host']:[]),...others().filter(p=>p.presence.role==='jury').map(p=>p.peer)]:(S.hrole==='jury'?['host']:[]);
 const judge=hasJudge()&&(P?!!judgeId():S.hrole==='judge');if(jurors.length!==1||judge)return;const id=jurors[0];
 S.decWas=S.decWas||S.cc.dec;S.cc.dec='judge';normCC(S.cc);
 if(id!=='host')S.fj=id;else if(P){party.role='judge';party.lead=false;PR&&PR.presence({role:'judge',lead:false}).catch(()=>{});updPartyBtn()}else{S.hrole='judge';S.hlead=false}
 setTimeout(()=>toast(`Only one juror and no judge, so ${id==='host'?'you are':nickOf(id)+' is'} the judge for this game`),300)}
function startCourt(){S.undo=null;S.score={red:0,blue:0};S.clog=[];S.cwin=null;S.lrot=null;S.lhist=null;loneJuror();newDeck();newTrial()}
function newTrial(){if(!S.cdeck||!S.cdeck.length)newDeck();const t0=S.cdeck.shift();const cs=CASES.find(c=>c.title===t0);S.usedCases=S.usedCases.filter(t=>t!==cs.title);S.usedCases.push(cs.title);
 S.trial={id:Date.now().toString(36),n:S.clog.length+1,cs,pros:S.pros,ph:0,left:0,run:false,endAt:0,objs:{red:+S.cc.objs,blue:+S.cc.objs},lawyers:{red:'',blue:''},tx:[],notes:'',obj:null,votes:{g:0,n:0},ruling:null,ai:null,revealed:false};
 S.undo=null;go('trial')}

/* ---------- render ---------- */
let lastScreen='';
function render(){
 if(party&&!party.host){$('#pills').hidden=true;$('#newg').hidden=true;const fe=document.activeElement,fid=fe&&fe.id&&$('#app').contains(fe)?fe.id:'',fv=fid?fe.value:'',fs=fid?[fe.selectionStart,fe.selectionEnd]:null;
  $('#app').innerHTML=`<div>${vFollow()}</div>`;if(fid){const n=document.getElementById(fid);if(n){if(n.dataset.keep!==undefined)n.value=fv;n.focus();try{n.setSelectionRange(fs[0],fs[1])}catch(e){}}}lastScreen='follow';saveParty();wakeSync();return}
 const a=$('#app'),home=S.screen==='home';
 const game=!['home','modes','cats','subs','setup','ctype','csetup','lobby','tmodes','tsetup','tlobby'].includes(S.screen)&&kindOf(S.screen)!=='trivia';
 $('#pills').hidden=!game;$('#newg').hidden=home;
 {const ct=kindOf(S.screen)==='court',pr=S.pros;$('#nr0').textContent=ct?(pr==='red'?'Prosecution':'Defense'):name('red');$('#nb0').textContent=ct?(pr==='blue'?'Prosecution':'Defense'):name('blue');
  const pr0=$('#pills [data-g=score-red]'),pb0=$('#pills [data-g=score-blue]');if(pr0&&pb0){pr0.classList.toggle('cp',ct&&pr==='red');pr0.classList.toggle('cd',ct&&pr!=='red');pb0.classList.toggle('cp',ct&&pr==='blue');pb0.classList.toggle('cd',ct&&pr!=='blue');pr0.style.order=ct&&pr!=='red'?2:'';pb0.style.order=ct&&pr==='blue'?0:''}}
 $('#sr').textContent=fmt(S.score.red);$('#sb').textContent=fmt(S.score.blue);
 const html=({home:vHome,modes:vModes,cats:vCats,subs:vSubs,setup:vSetup,pick:vPick,debate:vDebate,verdict:vVerdict,final:vFinal,ctype:vCtype,csetup:vCsetup,trial:vTrial,cverdict:vCverdict,creveal:vCreveal,cfinal:vCfinal,lobby:vLobby,...TVIEWS})[S.screen]();
 const fresh=S.screen!==lastScreen;
 const ub=undoBar();a.innerHTML=fresh?`<div class="screen">${ub}${html}</div>`:`<div>${ub}${html}</div>`;
 if(S.screen==='debate'||S.screen==='trial')paint();
 if(fresh){lastScreen=S.screen;try{window.scrollTo(0,0)}catch(e){}}
  glow();
 if(party&&party.host)pub();updPartyBtn();saveParty();saveGame();wakeSync();
}
function go(s){if(s==='csetup'&&S.decWas){S.cc.dec=S.decWas;normCC(S.cc);S.decWas=null}S.screen=s;render()}
function glow(){if(!glowQ.size)return;const ks=[...glowQ];glowQ.clear();
 requestAnimationFrame(()=>requestAnimationFrame(()=>ks.forEach(k=>document.querySelectorAll(`[data-g="${k}"]`).forEach(el=>{el.classList.add('gain');clearTimeout(el._g);el._g=setTimeout(()=>el.classList.remove('gain'),1000)}))))}
const fmt=n=>Number.isInteger(n)?n:n.toFixed(1);
const roundProg=()=>`<div class="prog">${S.round>=2?'Tiebreaker topic':`Topic ${S.round+1}, best of ${TOTAL}`} ${Array.from({length:TOTAL},(_,i)=>`<i class="${i<=S.round?'on':''}"></i>`).join('')}</div>`;
const back=(to,label='Back')=>`<button class="back" data-act="goto" data-v="${to}" type="button">← ${label}</button>`;
const GAVEL=`<svg viewBox="0 0 220 170" aria-hidden="true"><ellipse cx="110" cy="152" rx="92" ry="12" fill="#e4d6bb"/><rect x="40" y="128" width="140" height="22" rx="6" fill="#8a6239"/><rect x="40" y="128" width="140" height="7" rx="3" fill="#a87b4c"/><g transform="rotate(-32 110 80)"><rect x="104" y="40" width="14" height="110" rx="7" fill="#6e4a28"/><rect x="62" y="18" width="98" height="44" rx="10" fill="#7a5130"/><rect x="62" y="18" width="98" height="12" rx="6" fill="#9b6c42"/><rect x="56" y="22" width="10" height="36" rx="4" fill="#c9a067"/><rect x="156" y="22" width="10" height="36" rx="4" fill="#c9a067"/></g></svg>`;
const PODIUMS=`<svg viewBox="0 0 240 150" aria-hidden="true"><rect x="20" y="60" width="80" height="80" rx="10" fill="#e5484d"/><rect x="20" y="60" width="80" height="14" rx="7" fill="#ff8a8d"/><rect x="140" y="60" width="80" height="80" rx="10" fill="#3e63dd"/><rect x="140" y="60" width="80" height="14" rx="7" fill="#7f9bff"/><circle cx="60" cy="34" r="16" fill="#1a1f33"/><circle cx="180" cy="34" r="16" fill="#1a1f33"/><rect x="104" y="96" width="32" height="6" rx="3" fill="#1a1f33" opacity=".35"/></svg>`;

function vHome(){return`<div class="landing" id="land">
 <button class="panel l" data-act="land" data-v="l" type="button"><div><h1>Debate</h1><p style="margin-top:12px">Red vs blue debates on sports, politics, anime, food and more.</p></div>${PODIUMS}<ul><li>Single topic</li><li>Pick for your opponent</li></ul><span class="cta">Play →</span></button>
 <button class="panel r" data-act="land" data-v="r" type="button"><div><h1>Courtroom</h1><p style="margin-top:12px">Prosecution vs defense. Argue a crime case with real evidence, then find out what really happened.</p></div>${GAVEL}<ul><li>Homicides</li><li>Robberies</li><li>Money Laundering</li></ul><span class="cta">Enter court →</span></button>
 ${trivHomePanel()}
</div>`}

function vModes(){return`<div class="wrap">${back('home','Home')}<div class="lead"><h2>Choose a game mode</h2></div>
 <div class="bigmodes">${Object.entries(MODES).map(([k,[t,p]])=>`<button data-act="pickmode" data-v="${k}" type="button"><b>${t}</b><p>${p}</p></button>`).join('')}</div></div>`}

function vCats(){const sel=selCats(),q=S.q.trim().toLowerCase(),list=catMatch(q),chosen=S.cfg.cats||CATS,n=chosen.filter(c=>BANK[c]).length,bad=n===0;
 return`<div class="wrap">${back('modes')}<div class="lead"><h2>Choose your categories</h2><p>Topics will be drawn from the categories you pick.</p></div>
 <div class="search"><input type="search" id="catq" placeholder="Search categories" value="${esc(S.q)}" aria-label="Search categories" autocomplete="off"></div>
 <div class="clist" id="clist">${catRows(list,chosen)}</div>
 <div class="catbar"><button type="button" data-act="catall">Select all</button><button type="button" data-act="catnone">Clear</button><span class="muted small" id="catn">${n} selected</span><button class="pri go" data-act="catgo" type="button" id="catgo" ${bad?'disabled':''}>Continue</button></div></div>`}
const catMatch=q=>CATS.filter(c=>c.toLowerCase().includes(q)||(SUBS[c]||[]).some(x=>x.toLowerCase().includes(q)));
const subLabel=c=>{const sel=subSel(c);return sel.length?(sel.length<=2?sel.join(', '):sel.length+' picked'):'All'};
const catRows=(list,chosen)=>list.length?list.map(c=>SUBS[c]?`<button class="crow hassub" type="button" data-act="opensub" data-v="${esc(c)}" aria-pressed="${chosen.includes(c)}"><i class="box"></i><span class="cname">${esc(c)}<small>${chosen.includes(c)?esc(subLabel(c)):'Tap to pick'} · ${SUBS[c].length} ${c==='Superheroes'?'heroes':c==='Anime'?'shows':'games'}</small></span><span>${topicsOf(c).length} topics</span><b class="chev" aria-hidden="true">›</b></button>`:`<button class="crow" type="button" data-act="cat" data-v="${esc(c)}" aria-pressed="${chosen.includes(c)}"><i class="box"></i>${esc(c)}<span>${BANK[c].length} topics</span></button>`).join(''):'<p class="muted">No category matches that search.</p>';

function vSubs(){if(!SUBS[S.subcat])S.subcat='Anime';const c=S.subcat,d=S.subdraft||[],all=d.includes('*'),sel=all?[]:d,none=!d.length,cnt=all?BANK[c].length:BANK[c].filter(t=>t.s&&t.s.some(x=>sel.includes(x))).length,kind=c==='Superheroes'?'heroes':c==='Anime'?'shows':'games';
 return`<div class="wrap">${back('cats','Categories')}<div class="lead"><h2>${esc(c)}</h2><p>Play every ${esc(c)} topic, or pick the ${kind} you want.</p></div>
 <div class="subgrid">
  <button type="button" class="sub all" data-act="suball" aria-pressed="${all}"><i class="box"></i><b>All</b><small>Every ${esc(c)} topic, including ones outside these ${kind}</small><span>${BANK[c].length} topics</span></button>
  ${SUBS[c].map(x=>`<button type="button" class="sub" data-act="subpick" data-v="${esc(x)}" aria-pressed="${sel.includes(x)}"><i class="box"></i><b>${esc(x)}</b>${SUBNOTE[x]?`<small>${esc(SUBNOTE[x])}</small>`:''}<span>${subCount(c,x)} topics</span></button>`).join('')}
 </div>
 <div class="catbar subbar"><button type="button" data-act="subremove">Don't use ${esc(c)}</button><span class="muted small" id="subn">${none?'Pick All or at least one':(all?'All '+kind:sel.length+' picked')+' · '+cnt+' topics'}</span><button class="pri go" data-act="subdone" type="button" ${none?'disabled':''}>Done</button></div></div>`}

function vSetup(){const c=S.cfg;return`<div class="wrap">${back('cats')}
 <section class="teams">
  <div class="tcard red"><label for="nr">Red team</label><input id="nr" data-cfg="red" value="${esc(c.red)}" maxlength="24"><div class="roster" data-roster="red">${rosterHtml('red')}</div></div>
  <div class="vs">VS</div>
  <div class="tcard blue"><label for="nb">Blue team</label><input id="nb" data-cfg="blue" value="${esc(c.blue)}" maxlength="24"><div class="roster" data-roster="blue">${rosterHtml('blue')}</div></div>
 </section>
 <section class="sec"><h2>${MODES[c.mode][0]} rules</h2><div class="opts">
  <label>Research (seconds)<input type="number" id="o-research" data-cfg="research" min="10" max="600" step="5" value="${c.research}"></label>
  <label>Opening speech (seconds)<input type="number" id="o-opening" data-cfg="opening" min="10" max="600" step="5" value="${c.opening}"></label>
  <label>Open round (minutes)<input type="number" id="o-open" data-cfg="open" min="1" max="30" value="${c.open}"></label>
  <label>Interruptions per team<input type="number" id="o-ints" data-cfg="ints" min="0" max="10" value="${c.ints}"></label>
  <label>Judge points per topic (split between both teams)<input type="number" id="o-cap" data-cfg="cap" min="1" max="100" value="${c.cap}"></label>
 </div></section>
 ${c.mode==='pick'?`<section class="sec" style="padding-top:0"><h2>Tiebreaker</h2><div class="seg"><button type="button" data-act="tb" data-v="replay" aria-pressed="${!tbNew()}">Flip between topics 1 and 2</button><button type="button" data-act="tb" data-v="new" aria-pressed="${tbNew()}">Both teams pick new topics</button></div>
  <p class="note">${tbNew()?'If it\'s tied after two, both teams pick a new topic and side for each other. Then a 50/50 spin decides which one you debate.':'If it\'s tied after two, a 50/50 spin decides whether you debate topic 1 or topic 2 again, with the same sides.'}</p></section>`:''}
 <section class="sec" style="padding-top:0"><h2>Judge</h2>
  ${STANDALONE?'<p class="note" style="margin:0">A person judges: they split the points between both teams after each debate.</p>':`<div class="seg"><button type="button" data-act="judge" data-v="human" aria-pressed="${c.judge==='human'}">Human judge</button><button type="button" data-act="judge" data-v="ai" aria-pressed="${c.judge==='ai'}">AI judge</button></div>
  <p class="note">${c.judge==='ai'?'The AI judge listens through this device\'s microphone, keeps a live transcript, then scores both teams with reasons. The mic works in Chrome, Edge or the Claude desktop app. You can adjust its scores before locking them in.':'A person splits the points between both teams after each debate.'}</p>`}
 </section>
 <section class="sec" style="padding-top:0"><h2>Look</h2><div class="lookpick">${LOOKS.map(([k,n,d,cc])=>`<button type="button" data-act="look" data-v="${k}" aria-pressed="${look===k}"><i>${cc.map(x=>`<b style="background:${x}"></b>`).join('')}</i><b>${n}</b><span class="muted small">${d}</span></button>`).join('')}</div></section>
 <section class="sec" style="padding-top:0;padding-bottom:48px"><button class="pri go" data-act="start" type="button">Start game</button></section>
</div>`}


function vPick(){if(p3Ready())return vFlip();const p=S.pick,m=S.cfg.mode,pk=m==='pick'?picker():null,tg=pk&&other(pk),sel=p.sel,cats=selCats();
 const head=m==='pick'?`<h2 style="font-size:clamp(24px,3.4vw,34px);color:${tcol(pk)}">${esc(name(pk))}, choose ${esc(name(tg))}'s topic</h2><p class="muted" style="margin:8px 0 0">Pick a topic, then choose which side ${esc(name(tg))} has to argue. ${esc(name(pk))} takes the other side.</p>${S.round===2&&tbNew()?`<p class="note" style="margin:10px 0 0"><b>Tiebreaker:</b> both teams pick a topic for each other, then a 50/50 spin decides which one you debate.${pk==='blue'?` ${esc(name('red'))}'s pick is locked in and stays hidden until the flip.`:` ${esc(name('blue'))} picks next.`}</p>`:''}`:`<h2 style="font-size:clamp(24px,3.4vw,34px)">Choose the topic</h2><p class="muted" style="margin:8px 0 0">Sides are assigned at random and can be swapped before the clock starts.</p>`;
 return`<div class="wrap" style="padding-block:28px 48px">${roundProg()}<div style="margin-top:14px">${head}${leadsLine()}</div>
 <div class="chips">${(cats.length>1?['All',...cats]:cats).map(c=>`<button type="button" data-act="pcat" data-v="${esc(c)}" aria-pressed="${p.cat===c||(cats.length===1)}">${esc(c)}</button>`).join('')}<button type="button" data-act="shuf">Shuffle</button></div>
 <div class="sugg">${p.list.length?p.list.map((t,i)=>`<button type="button" class="topic" data-act="psel" data-i="${i}" aria-pressed="${!!sel&&sel.q===t.q}"><small>${esc(t.cat)}</small><strong>${esc(t.q)}</strong></button>`).join(''):'<p class="muted">Every topic here has been used. Pick another category or write your own.</p>'}</div>
 <details class="card" style="margin-top:16px" ${p.custom?'open':''}><summary style="cursor:pointer;font-weight:700">Write your own topic</summary>
  <form id="cform" style="display:grid;gap:12px;margin-top:14px"><label>Question<input id="cq" required maxlength="140" placeholder="Who's the better rapper, Drake or Kendrick?"></label>
  <div class="sides"><label>Side A<input id="ca" required maxlength="80" placeholder="Drake"></label><label>Side B<input id="cb" required maxlength="80" placeholder="Kendrick"></label></div>
  <button class="pri" type="submit" style="justify-self:start">Use this topic</button></form></details>
 ${sel?`<div class="card" style="margin-top:18px;display:grid;gap:14px"><h3 style="font-size:22px">${esc(sel.q)}</h3>${m==='pick'?`<p class="muted" style="margin:0">${esc(name(tg))} argues:</p><div class="sides">${['a','b'].map(v=>`<button type="button" class="${tg==='red'?'r':'b'}" data-act="assign" data-v="${v}">${esc(sel[v])}</button>`).join('')}</div>`:`<button class="pri go" style="justify-self:start" data-act="startsingle" type="button">Start debate</button>`}</div>`:''}
 </div>`}
/* who leads each team this round, once leaders have started taking turns */
const leadsLine=()=>{if(!party||!party.host||!S.lrot||!Object.keys(S.lrot).length)return'';const f=hostF(),x=['red','blue'].map(t=>leadNick(t)?`${leadName(t,f)} <b>${esc(leadNick(t))}</b>`:'').filter(Boolean);return x.length?`<p class="muted small" style="margin:8px 0 0">This round: ${x.join(' · ')}. Leaders take turns, so nobody leads two rounds in a row.</p>`:''};
function vFlip(){const P=S.p3,w=P.flip,spin=flipSpin(),done=w&&!spin;
 const card=t=>{const x=P[t],tg=other(t);return`<div class="fcard ${t}${done?(w===t?' win':' lose'):''}"><small>${P.re?`Topic ${t==='red'?1:2}, picked by ${esc(name(t))}`:`${esc(name(t))}'s pick for ${esc(name(tg))}`}</small><h3>${esc(x.topic.q)}</h3><p class="muted small" style="margin:0">${esc(name(tg))} argues <b>${esc(x.topic[x.side[tg]])}</b> · ${esc(name(t))} argues <b>${esc(x.topic[x.side[t]])}</b></p>${done&&w===t?'<span class="fwin">The wheel picked this one</span>':''}</div>`};
 return`<div class="wrap" style="padding-block:28px 48px">${roundProg()}<div style="margin-top:14px"><h2 style="font-size:clamp(24px,3.4vw,34px)">Tiebreaker spin</h2>${leadsLine()}<p class="muted" style="margin:8px 0 0">${done?`It landed on ${esc(name(w))}. You'll debate ${P.re?`topic ${w==='red'?1:2} again`:`${esc(name(w))}'s pick`}.`:(P.re?'It\'s tied. Spin the wheel to see which of the first two topics you debate again.':'Both teams have picked. Spin the wheel to see which topic you debate.')}</p></div>
 <div class="flipgrid">${card('red')}${wheelHTML(['var(--red)','var(--blue)'],[name('red'),name('blue')],P.sp||null,P.sp?Date.now()-P.sp.at:0)}${card('blue')}</div>
 <div class="row" style="justify-content:center">${!w?'<button class="pri go" data-act="flip" type="button">Spin the wheel</button>':done?'<button class="pri go" data-act="flipgo" type="button">Start debate</button>':'<span class="muted">Spinning…</span>'}</div></div>`}

function micBlock(ai){return D?`<button class="mic ${listening?'on':''}" id="mic" data-act="mic" type="button"><span class="dot"></span><span id="micl">${micLabel()}</span></button>`:ai?`<p class="muted small" style="margin:0">The mic isn't available in this browser. Use Chrome, Edge or the Claude desktop app, or type notes below.</p>`:''}
function clockBlock(ps,ph,nextLabel){return`<div class="muted small" style="font-weight:700">${ps[ph].name}</div><div class="clock" id="clock">0:00</div><div class="bar"><i id="barf"></i></div>
 <div class="ctl"><button class="pri big wide" id="play" data-act="toggle" type="button">Start</button>${bossOnPhone()?'':'<button data-act="plus" type="button">+30s</button>'}<button data-act="restart" type="button">Restart</button></div><div class="ctl2"><button data-act="prev" type="button" title="Go back to ${esc(ps[ph-1].name)}">← Back</button><button data-act="next" type="button">${nextLabel}</button></div>`}

function half(t){const d=S.debate,p=curPh(),live=speaker()===t&&p.k!=='prep'&&p.k!=='research',isOpen=p.k==='open';
 return`<section class="half ${t} ${live?'live':''}">
 <div class="tn">${esc(name(t))}</div>
 <div><div class="lab">Argues</div><div class="st">${esc(stance(d,t))}</div></div>
 <div class="roster" data-roster="${t}">${rosterHtml(t)}</div><div><div class="lab">${t==='red'?'Red Chief':'Blue Captain'} · gives the opening</div><div class="spk" data-lead="${t}">${esc(leadNick(t)||'Nobody yet')}</div></div>
 ${live?`<span class="badge">${isOpen?(d.floor===t&&d.floorBy?esc(d.floorBy)+' has the floor':'Has the floor'):'Speaking'}</span>`:''}
 <div class="foot">
  <div class="row" style="justify-content:space-between"><span class="lab">Interruptions left</span><span class="dots">${Array.from({length:+S.cfg.ints},(_,i)=>`<i class="${i<d.ints[t]?'on':''}"></i>`).join('')}</span></div>
  ${isOpen&&hostPlays(t)?`<button class="int" data-act="int" data-t="${t}" type="button" ${d.ints[t]&&d.floor!==t?'':'disabled'} ${d.floor===t?'title="You already have the floor"':''}>Interrupt</button>`:''}${isOpen&&d.floor!==t?`<button data-act="floor" data-t="${t}" type="button">Give ${esc(name(t))} the floor</button>`:''}
 </div></section>`}

function vDebate(){const d=S.debate,ps=phases(d),p=ps[d.ph],ai=S.cfg.judge==='ai',sp=speaker();
 const sub=`${S.round>=2?'Tiebreaker':`Topic ${S.round+1}`} · ${esc(d.topic.cat||'Custom')}${d.picked?` · picked by ${esc(name(d.picked))}`:''}`;
 const whoTxt=p.k==='prep'?'Get ready':p.k==='research'?'Both teams research':esc(name(sp));
 const nx=d.ph===ps.length-1?'End debate and judge':'Next: '+ps[d.ph+1].name+(ps[d.ph+1].who&&ps[d.ph+1].who!=='floor'?', '+esc(name(ps[d.ph+1].who)):'');
 return`<div class="qbar"><small>${sub}</small><h2>${esc(d.topic.q)}</h2></div>
 <div class="wrap"><div class="stage">${half('red')}
 <section class="mid">
  <div class="steps">${['Research','Openings','Open round','Verdict'].map((n,i)=>`<span class="${i<p.step?'d':i===p.step?'c':''}">${n}</span>`).join('')}</div>
  <div class="who" style="color:${p.k!=='prep'&&p.k!=='research'?tcol(sp):'var(--ink)'}">${whoTxt}</div>
  ${p.k==='prep'?`<p class="muted small" style="margin:0">${esc(name(d.first))} opens. ${S.cfg.research}s research, ${S.cfg.opening}s openings, then a ${S.cfg.open}-minute open round.</p>
   <div class="ctl">${S.cfg.mode!=='pick'?`<button data-act="swap" type="button">Swap sides</button><button data-act="swapfirst" type="button">Swap who opens</button>`:`<button class="wide" data-act="swapfirst" type="button">Swap who opens</button>`}<button class="pri big wide" data-act="next" type="button">Start research</button></div>`
  :clockBlock(ps,d.ph,nx)}
  ${micBlock(ai)}
 </section>
 ${half('blue')}</div>
 <div class="lower">
  ${ai||D?`<div class="card"><h3>Live transcript</h3><div class="tx" id="tx">${txHtml()}</div><p class="muted small" id="partial" style="margin:8px 0 0">${esc(partial)}</p></div>`:''}
  <div class="card" ${ai||D?'':'style="grid-column:1/-1"'}><h3>Judge notes</h3><textarea id="notes" placeholder="${ai?'Anything the mic missed. The AI judge reads these too.':'Strong points, fouls, big moments. The summary uses these too.'}">${esc(d.notes)}</textarea></div>
 </div></div>${svHostPop()}`}

const micLabel=()=>{const ai=S.screen==='trial'?S.cc.judge==='ai':S.cfg.judge==='ai';return ai?(listening?'AI judge is listening':'Turn on mic for AI judge'):(listening?'Recording':'Record speeches')};
function txHtml(){const d=timer();if(!d||!d.tx.length)return`<p class="ev">Nothing heard yet. Turn on the mic and speeches appear here, labeled by team.</p>`;
 return d.tx.slice(-40).map(l=>l.ev?`<p class="ev">${esc(l.x)}</p>`:`<p><b class="${l.t==='red'?'r':'b'}">${esc(name(l.t))}:</b> ${esc(l.x)}</p>`).join('')}

function vVerdict(){const d=S.debate,v=S.verdict,ai=S.cfg.judge==='ai',cap=capNow(),used=Math.max(0,v.red+d.bonus.red)+Math.max(0,v.blue+d.bonus.blue),full=used>=cap,hd=hostDecides();
 const col=t=>`<div class="${t}"><div class="tn">${esc(name(t))}</div><div class="muted small">${esc(stance(d,t))}</div>
  <div class="step">${hd?`<button data-act="vs" data-t="${t}" data-v="-1" type="button" aria-label="Lower score">−</button>`:''}<b data-g="v-${t}">${v[t]}</b>${hd?`<button data-act="vs" data-t="${t}" data-v="1" type="button" aria-label="Raise score" ${full?'disabled':''}>+</button>`:''}<span class="muted small">${d.bonus[t]?`, ${d.bonus[t]>0?'+':''}${d.bonus[t]} bonus`:''}</span></div>
  ${v.why&&v.why[t]?`<div class="why">${esc(v.why[t])}</div>`:''}</div>`;
 return`<div class="wrap" style="padding-block:28px 48px">${roundProg()}<p class="muted" style="margin:14px 0 6px;font-weight:700">Verdict</p><h2 style="font-size:clamp(24px,3.4vw,36px)">${esc(d.topic.q)}</h2>
 <p style="margin:12px 0 0"><span class="cap">The judge has ${cap} point${cap===1?'':'s'} to split between both teams · ${Math.max(0,cap-used)} left</span></p>
 ${ai?`<div style="display:grid;gap:10px;margin-top:16px">${SAMPLE?`<button class="pri" data-act="aijudge" type="button" ${v.busy?'disabled':''} style="justify-self:start">${v.busy?'The AI judge is deciding…':v.why?'Ask the AI judge again':'Ask the AI judge for a verdict'}</button>`:`<p class="muted" style="margin:0">The AI judge isn't available here, so score this one by hand.</p>`}
 ${v.err?`<p style="color:var(--redt);margin:0">${esc(v.err)}</p>`:''}${v.sum?`<div class="card">${esc(v.sum)}</div>`:''}<p class="muted small" style="margin:0">${d.tx.filter(l=>!l.ev).length} transcript lines heard.</p></div>`:''}
 <div class="vgrid">${col('red')}${col('blue')}</div>
 ${sumHtml(v.sx)}${!ai&&SAMPLE&&!v.sx?`<div style="display:grid;gap:8px;margin-bottom:18px"><button data-act="summ" type="button" ${v.sbusy?'disabled':''} style="justify-self:start">${v.sbusy?'Writing the summary…':'Summarize each side'}</button>${v.serr?`<p style="color:var(--redt);margin:0">${esc(v.serr)}</p>`:''}</div>`:''}
 <p class="muted">${`Both teams add their score to the game total${d.bonus.red||d.bonus.blue?', bonuses included':''}.${S.round===1?' If a team leads after this debate, they win the game.':''}`}</p>
 ${hd?'':judgeSeatOpen()?takeJudgeBtn():`<p class="muted" style="font-weight:700">${esc(nickOf(judgeId())||'The judge')} is scoring on their phone. The points lock in when they tap Lock in points.</p>`}
 <div class="row">${hd?'<button class="pri go" data-act="lock" type="button">Lock in points</button>':''}<button data-act="back" type="button">Back to the debate</button></div></div>`}

function sumHtml(sx){if(!sx)return'';const c=t=>{const o=sx[t]||{};return`<div class="${t}"><h3>${esc(name(t))}: key points</h3><ul>${(o.points||[]).map(x=>`<li>${esc(x)}</li>`).join('')||'<li>Nothing clear was said.</li>'}</ul>${o.arc?`<p>${esc(o.arc)}</p>`:''}</div>`};return`<h3 style="font-size:20px;margin:4px 0 12px">Debate summary</h3><div class="sumx">${c('red')}${c('blue')}</div>`}
function vFinal(){const s=S.score,w=s.red===s.blue?null:s.red>s.blue?'red':'blue';return`<div class="wrap" style="padding-block:10px 48px">
 <div class="crown" style="color:${w?tcol(w):'var(--ink)'}">${w?esc(name(w))+' wins':'It\'s a tie'}</div>
 <div class="big-score"><div class="red">${esc(name('red'))}<b>${fmt(s.red)}</b></div><div class="blue">${esc(name('blue'))}<b>${fmt(s.blue)}</b></div></div>
 <div class="loglist">${S.log.map(l=>`<div><span>${esc(l.q)} <span class="muted small">${l.r} to ${l.b}</span></span><span class="tag ${l.w}">${l.w==='tie'?'Tie':esc(name(l.w))} +${fmt(l.g)}</span>${l.sx?`<details><summary>Summary of each side</summary>${sumHtml(l.sx)}</details>`:''}</div>`).join('')}</div>
 <div class="row"><button class="pri go" data-act="again" type="button">Play again</button><button data-act="goto" data-v="setup" type="button">Change settings</button><button data-act="goto" data-v="home" type="button">Home</button></div></div>`}

/* ---------- courtroom views ---------- */
function vCtype(){return`<div class="wrap">${back('home','Home')}<div class="lead"><h2>What kind of case?</h2><p>You'll get a crime scenario with evidence and witnesses. One team prosecutes, the other defends. After the verdict, you find out what really happened.</p></div>
 <div class="ctypes">${Object.entries(CTYPES).map(([k,[t,p]])=>`<button data-act="ctype" data-v="${k}" type="button"><b>${t}</b><p>${p}</p><small>${CASES.filter(c=>c.type===k).length} cases</small></button>`).join('')}<button data-act="ctype" data-v="mixed" type="button"><b>Mixed cases</b><p>A shuffled mix of homicides, robberies and money laundering.</p><small>${CASES.length} cases</small></button></div></div>`}

function vCsetup(){const c=S.cc,P=S.pros,Df=other(P);return`<div class="wrap">${back('ctype')}<div class="lead"><h2>${ctName(S.ctype)}: set up the court</h2></div>
 <section class="teams" style="padding-top:8px">
  <div class="tcard pros"><span class="role">Prosecution</span><div class="roster" data-roster="${P}">${rosterHtml(P)}</div><p class="small muted" style="margin:0">Proves the defendant is guilty.</p></div>
  <button class="vs" data-act="swaproles" type="button" title="Swap the players on each side" aria-label="Swap the players on prosecution and defense" style="padding:0">⇄</button>
  <div class="tcard def"><span class="role">Defense</span><div class="roster" data-roster="${Df}">${rosterHtml(Df)}</div><p class="small muted" style="margin:0">Shows the defendant is not guilty.</p></div>
 </section>
 <section class="sec"><h2>Game mode</h2>
  <div class="seg cmode"><button type="button" data-act="cmatch" data-v="bo" aria-pressed="${c.match!=='quick'}">Best of</button><button type="button" data-act="cmatch" data-v="quick" aria-pressed="${c.match==='quick'}">Quick Match</button></div>
  ${c.match!=='quick'?`<div class="seg" style="margin-left:10px" role="group" aria-label="Number of trials">${[3,5,7].map(n=>`<button type="button" data-act="cbo" data-v="${n}" aria-pressed="${+c.bo===n}">${n} trials</button>`).join('')}</div>`:''}
  <p class="note">${c.match==='quick'?'One trial decides the game. Whoever wins it wins.':`Play up to ${c.bo} trials. First side to win ${Math.ceil(c.bo/2)} wins the game.`} Cases are shuffled every game and never repeat within a game. Players keep the same side the whole game.</p>
 </section>
 <section class="sec" style="padding-top:0"><h2>Who decides?</h2>
  <div class="seg" role="group" aria-label="Who decides">${[['judge','Judge only'],['jury','Jury only'],['both','Judge and jury']].map(([k,l])=>`<button type="button" data-act="cdec" data-v="${k}" aria-pressed="${c.dec===k}">${l}</button>`).join('')}</div>
  <p class="note">${c.dec==='judge'?'One judge rules on every objection and decides the verdict.':c.dec==='jury'?'No judge. The jury votes to sustain or overrule every objection, and their majority decides the verdict. If the jury ties, the Lead Juror\'s vote decides.':'The judge rules on objections. The jury votes on the verdict, and the judge can overturn a guilty verdict.'}${c.dec!=='jury'?' Only one person can be the judge.':''}</p>
  ${c.dec!=='jury'&&!STANDALONE?`<div class="seg" style="margin-top:12px"><button type="button" data-act="cjudge" data-v="human" aria-pressed="${c.judge==='human'}">Human judge</button><button type="button" data-act="cjudge" data-v="ai" aria-pressed="${c.judge==='ai'}">AI judge</button></div>
  ${c.judge==='ai'?'<p class="note">The AI judge listens through the mic and rules on every objection'+(c.dec==='judge'?' and decides the verdict':'')+'. You can overrule it. The mic works in Chrome, Edge or the Claude desktop app.</p>':''}`:''}
  ${c.jury?`<div class="opts" style="margin-top:14px;max-width:240px"><label>Number of jurors<input type="number" id="o-jurors" data-cc="jurors" min="1" max="15" value="${c.jurors}"></label></div>`:''}
 </section>
 <section class="sec" style="padding-top:0"><h2>Timing</h2><div class="opts">
  <label>Case prep (seconds)<input type="number" id="o-review" data-cc="review" min="10" max="900" step="10" value="${c.review}"></label>
  <label>Opening statement (seconds)<input type="number" id="o-copen" data-cc="opening" min="10" max="600" step="5" value="${c.opening}"></label>
  <label>Make your case (minutes each)<input type="number" id="o-build" data-cc="build" min="1" max="20" value="${c.build}"></label>
  <label>Objections per team<input type="number" id="o-objs" data-cc="objs" min="0" max="10" value="${c.objs}"></label>
 </div></section>
 <section class="sec" style="padding-top:0;padding-bottom:48px"><button class="pri go" data-act="cstart" type="button">Open the case file</button></section></div>`}

function caseFile(cs){return`<section class="casefile"><div><small class="muted" style="font-weight:800">${esc(CTYPES[cs.type][0])} · Charge: ${esc(cs.charge)}</small><h3 style="margin-top:4px">${esc(cs.title)}</h3><p class="muted" style="margin:6px 0 0;font-weight:600">Defendant: ${esc(cs.defendant)}</p></div>
 <p class="story">${esc(cs.story)}</p>
 <div><h3 style="font-size:18px;margin-bottom:10px">Evidence</h3><div class="exhibits">${cs.evidence.map(([t,x],i)=>`<div class="exh"><small>Exhibit ${String.fromCharCode(65+i)}</small><b>${esc(t)}</b><p>${esc(x)}</p></div>`).join('')}</div></div>
 <div><h3 style="font-size:18px;margin-bottom:10px">Witness statements</h3><div class="wit">${cs.witnesses.map(([w,x])=>`<p><b>${esc(w)}:</b> ${esc(x)}</p>`).join('')}</div></div></section>`}

function chalf(t){const tr=S.trial,p=curPh(),role=t===tr.pros?'pros':'def',live=p.who===role,oppLive=p.who&&p.who!==role,cs=tr.cs;
 return`<section class="half ${role} ${live?'live':''}">
 <span class="role">${role==='pros'?'Prosecution':'Defense'}</span>
 <div class="st" style="font-size:clamp(20px,2.2vw,26px)">${role==='pros'?'Prove '+esc(cs.defendant.split(',')[0])+' is guilty':'Show '+esc(cs.defendant.split(',')[0])+' is not guilty'}</div>
 <div class="roster" data-roster="${t}">${rosterHtml(t)}</div><div><div class="lab">${role==='pros'?'Lead Prosecutor':'Lead Defense'} · gives the opening</div><div class="spk" data-lead="${t}">${esc(leadNick(t)||'Nobody yet')}</div></div>${(tr.caseBy||{})[t]?`<div><div class="lab">Making the case</div><div class="spk">${esc(tr.caseBy[t])}</div></div>`:''}
 ${live?`<span class="badge">Speaking</span>`:''}
 <div class="foot">
  <div class="row" style="justify-content:space-between"><span class="lab">Objections left</span><span class="dots">${Array.from({length:+S.cc.objs},(_,i)=>`<i class="${i<tr.objs[t]?'on':''}"></i>`).join('')}</span></div>
  ${oppLive&&hostPlays(t)?`<button class="obj" data-act="object" data-t="${t}" type="button" ${tr.objs[t]&&!tr.obj?'':'disabled'}>Objection!</button>`:''}
 </div></section>`}

const REASONS=[['Misleading','They are twisting or skewing what the evidence says'],['Not in evidence','That fact is not in the case file'],['Speculation','That is a guess, not something shown'],['Hearsay','They are repeating gossip, not a witness statement'],['Badgering','They are attacking the other team, not the case'],['Off topic','That has nothing to do with this case']];
function vTrial(){const tr=S.trial,ps=cphases(tr),p=ps[tr.ph],ai=S.cc.judge==='ai';
 const who=p.k==='prep'?'Read the case file below':p.k==='review'?'Both sides prepare':(p.who==='pros'?'Prosecution':'Defense');
 const nx=tr.ph===ps.length-1?(S.cc.jury?'Send it to the jury':'Rest the case and rule'):'Next: '+ps[tr.ph+1].name+(ps[tr.ph+1].who?', '+(ps[tr.ph+1].who==='pros'?'Prosecution':'Defense'):'');
 return`<div class="qbar"><small>${esc(ctTag(tr.cs))}</small><h2>${esc(tr.cs.title)}</h2>${cProg()}</div>
 <div class="wrap"><div class="stage">${chalf(tr.pros)}
 <section class="mid">
  <div class="steps">${['Prep','Openings','Cases','Verdict'].map((n,i)=>{const st=p.k==='prep'||p.k==='review'?0:p.k[0]==='o'?1:2;return`<span class="${i<st?'d':i===st?'c':''}">${n}</span>`}).join('')}</div>
  <div class="who" style="color:${p.who?ccol(tside(p.who),tr.pros):'var(--ink)'}">${who}</div>
  ${p.k==='prep'?`<p class="muted small" style="margin:0">Then ${S.cc.review}s to prepare, ${S.cc.opening}s openings each, and ${S.cc.build} minute${+S.cc.build===1?'':'s'} each to make your case. Each team gets ${S.cc.objs} objections.</p><div class="ctl"><button class="pri big wide" data-act="cnext" type="button">Start case prep</button></div>`:clockBlock(ps,tr.ph,nx).replace('data-act="next"','data-act="cnext"').replace('data-act="prev"','data-act="cprev"')}
  ${micBlock(ai)}
 </section>${chalf(other(tr.pros))}</div>
 ${caseFile(tr.cs)}
 <div class="lower">
  ${ai||D?`<div class="card"><h3>Court transcript</h3><div class="tx" id="tx">${txHtml()}</div><p class="muted small" id="partial" style="margin:8px 0 0">${esc(partial)}</p></div>`:''}
  <div class="card" ${ai||D?'':'style="grid-column:1/-1"'}><h3>Judge's notes</h3><textarea id="notes" placeholder="Key moments, strong evidence, sustained objections.">${esc(tr.notes)}</textarea></div>
 </div></div>${tr.obj?objModal():''}${svHostPop()}`}

/* ---------- objection popup: shown on every screen for OBJ_SECS while the judge rules or the jury votes ---------- */
const OBJ_SECS=10,OBJ_SHOW=1800;
const OBJ_NOCALL='s';   // Zuhair: no ruling in time, or a tied / empty jury vote, means the objection is sustained (returned)
const objMode=()=>S.cc.dec==='jury'?'jury':(S.cc.judge==='ai'&&!STANDALONE?'ai':'judge');
const objWho=m=>m==='jury'?'The jury is deciding':m==='ai'?'The AI judge is deciding':'The judge is deciding';
function objPopHtml({by,who,col,m,el,res,why,body,top}){el=Math.max(0,Math.min(OBJ_SECS,el||0));
 return`<div class="objpop" role="alertdialog" aria-modal="true" aria-label="Objection from the ${by}"><div class="objstamp" style="animation-delay:-${el.toFixed(2)}s"><span>OBJECTION!</span></div>
 <div class="objtop"><span style="background:${col}">${who?esc(who)+' for the '+by:'The '+by} objects</span>${top||''}</div>
 <div class="objbot">${res?`<div class="objres ${res}">${res==='s'?'Sustained':'Overruled'}</div><p class="objwho">${res==='s'?'The objection is returned':'The objection is lost'}${why?' · '+esc(why):''}</p>`:`${body||''}<p class="objwho">${objWho(m)}</p><div class="objbar"><i style="animation-duration:${OBJ_SECS}s;animation-delay:-${el.toFixed(2)}s"></i></div>`}</div></div>`}
const objBtns=(act,pick,at='act')=>`<div class="objbtns"><button class="s" type="button" data-${at}="${act}" data-v="s" aria-pressed="${pick==='s'}">Sustain the Objection${pick==='s'?' ✓':''}</button><button class="o" type="button" data-${at}="${act}" data-v="o" aria-pressed="${pick==='o'}">Overrule the Objection${pick==='o'?' ✓':''}</button></div>`;
const objTally=(v,need)=>`<div class="objtally"><span class="s">Sustain <b>${v.s}</b></span><span class="o">Overrule <b>${v.o}</b></span></div><p class="objsmall">${v.s+v.o} of ${need} juror vote${need===1?'':'s'} in</p>`;
function objVotes(o){const v={s:0,o:0},host=party&&party.host,pj=host?others().filter(p=>p.presence.role==='jury'):[];
 pj.forEach(p=>{const x=p.presence.ov;if(x&&typeof x==='object'&&x.id===o.id&&(x.v==='s'||x.v==='o'))v[x.v]++});
 const hj=!!(host&&party.role==='jury');if(hj&&o.hv)v[o.hv]++;
 const phones=pj.length+(hj?1:0);if(!phones){v.s+=o.tl.s;v.o+=o.tl.o}
 // the Lead Juror's vote breaks a tie
 const ld=host?leadId('jury'):null,lp=ld&&ld!=='host'?pj.find(p=>p.peer===ld):null,lx=ld==='host'?o.hv:lp&&lp.presence.ov&&lp.presence.ov.id===o.id?lp.presence.ov.v:null;
 return{s:v.s,o:v.o,need:phones||+S.cc.jurors||1,phones,lv:lx==='s'||lx==='o'?lx:null}}
function objModal(){const tr=S.trial,o=tr.obj,el=(Math.min(Date.now(),o.resAt||Infinity)-o.at)/1000;let body='';
 if(o.m==='jury'){const v=objVotes(o);body=objTally(v,v.need)+(party&&party.host&&party.role==='jury'?`<p class="objsmall">Your vote as a juror:</p>${objBtns('ovote',o.hv)}`:v.phones?'':party&&party.host?'<p class="objsmall">No jurors are connected. With no votes in time, the objection is sustained.</p>':`${objBtns('ovote')}<p class="objsmall">No jurors on phones, so tap once for each juror's vote.</p>`)}
 else{const hj=!(party&&party.host)||party.role==='judge'||o.m==='ai';body=`${o.ai&&o.ai.why?`<p class="objsmall">${esc(o.ai.why)}</p>`:''}${hj?objBtns('orule'):`<p class="objsmall">${judgeId()?'The judge rules from their phone.':'There\'s no judge right now.'} With no ruling in time, the objection is sustained.</p>`}`}
 return objPopHtml({by:rname(o.by),who:o.who,col:ccol(o.by,tr.pros),m:o.m,el,res:o.res,why:o.why,body,top:o.res||!canCancelObj(o)?'':'<button type="button" class="objx" data-act="ocancel">Never mind</button>'})}
/* only the team that objected can take it back (or anyone when one device runs the game) */
const canCancelObj=o=>!(party&&party.host)||hostRole()===o.by;
function objResolve(r,why){const tr=S.trial,o=tr&&tr.obj;if(!o||o.res)return;o.res=r;o.why=why||'';o.resAt=Date.now();if(r==='o')tr.objs[o.by]=Math.max(0,tr.objs[o.by]-1);
 tr.tx.push({ev:1,x:`${rname(o.by)} objects: ${r==='s'?'sustained':'overruled'}${why?' ('+why+')':''}`});cue(r==='s'?'turn':'warn');render()}
function objClose(){const tr=S.trial;if(!tr||!tr.obj)return;tr.obj=null;if(tr.wasRun&&tr.left>0){tr.endAt=Date.now()+tr.left*1000;tr.run=true}render()}
setInterval(()=>{if(!S||S.screen!=='trial'||!S.trial||!S.trial.obj)return;const o=S.trial.obj,now=Date.now();
 if(o.res){if(now-o.resAt>=OBJ_SHOW)objClose();return}
 if(o.m==='jury'){const v=objVotes(o),k=v.s+'-'+v.o+'-'+v.need,call=v.s>v.o?'s':v.o>v.s?'o':(v.lv||OBJ_NOCALL),tb=v.s===v.o&&v.lv?', Lead Juror broke the tie':'';
  if(v.s+v.o>=v.need)return objResolve(call,`jury ${v.s} to ${v.o}${tb}`);
  if(now>=o.endAt)return objResolve(call,v.s+v.o?`jury ${v.s} to ${v.o}${tb}`:'no votes in time');
  if(k!==o.lastK){o.lastK=k;render()}return}
 const jr=phoneObjRule(o);if(jr)return objResolve(jr,'');
 if(o.ai&&o.m==='ai')return objResolve(o.ai.ruling==='sustained'?'s':'o','AI judge');
 if(now>=o.endAt)objResolve(OBJ_NOCALL,'no ruling in time')},200);

function vCverdict(){const tr=S.trial,c=S.cc,ai=c.judge==='ai',v=tr.votes,dn=tr.cs.defendant.split(',')[0];
 let body;
 const hd=hostDecides();
 if(c.jury&&tr.jv==='g')body=`<div class="stamp g" style="margin:10px 0">Jury: Guilty</div><p class="muted">The jury voted ${v.g} to ${v.n} for guilty. The judge can uphold it or overturn it to not guilty.</p>
  ${hd?`<div class="gv"><button class="g" data-act="rule" data-v="g" type="button">Uphold: Guilty</button><button class="n" data-act="overturn" type="button">Overturn: Not guilty</button></div>`:judgeId()?`<p class="muted" style="font-weight:700">${esc(nickOf(judgeId()))} is deciding on their phone.</p>`:`${takeJudgeBtn()}<p class="muted">Or keep the jury's verdict:</p><div class="gv"><button class="g" data-act="rule" data-v="g" type="button">Keep the jury's verdict: Guilty</button></div>`}`;
 else if(c.jury){const pj=phoneJurors(),pv=phoneVotes();if(pj){v.g=pv.g;v.n=pv.n}const tot=v.g+v.n,J=pj||+c.jurors,pt=!(party&&party.host);body=`<p class="muted">Each juror votes. Majority decides. In a tie the Lead Juror's vote decides, and with no Lead Juror a tie means not guilty.${hasJudge()?' If the jury says guilty, the judge can overturn it. A not guilty verdict is final.':' There\'s no judge, so the jury\'s verdict is final.'}</p>
  <div class="tally"><div><b style="color:var(--redt)">Guilty</b><div class="step">${pt?`<button data-act="vote" data-v="g" data-d="-1" type="button" aria-label="Remove guilty vote">−</button>`:''}<b data-g="vg">${v.g}</b>${pt?`<button data-act="vote" data-v="g" data-d="1" type="button" aria-label="Add guilty vote" ${tot>=J?'disabled':''}>+</button>`:''}</div></div>
  <div><b style="color:#146c35">Not guilty</b><div class="step">${pt?`<button data-act="vote" data-v="n" data-d="-1" type="button" aria-label="Remove not guilty vote">−</button>`:''}<b data-g="vn">${v.n}</b>${pt?`<button data-act="vote" data-v="n" data-d="1" type="button" aria-label="Add not guilty vote" ${tot>=J?'disabled':''}>+</button>`:''}</div></div></div>
  ${party&&party.host&&party.role==='jury'?(()=>{const hv=party.hvote&&party.hvote.id===tr.id?party.hvote.v:null;return`<p class="muted" style="margin:10px 0 6px">Your vote as a juror:</p><div class="gv" style="margin-bottom:10px"><button class="g" type="button" data-act="hvote" data-v="g" aria-pressed="${hv==='g'}">Guilty${hv==='g'?' ✓':''}</button><button class="n" type="button" data-act="hvote" data-v="n" aria-pressed="${hv==='n'}">Not guilty${hv==='n'?' ✓':''}</button></div>`})():''}
  ${pj?`<p class="muted small">${pj} juror${pj>1?'s are':' is'} voting on their phones. The count updates as they vote.</p>`:''}
  <p class="muted small">${tot} of ${J} votes in.</p><button class="pri go" data-act="jurydone" type="button" ${tot<J?'disabled':''}>Read the verdict</button>`}
 else body=`${ai?`<div style="display:grid;gap:10px;margin:16px 0">${SAMPLE?`<button class="pri" data-act="cai" type="button" ${tr.aibusy?'disabled':''} style="justify-self:start">${tr.aibusy?'The AI judge is deliberating…':tr.ai?'Ask again':'Ask the AI judge for a verdict'}</button>`:'<p class="muted" style="margin:0">The AI judge isn\'t available here, so the human judge decides.</p>'}${tr.aierr?`<p style="color:var(--redt);margin:0">${esc(tr.aierr)}</p>`:''}${tr.ai?`<div class="card"><b>${tr.ai.verdict==='guilty'?'Guilty':'Not guilty'}.</b> ${esc(tr.ai.why)}</div>`:''}</div>`:''}
  ${hd?'':judgeId()?`<p class="muted" style="font-weight:700">${esc(nickOf(judgeId()))} is deciding the verdict on their phone.</p>`:takeJudgeBtn()}
  ${hd?`<p class="muted">${ai?'Accept the AI judge\'s ruling or overrule it:':'The judge rules:'}</p><div class="gv"><button class="g" data-act="rule" data-v="g" type="button">Guilty${tr.ai&&tr.ai.verdict==='guilty'?' (AI)':''}</button><button class="n" data-act="rule" data-v="n" type="button">Not guilty${tr.ai&&tr.ai.verdict!=='guilty'?' (AI)':''}</button></div>`:''}`;
 return`<div class="wrap" style="padding-block:28px 48px"><p class="muted" style="margin:0 0 6px;font-weight:700">${c.jury?'The jury deliberates':'The judge rules'}</p><h2 style="font-size:clamp(26px,3.6vw,40px)">Is ${esc(dn)} guilty of ${esc(tr.cs.charge.toLowerCase())}?</h2>
 ${body}<div style="margin-top:18px">${tr.tx.length?`<details class="card"><summary style="cursor:pointer;font-weight:700">Court transcript</summary><div class="tx" style="margin-top:10px">${txHtml()}</div></details>`:''}</div>
 <button class="back" data-act="cback" type="button">← Back to the courtroom</button></div>`}

function vCreveal(){const tr=S.trial,g=tr.ruling==='g',t=tr.cs.truth,served=g===t.guilty,win=g?tr.pros:other(tr.pros),dn=tr.cs.defendant.split(',')[0];
 return`<div class="wrap" style="padding-block:10px 48px;text-align:center"><div class="stamp ${g?'g':'n'}">${g?'Guilty':'Not guilty'}</div>
 ${tr.over?'<p class="muted" style="margin:6px 0 0">The jury said guilty, but the judge overturned it.</p>':''}<p style="font-size:18px;margin:6px 0 0">The <b style="color:${ccol(win,tr.pros)}">${g?'Prosecution':'Defense'}</b> wins the case and gets 1 point.${S.cwin?'':` ${cScore()}`}</p>
 ${tr.revealed?`<div class="truth" style="text-align:left"><small>What really happened</small><h3>${esc(t.head)}</h3><p>${esc(t.story)}</p></div>
 <p class="served" style="color:${served?'#146c35':'var(--redt)'}">${served?'Justice was served.':(t.guilty?dn+' got away with it.':'An innocent person was convicted.')}</p>
 ${S.cwin?`<p style="font-size:20px;font-weight:800;margin:16px 0 0;color:${ccol(S.cwin,tr.pros)}">The ${S.cwin===tr.pros?'Prosecution':'Defense'} wins the game!</p>`:''}
 <div class="row" style="justify-content:center;margin-top:18px">${S.cwin?`<button class="pri go" data-act="cfinal" type="button">See the final score</button>`:`<button class="pri go" data-act="nextcase" type="button">Next trial (${S.clog.length+1} of up to ${cTrials()})</button>`}</div>`
 :`<div style="margin-top:28px"><button class="pri go" data-act="reveal" type="button">Reveal what really happened</button></div>`}</div>`}

const cScore=()=>{const P=S.pros,p=S.score[P],d=S.score[other(P)];return p===d?`It's tied ${p} to ${d}.`:`${p>d?'Prosecution':'Defense'} leads ${Math.max(p,d)} to ${Math.min(p,d)}. First to ${cNeed()} wins.`};
const cProg=()=>S.cc.match==='quick'?'<div class="prog">Quick Match: one trial decides it</div>':`<div class="prog">Trial ${S.trial?S.trial.n:1}, best of ${cTrials()} ${Array.from({length:cTrials()},(_,i)=>`<i class="${i<S.clog.length+(S.screen==='trial'||S.screen==='cverdict'?1:0)?'on':''}"></i>`).join('')}</div>`;
function vCfinal(){const P=S.pros,Df=other(P),w=S.cwin;return`<div class="wrap" style="padding-block:10px 48px">
 <div class="crown" style="color:${w?ccol(w,P):'var(--ink)'}">${w?(w===P?'Prosecution':'Defense')+' wins the game':'Game over'}</div>
 <p class="muted" style="text-align:center;margin:0 0 14px">${S.cc.match==='quick'?'Quick Match':'Best of '+cTrials()}</p>
 <div class="big-score"><div class="cpros">Prosecution<b>${S.score[P]}</b></div><div class="cdef">Defense<b>${S.score[Df]}</b></div></div>
 <div class="loglist">${S.clog.map((l,i)=>`<div><span>Trial ${i+1}: ${esc(l.t)} <span class="muted small">${l.g?'Guilty':'Not guilty'}${l.g===l.truth?', justice served':l.truth?', got away with it':', innocent convicted'}</span></span><span class="tag" style="background:${ccol(l.w,P)};color:#fff">${l.w===P?'Prosecution':'Defense'} +1</span></div>`).join('')}</div>
 <div class="row"><button class="pri go" data-act="cagain" type="button">Play again</button><button data-act="goto" data-v="csetup" type="button">Change settings</button><button data-act="goto" data-v="home" type="button">Home</button></div></div>`}

function startDebate(){const c=S.cfg;S.undo=null;
 S.score={red:0,blue:0};S.log=[];S.round=0;S.turn='red';S.used=[];S.p3=null;S.picks=[];S.lrot=null;S.lhist=null;
 toPick();
 render()}

/* ---------- pre-game lobby ---------- */
function toast(t){let el=$('#toast');if(!el){el=document.createElement('div');el.id='toast';el.setAttribute('role','status');document.body.appendChild(el)}el.textContent=t;el.classList.remove('on');void el.offsetWidth;el.classList.add('on');clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove('on'),2600)}
function joinSpot(v,L){L=!!L&&hasLead(v);const lab=hasLead(v)?fullRole(v,L,lobbyF()):lobbyLabel(v);if(v==='judge'&&judgeTakenBy()){toast(judgeTakenBy()+' is already the judge');return}if(L&&leadTakenBy(v)){toast(leadTakenBy(v)+' is already '+leadName(v,lobbyF()));return}
 if(party&&party.host){if(party.role===v&&!!party.lead===L)return;party.role=v;party.lead=L;PR&&PR.presence({role:v,lead:L}).catch(()=>{});updPartyBtn();renderParty()}
 else{if(S.hrole===v&&!!S.hlead===L)return;S.hrole=v;S.hlead=L}
 toast(v==='aud'?'You moved to the Audience':`You joined ${lab}`);render()}
function lobbyQR(){pm.open=true;pm.err='';if(party&&party.host){renderParty();return}createParty()}
const lobbyF=()=>({k:S.lobbyK,pr:S.pros,cj:!!S.cc.jury,dc:S.cc.dec,n:[name('red'),name('blue')]});
const lobbyLabel=k=>{const ct=S.lobbyK==='court';if(k==='judge')return'Judge';if(k==='jury')return'Jury';if(k==='aud')return'Audience';return ct?(k===S.pros?'Prosecution':'Defense'):name(k)};
function vLobby(){const ct=S.lobbyK==='court',tv=S.lobbyK==='trivia',me=hostRole(),L=ct?S.pros:'red',Rt=other(L),jury=ct&&S.cc.jury,judge=tv?TC().mode!=='mc':!ct||hasJudge(),jt=judgeTakenBy();
 const lf=lobbyF(),ml=hostLead();
 const tile=(k,cls,sub)=>{const r=roster(k),on=me===k,team=hasLead(k),open=team&&S.lpick===k,lt=team?leadTakenBy(k):null,anim=Date.now()-(S.lpickAt||0)<500;
  return`<div class="ltile ${cls}${open?' open':''}"><button type="button" class="lhead" data-act="${team?'lpick':'ljoin'}" data-v="${k}" aria-pressed="${on}"${team?` aria-expanded="${open}"`:''}><span class="lname">${esc(team?teamLabel(k,lf,lf.n):lobbyLabel(k))}</span><span class="lsub">${sub}</span><span class="lchips">${r.length?r.map(n=>`<span>${esc(n)}</span>`).join(''):'<i>Nobody yet</i>'}</span><span class="ljoin">${on?`You're here${team?' as '+esc(fullRole(k,ml,lf)):''} ✓`:k==='judge'&&jt?'Taken':team?(open?'Pick your spot':'Tap to choose'):'Tap to join'}</span></button>
  ${open?`<div class="lsubs${anim?' anim':''}"><button type="button" data-act="ljoin" data-v="${k}" data-l="1" aria-pressed="${on&&ml}" ${lt?'disabled':''}><b>${leadName(k,lf)}${on&&ml?' ✓':''}</b><span>${lt?'Taken by '+esc(lt):k==='jury'?'Speaks for the jury':'Gives the opening'}</span></button><button type="button" data-act="ljoin" data-v="${k}" data-l="0" aria-pressed="${on&&!ml}"><b>${agentName(k,lf)}${on&&!ml?' ✓':''}</b><span>${k==='jury'?'Votes with the jury':ct?'Can object':'Can interrupt'}</span></button></div>`:''}</div>`};
 const aud=[...roster('aud'),...(jury?[]:roster('jury'))];
 return`<div class="wrap lobby">
 <div class="ltop"><div class="audbub"><button type="button" class="audname" data-act="ljoin" data-v="aud" aria-pressed="${me==='aud'}" title="${esc(aud.join(', ')||'Nobody in the Audience')}">Audience <b>${aud.length}</b></button><button type="button" class="qrbtn" data-act="lqr" aria-label="Show the QR code to join" title="Show the QR code to join"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M3 3h8v8H3V3zm2 2v4h4V5H5zm8-2h8v8h-8V3zm2 2v4h4V5h-4zM3 13h8v8H3v-8zm2 2v4h4v-4H5zm8-2h2v2h-2v-2zm2 2h2v2h-2v-2zm2-2h2v2h-2v-2zm2 2h2v2h-2v-2zm-6 4h2v2h-2v-2zm4 0h4v2h-4v-2zm-2-2h2v2h-2v-2z"/></svg></button></div>
 ${party?`<span class="muted small">Party code <b>${party.code.toUpperCase()}</b></span>`:''}</div>
 <div class="lead" style="padding-top:6px"><h2>${ct?'Courtroom lobby':tv?esc(TMODES[TC().mode][0])+' lobby':esc(MODES[S.cfg.mode][0])+' lobby'}</h2><p>Tap a spot to join it. Everyone who joins with the QR code starts in the Audience and picks their own spot.</p></div>
 <div class="lgrid">
  ${judge?tile('judge','ljudge',ct?(jury?'Rules on objections and can overturn a guilty verdict':'Runs the court and rules on objections'):tv?'Marks answers right or wrong':'Scores both teams'):''}
  ${tile(L,ct?'lpros':'lred',ct?'Proves the defendant is guilty':'')}
  ${tile(Rt,ct?'ldef':'lblue',ct?'Shows the defendant is not guilty':'')}
  ${jury?tile('jury','ljury',judge?'Votes guilty or not guilty':'Votes on objections and the verdict'):''}
 </div>
 <div class="row" style="margin:22px 0 48px"><button class="pri go" data-${tv?'tact':'act'}="${ct?'cgo':tv?'tgo':'dgo'}" type="button" ${lobbyBlock()?'disabled':''}>Start the game</button><button data-act="rteams" type="button" title="Shuffle everyone except the judge${jury?' and the jury':''} onto the teams">🎲 Random teams</button><button data-act="goto" data-v="${ct?'csetup':tv?'tsetup':'setup'}" type="button">Back to settings</button>${lobbyBlock()?`<span class="muted small" style="align-self:center">${lobbyBlock()}</span>`:''}</div></div>`}

/* ---------- timer ---------- */
function paint(){const d=timer();if(!d)return;const c=$('#clock');if(!c)return;const p=curPh();
 if(d.run)d.left=Math.max(0,(d.endAt-Date.now())/1000);
 const s=Math.ceil(d.left);c.textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
 c.classList.toggle('urg',s<=10&&s>0);c.classList.toggle('zero',s===0);
 $('#barf').style.width=(p.secs?Math.min(100,100*d.left/p.secs):0)+'%';
 const pl=$('#play');if(pl){pl.textContent=d.run?'Pause':s===0?'Time\'s up':d.left<p.secs?'Resume':'Start';pl.disabled=s===0}}
setInterval(()=>{if(!S||(S.screen!=='debate'&&S.screen!=='trial'))return;const d=timer();if(d&&d.run){paint();if(d.left<=0){d.run=false;beep(3);flash('var(--ink)','Time\'s up');paint();pub();saveGame()}else{const c=Math.ceil(d.left);if(c===10&&!d.warned){d.warned=true;cue('warn')}if(c<=3&&d.tick!==c){d.tick=c;cue('tick')}}}},200);
function beep(n){try{if(!actx)return;for(let i=0;i<n;i++){const o=actx.createOscillator(),g=actx.createGain();o.frequency.value=n>1?660:880;o.connect(g);g.connect(actx.destination);const t=actx.currentTime+i*.35;g.gain.setValueAtTime(.2,t);g.gain.exponentialRampToValueAtTime(.001,t+.3);o.start(t);o.stop(t+.3)}}catch(e){}}
function setPhase(i){const d=S.debate,p=phases(d)[i];if(p.k==='open'&&!d.voted){d.voted=1;startVote([d.first],'open')}d.ph=i;d.left=p.secs;d.run=false;d.warned=false;if(p.k!=='prep')d.tx.push({ev:1,x:p.name+(p.who&&p.who!=='floor'?', '+name(p.who):'')+' begins'});if(p.k==='open')d.floor=d.first;if(p.who)cue('turn');render()}
function setCPhase(i){const tr=S.trial,p=cphases(tr)[i];if(p.k==='bp'&&!tr.voted){tr.voted=1;startVote([tr.pros,other(tr.pros)],'case')}tr.ph=i;tr.left=p.secs;tr.run=false;tr.warned=false;tr.tx.push({ev:1,x:p.name+(p.who?', '+(p.who==='pros'?'Prosecution':'Defense'):'')+' begins'});if(p.who)cue('turn');render()}
/* ---------- undo the last locked score or ruling ---------- */
function keepUndo(){const {undo,...rest}=S;S.undo=JSON.stringify(rest)}
const UNDO_ON=['pick','final','creveal','cfinal'];
function undoBar(){if(!S.undo||!UNDO_ON.includes(S.screen)||!hostDecides())return'';
 let txt;if(S.screen==='creveal'||S.screen==='cfinal'){const l=S.clog[S.clog.length-1];txt=l?`Ruling locked in: <b>${l.g?'Guilty':'Not guilty'}</b>, ${l.w===S.pros?'Prosecution':'Defense'} +1.`:'Ruling locked in.'}
 else{const l=S.log[S.log.length-1];txt=l?`Points locked in: <b style="color:var(--redt)">${esc(name('red'))} ${fmt(l.r)}</b>, <b style="color:var(--bluet)">${esc(name('blue'))} ${fmt(l.b)}</b>.`:'Points locked in.'}
 return`<div class="undobar" role="status"><span>${txt} Made a mistake?</span><button type="button" data-act="undo">↶ Undo</button></div>`}
function undoLast(){if(!S.undo)return;const u=revive(JSON.parse(S.undo)),ct=!!u.trial&&u.screen==='cverdict';
 const jr=ct&&party&&party.host?(others().find(p=>p.presence.role==='judge'&&p.presence.jr)||{presence:{}}).presence.jr:null;
 S={...u,undo:null};if(ct&&jr)S.trial.skipJr=JSON.stringify(jr);lastScreen='';toast(ct?'Ruling undone. Rule again.':'Score undone. Fix the points and lock in again.');render()}
function flash(t,txt){const f=$('#flash');f.innerHTML=`<div style="background:${t}">${esc(txt)}</div>`;setTimeout(()=>{f.innerHTML=''},1700)}

/* ---------- scoring ---------- */
function lock(){const d=S.debate,v=S.verdict,cap=capNow();keepUndo();
 let [r,b]=fitCap(v.red+d.bonus.red,v.blue+d.bonus.blue,cap);
 const w=r===b?'tie':r>b?'red':'blue';let g;
 {S.score.red+=r;S.score.blue+=b;if(r>0)glowQ.add('score-red');if(b>0)glowQ.add('score-blue');g=w==='blue'?b:r}
 S.log.push({q:d.topic.q,r,b,w,g,sx:v.sx||null});S.round++;S.debate=null;
 if(S.round<TOTAL&&!(S.round>=2&&S.score.red!==S.score.blue)){rotateLeads();toPick()}
 else S.screen='final';
 if(S.screen==='final')beep(2);render()}
function rule(g){const tr=S.trial;if(tr.ruling)return;keepUndo();tr.ruling=g;const win=g==='g'?tr.pros:other(tr.pros);S.score[win]+=1;glowQ.add('score-'+win);
 S.clog.push({t:tr.cs.title,c:tr.cs.charge,g:g==='g',truth:tr.cs.truth.guilty,w:win});if(S.score[win]>=cNeed())S.cwin=win;beep(2);go('creveal')}

/* ---------- AI ---------- */
const cleanSx=o=>{if(!o||typeof o!=='object')return null;const f=x=>({points:Array.isArray(x&&x.points)?x.points.slice(0,6).map(String):[],arc:String(x&&x.arc||'')});return{red:f(o.red),blue:f(o.blue)}};
const txText=d=>d.tx.map(l=>l.ev?`-- ${l.x} --`:`${name(l.t)} (${l.t.toUpperCase()}${S.trial&&d===S.trial?', '+rname(l.t).toUpperCase():''}): ${l.x}`).join('\n');
const aiErr=e=>e&&e.code==='rate_limited'?'Busy right now. Wait a moment and try again, or decide by hand.':e&&e.code==='not_granted'?'The AI was not allowed. Decide this one by hand.':'The AI could not answer. Try again, or decide by hand.';
async function summarize(){const d=S.debate,v=S.verdict;if(!d.tx.some(l=>!l.ev)&&!d.notes.trim()){v.serr='There is no transcript or notes to summarize. Record speeches with the mic or type notes during the debate.';render();return}
 v.sbusy=1;v.serr='';render();
 const prompt=`Summarize a spoken team debate for the audience. The transcript came from speech-to-text, so fix obvious transcription errors silently. Be neutral and specific; use the speakers' actual arguments and examples, not generic ones.

Topic: ${d.topic.q}
RED team (${name('red')}) argued: ${stance(d,'red')}
BLUE team (${name('blue')}) argued: ${stance(d,'blue')}

Transcript (each line tagged with the team that had the floor):
${txText(d)||'(none)'}

Host's notes: ${d.notes||'(none)'}

Reply with JSON only: {"red":{"points":["3 to 5 short bullet points: the most important arguments red made"],"arc":"one or two sentences on where red took their argument over the debate and how they answered blue"},"blue":{"points":["..."],"arc":"..."}}`;
 try{v.sx=cleanSx(await SAMPLE.json(prompt,{modelTier:'default'}))}catch(e){v.serr=aiErr(e)}
 v.sbusy=0;if(S.screen==='verdict')render()}
async function aiJudge(){const d=S.debate,v=S.verdict,cap=capNow();v.busy=1;v.err='';render();
 const prompt=`You are the judge of a live, spoken team debate game. Speeches were captured by speech-to-text, so expect transcription errors and judge the substance, not the spelling. Speakers argue assigned sides regardless of their real views, so never score on which side you agree with; score only how well each side argued.

Topic: ${d.topic.q}
RED team (${name('red')}) argues: ${stance(d,'red')}
BLUE team (${name('blue')}) argues: ${stance(d,'blue')}
Format: ${S.cfg.research}s research, ${S.cfg.opening}s opening speech each, then a ${S.cfg.open}-minute open round where each team could interrupt ${S.cfg.ints} times. Interruptions used: red ${S.cfg.ints-d.ints.red}, blue ${S.cfg.ints-d.ints.blue}.

Transcript (each line tagged with the team that had the floor):
${txText(d)||'(no transcript was captured)'}

Host's notes: ${d.notes||'(none)'}

Split at most ${cap} points between the two teams (whole numbers, red score plus blue score must not be more than ${cap}) on argument strength, evidence and examples, rebuttal of the other side, and clarity and confidence. If one side said almost nothing, score it low. Avoid ties unless truly even. Reply with JSON only: {"red":{"score":int,"reason":"one or two sentences"},"blue":{"score":int,"reason":"one or two sentences"},"summary":"one sentence naming the winner and the deciding moment","sides":{"red":{"points":["3 to 5 short bullet points: the most important arguments red made"],"arc":"one or two sentences on where red took their argument over the debate and how they answered blue"},"blue":{"points":["..."],"arc":"..."}}}`;
 try{const j=await SAMPLE.json(prompt,{modelTier:'default'});const cl=x=>Math.max(0,Math.min(cap,Math.round(Number(x)||0)));
  [v.red,v.blue]=fitCap(cl(j.red&&j.red.score),cl(j.blue&&j.blue.score),cap);v.why={red:String(j.red&&j.red.reason||''),blue:String(j.blue&&j.blue.reason||'')};v.sum=String(j.summary||'');v.sx=cleanSx(j.sides);
  if(v.red>0)glowQ.add('v-red');if(v.blue>0)glowQ.add('v-blue')}
 catch(e){v.err=aiErr(e)}
 v.busy=0;if(S.screen==='verdict')render()}
const caseText=cs=>`Case: ${cs.title}. Charge: ${cs.charge}. Defendant: ${cs.defendant}.
Background: ${cs.story}
Evidence:
${cs.evidence.map(([t,x],i)=>`Exhibit ${String.fromCharCode(65+i)} (${t}): ${x}`).join('\n')}
Witness statements:
${cs.witnesses.map(([w,x])=>`${w}: ${x}`).join('\n')}`;
async function aiObjection(){const tr=S.trial,o=tr.obj;o.busy=1;o.err='';render();
 const recent=tr.tx.filter(l=>!l.ev).slice(-12);
 const prompt=`You are the judge in a mock-trial party game played by non-lawyers. Rule on an objection quickly and fairly, in plain language.

${caseText(tr.cs)}

The ${rname(o.by)} (${name(o.by)}) objects to what the ${rname(other(o.by))} (${name(other(o.by))}) just said. Reason given: ${o.reason||'not stated, so judge from what was just said'}.

Most recent courtroom speech (from speech-to-text, may have errors):
${recent.map(l=>`${rname(l.t)}: ${l.x}`).join('\n')||'(no transcript captured)'}

Judge's notes: ${tr.notes||'(none)'}

Sustain the objection if the reason clearly fits what was said, for example a claim not in the case file, a misstated exhibit, pure guessing presented as fact, or personal attacks. Otherwise overrule it. If there is no transcript, overrule unless the notes support the objection. Reply with JSON only: {"ruling":"sustained" or "overruled","why":"one short sentence a teenager would understand"}`;
 try{const j=await SAMPLE.json(prompt,{modelTier:'quick'});o.ai={ruling:String(j.ruling).toLowerCase().startsWith('sus')?'sustained':'overruled',why:String(j.why||'')}}catch(e){o.err=aiErr(e)}
 o.busy=0;if(S.screen==='trial'&&tr.obj===o)render()}
async function aiVerdict(){const tr=S.trial;tr.aibusy=1;tr.aierr='';render();
 const prompt=`You are the judge in a mock-trial party game played by non-lawyers. Decide the verdict based ONLY on how well each side argued from the case file below. Do not guess a hidden answer; judge the arguments. Guilty requires the prosecution to have convinced you beyond a reasonable doubt.

${caseText(tr.cs)}

Prosecution: ${name(tr.pros)}. Defense: ${name(other(tr.pros))}.
Objections: the prosecution has ${tr.objs[tr.pros]} left, the defense has ${tr.objs[other(tr.pros)]} left.

Court transcript (speech-to-text, may have errors):
${txText(tr)||'(no transcript captured)'}

Judge's notes: ${tr.notes||'(none)'}

Reply with JSON only: {"verdict":"guilty" or "not guilty","why":"two or three plain sentences naming the evidence and arguments that decided it"}`;
 try{const j=await SAMPLE.json(prompt,{modelTier:'default'});tr.ai={verdict:/^not/i.test(String(j.verdict))?'not guilty':'guilty',why:String(j.why||'')}}catch(e){tr.aierr=aiErr(e)}
 tr.aibusy=0;if(S.screen==='cverdict')render()}

/* game actions shared by the host's buttons and the judge's or players' phones */
function doToggle(){const x=timer();if(!x||(S.sv&&!S.sv.res)||(S.trial&&S.trial.obj&&S.screen==='trial'))return;const p=curPh();if(p.k==='prep')return;if(x.run){x.left=Math.max(0,(x.endAt-Date.now())/1000);x.run=false}else if(x.left>0){x.endAt=Date.now()+x.left*1000;x.run=true}render()}
function doPlus(){const x=timer();if(!x||curPh().k==='prep')return;x.left+=30;if(x.run)x.endAt+=30000;x.warned=false;x.tick=0;toast('+30 seconds');render()}
function doNext(){if(S.screen==='debate'){const d=S.debate;if(d.ph>=phases(d).length-1){d.run=false;if(listening&&D)D.stop().catch(()=>{});S.verdict={red:0,blue:0};go('verdict')}else setPhase(d.ph+1)}
 else if(S.screen==='trial'){const tr=S.trial;if(tr.obj)return;const ps=cphases(tr);if(tr.ph>=ps.length-1){tr.run=false;if(listening&&D)D.stop().catch(()=>{});go('cverdict')}else setCPhase(tr.ph+1)}}
/* whoever interrupts takes the floor for their team */
function doInt(t,by){const d=S.debate;if(!d||(S.sv&&!S.sv.res)||phases(d)[d.ph].k!=='open'||!(d.ints[t]>0)||d.floor===t)return;d.ints[t]--;d.floor=t;d.floorBy=by||'';d.tx.push({ev:1,x:(by?by+' ('+name(t)+')':name(t))+' interrupts'});flash(`var(--${t})`,(by?by+' interrupts!':name(t)+' interrupts!'));cue('int');render()}
function doObject(t,by){const tr=S.trial;if(!tr||(S.sv&&!S.sv.res)||tr.obj||!(tr.objs[t]>0))return;const p=curPh();if(!p.who||tside(p.who)===t)return;tr.wasRun=tr.run;if(tr.run){tr.left=Math.max(0,(tr.endAt-Date.now())/1000);tr.run=false}const m=objMode(),now=Date.now();tr.obj={id:now.toString(36),by:t,who:by||'',m,at:now,endAt:now+OBJ_SECS*1000,tl:{s:0,o:0},hv:null};cue('int');render();if(m==='ai'&&SAMPLE)aiObjection()}
function leadVerdictVote(){const tr=S.trial;if(!party||!party.host||!tr)return null;const ld=leadId('jury');if(!ld)return null;const x=ld==='host'?party.hvote:(others().find(p=>p.peer===ld)||{presence:{}}).presence.vote;return x&&x.id===tr.id&&(x.v==='g'||x.v==='n')?x.v:null}
const bossOnPhone=()=>{if(!party||!party.host)return false;const b=clockBoss();return!!b&&b!=='host'};
/*@PARTY@*/
/*@TRIVIA@*/
/* ---------- events ---------- */
document.addEventListener('input',e=>{const t=e.target;
 if(t.dataset.cfg){const k=t.dataset.cfg;S.cfg[k]=t.type==='number'?Math.max(+t.min||0,+t.value||0):t.tagName==='SELECT'?+t.value:t.value}
 if(t.dataset.cc){const k=t.dataset.cc;S.cc[k]=Math.max(+t.min||0,+t.value||0)}
 if(t.dataset.spk)S.debate.speakers[t.dataset.spk]=t.value;
 if(t.dataset.law)S.trial.lawyers[t.dataset.law]=t.value;
 if(t.id==='notes')timer().notes=t.value;
 if(t.id==='catq'){S.q=t.value;const q=S.q.trim().toLowerCase();$('#clist').innerHTML=catRows(catMatch(q),S.cfg.cats||CATS)}});
document.addEventListener('submit',e=>{if(e.target.id!=='cform')return;e.preventDefault();
 S.pick.sel={q:$('#cq').value.trim(),a:$('#ca').value.trim(),b:$('#cb').value.trim(),cat:'Custom'};S.pick.custom=1;render()});
function updCats(){const chosen=S.cfg.cats||CATS,n=chosen.length;
 document.querySelectorAll('.crow').forEach(r=>r.setAttribute('aria-pressed',chosen.includes(r.dataset.v)));
 $('#catn').textContent=`${n} selected`;$('#catgo').disabled=n===0}
document.addEventListener('click',e=>{
 if(!actx){try{actx=new (window.AudioContext||window.webkitAudioContext)()}catch(x){}}
 const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,d=S.debate,tr=S.trial,t=b.dataset.t,v=b.dataset.v;
 switch(a){
 case'land':{const l=$('#land');l.classList.add('go-'+v);setTimeout(()=>go({l:'modes',r:'ctype',t:'tmodes'}[v]||'home'),reduce?0:430);break}
 case'goto':if(v==='home'&&listening&&D)D.stop().catch(()=>{});go(v);break;
 case'pickmode':S.cfg.mode=v;S.q='';S.cfg.cats=(S.cfg.cats||CATS).filter(c=>!SUBS[c]);S.cfg.subs={};if(!S.cfg.cats)S.cfg.cats=[...CATS];go('cats');break;
 case'cat':{const c=S.cfg.cats||[...CATS];S.cfg.cats=c.includes(v)?c.filter(x=>x!==v):[...c,v].sort((x,y)=>x.localeCompare(y));updCats();break}
 case'opensub':{S.subcat=v;const on=(S.cfg.cats||[]).includes(v),sl=subSel(v);S.subdraft=on?(sl.length?[...sl]:['*']):[];go('subs');break}
 case'suball':S.subdraft=(S.subdraft||[]).includes('*')?[]:['*'];render();break;
 case'subpick':{const c=S.subcat,cur=(S.subdraft||[]).filter(x=>x!=='*');S.subdraft=cur.includes(v)?cur.filter(x=>x!==v):SUBS[c].filter(x=>x===v||cur.includes(x));render();break}
 case'subdone':{const d=S.subdraft||[];if(!d.length)break;S.cfg.subs={...(S.cfg.subs||{}),[S.subcat]:d.includes('*')?[]:d};const c=S.cfg.cats||[...CATS];if(!c.includes(S.subcat))S.cfg.cats=[...c,S.subcat].sort((x,y)=>x.localeCompare(y));saveCfg();go('cats');break}
 case'subremove':S.cfg.subs={...(S.cfg.subs||{}),[S.subcat]:[]};S.cfg.cats=(S.cfg.cats||[...CATS]).filter(x=>x!==S.subcat);saveCfg();go('cats');break;
 case'catall':S.cfg.cats=[...CATS];updCats();break;
 case'catnone':S.cfg.cats=[];updCats();break;
 case'catgo':saveCfg();go('setup');break;
 case'judge':S.cfg.judge=v;render();break;
 case'tb':S.cfg.tb=v==='new'?'new':'replay';saveCfg();render();break;
 case'look':setLook(v);render();break;
 case'start':{const c=S.cfg;c.red=String(c.red).trim()||'Red team';c.blue=String(c.blue).trim()||'Blue team';saveCfg();S.lobbyK='debate';go('lobby');break}
 case'dgo':if(lobbyBlock()){toast(lobbyBlock());break}startDebate();break;
 case'again':startDebate();break;
 case'cgo':if(lobbyBlock()){toast(lobbyBlock());break}startCourt();break;
 case'ljoin':joinSpot(v,b.dataset.l==='1');break;
 case'rteams':randomTeams(S.screen==='tlobby'?TT.slice(0,TC().n):['red','blue']);break;
 case'lpick':S.lpick=S.lpick===v?null:v;S.lpickAt=Date.now();render();break;
 case'lqr':lobbyQR();break;
 case'pcat':S.pick.cat=v;S.pick.sel=null;S.pick.list=pickList();render();break;
 case'shuf':S.pick.sel=null;S.pick.list=pickList();render();break;
 case'psel':S.pick.sel=S.pick.list[b.dataset.i];S.pick.custom=0;render();break;
 case'startsingle':newDebate(S.pick.sel);break;
 case'assign':{const pk=picker(),tg=other(pk),o={side:{[tg]:v,[pk]:v==='a'?'b':'a'},picked:pk,first:tg};if(S.round>=2&&tbNew()){S.p3={...(S.p3||{}),[pk]:{topic:{...S.pick.sel},...o}};if(!p3Ready())toPick();render();break}newDebate(S.pick.sel,o);break}
 case'flip':if(!p3Ready()||S.p3.flip)break;S.p3.sp=spinMake(['red','blue']);S.p3.flip=S.p3.sp.w;S.p3.at=S.p3.sp.at;render();setTimeout(()=>{if(S.screen==='pick')render()},FLIP_MS+50);break;
 case'flipgo':{if(!p3Ready()||!S.p3.flip||flipSpin())break;const x=S.p3[S.p3.flip];newDebate(x.topic,{side:x.side,picked:x.picked,first:x.first});break}
 case'swap':d.side={red:d.side.blue,blue:d.side.red};render();break;
 case'swapfirst':d.first=other(d.first);d.floor=d.first;render();break;
 case'next':doNext();break;
 case'prev':if(d.ph>0)setPhase(d.ph-1);break;
 case'cprev':if(tr.ph>0)setCPhase(tr.ph-1);break;
 case'toggle':doToggle();break;
 case'plus':doPlus();break;
 case'restart':{const x=timer();x.left=curPh().secs;x.run=false;x.warned=false;x.tick=0;paint();pub();saveGame();break}
 case'int':if(hostPlays(t))doInt(t);break;
 case'setspk':d.speakers[t]=v;render();break;
 case'setlaw':tr.lawyers[t]=v;render();break;
 case'floor':if(d.floor!==t){d.floor=t;cue('turn')}d.floorBy='';render();break;
 case'mic':if(!D)break;if(listening){D.stop().catch(()=>{})}else{D.start().catch(err=>{const m=err&&err.code==='not_granted'?'Microphone access was declined, so the AI can only read your notes.':'The microphone did not start. Try again.';const x=timer();if(x){x.tx.push({ev:1,x:m});render()}})}break;
 case'vs':{if(!hostDecides())break;const dv=+v,old=S.verdict[t],o=other(t),dd=S.debate;S.verdict[t]=Math.max(0,Math.min(capNow()-Math.max(0,S.verdict[o]+dd.bonus[o])-dd.bonus[t],old+dv));if(S.verdict[t]>old)glowQ.add('v-'+t);render();break}
 case'aijudge':aiJudge();break;
 case'summ':summarize();break;
 case'lock':if(hostDecides())lock();break;
 case'undo':if(hostDecides())undoLast();break;
 case'back':go('debate');break;
  // courtroom
 case'ctype':S.ctype=v;go('csetup');break;
 case'swaproles':S.pros=other(S.pros);render();break;
 case'cjudge':S.cc.judge=v;render();break;
 case'cdec':S.cc.dec=v;normCC(S.cc);if(party&&party.host&&((!S.cc.jury&&party.role==='jury')||(v==='jury'&&party.role==='judge'))){party.role='aud';PR&&PR.presence({role:'aud'}).catch(()=>{});updPartyBtn()}if(!party&&v==='jury'&&S.hrole==='judge')S.hrole=null;saveCfg();render();break;
 case'cstart':S.cfg.red=String(S.cfg.red).trim()||'Red team';S.cfg.blue=String(S.cfg.blue).trim()||'Blue team';saveCfg();S.lobbyK='court';go('lobby');break;
 case'cnext':doNext();break;
 case'object':doObject(t);break;
 case'ovote':{const o=tr&&tr.obj;if(!o||o.res||(v!=='s'&&v!=='o'))break;if(party&&party.host&&party.role!=='jury')break;if(party&&party.host&&party.role==='jury')o.hv=v;else o.tl[v]++;render();break}
 case'oai':aiObjection();break;
 case'orule':if((!party||!party.host||party.role==='judge'||tr.obj&&tr.obj.m==='ai')&&tr&&tr.obj&&!tr.obj.res&&(v==='s'||v==='o'))objResolve(v,'');break;
 case'ocancel':if(!tr||!tr.obj||!canCancelObj(tr.obj))break;tr.obj=null;if(tr.wasRun&&tr.left>0){tr.endAt=Date.now()+tr.left*1000;tr.run=true}render();break;
 case'vote':{if(party&&party.host)break;const k=v,dv=+b.dataset.d,J=+S.cc.jurors;if(dv>0&&tr.votes.g+tr.votes.n>=J)break;tr.votes[k]=Math.max(0,tr.votes[k]+dv);if(dv>0)glowQ.add('v'+k);render();break}
 case'usepv':{const pv=phoneVotes(),J=+S.cc.jurors;tr.votes={g:Math.min(pv.g,J),n:Math.min(pv.n,Math.max(0,J-pv.g))};render();break}
 case'jurydone':{const lv=leadVerdictVote(),g=tr.votes.g>tr.votes.n||(tr.votes.g===tr.votes.n&&lv==='g');if(tr.votes.g===tr.votes.n&&lv)toast('The Lead Juror broke the tie');if(g){if(hasJudge()){tr.jv='g';render()}else rule('g')}else rule('n');break}
 case'hvote':if(party){party.hvote={id:tr.id,v};render()}break;
 case'overturn':if(!hostDecides())break;tr.over=true;rule('n');break;
 case'rule':if(!hostDecides()&&!(v==='g'&&tr.jv==='g'&&!judgeId()))break;rule(v);break;
 case'cai':aiVerdict();break;
 case'cback':tr.jv=null;go('trial');break;
 case'reveal':tr.revealed=true;S.undo=null;beep(1);render();break;
 case'svote':case'snot':{const sv=S.sv;if(!sv||sv.res||!party||!party.host||!sv.teams.includes(party.role))break;if(a==='snot'){sv.hnot=true;sv.hv=null}else if(!sv.hnot)sv.hv=v;render();break}
 case'nextcase':if(cTrials()>2)rotateLeads();newTrial();break;
 case'cfinal':go('cfinal');break;
 case'cmatch':S.cc.match=v;render();break;
 case'cbo':S.cc.match='bo';S.cc.bo=+v;render();break;
 case'cagain':startCourt();break;
 }});
const reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
$('#fs').addEventListener('click',()=>{const el=document.documentElement;try{const p=document.fullscreenElement?document.exitFullscreen():el.requestFullscreen&&el.requestFullscreen();p&&p.catch&&p.catch(()=>{})}catch(e){}});
$('#brand').addEventListener('click',()=>{if(S.screen==='home')return;if(['modes','cats','subs','setup','ctype','csetup','lobby','final','cfinal','tmodes','tsetup','tlobby','tfinal'].includes(S.screen))go('home');else $('#newg').click()});
$('#newg').addEventListener('click',()=>{const n=$('#newg');if(['modes','cats','subs','setup','ctype','csetup','lobby','final','cfinal','tmodes','tsetup','tlobby','tfinal'].includes(S.screen)){go('home');return}if(n.dataset.sure){delete n.dataset.sure;n.textContent='Home';if(listening&&D)D.stop().catch(()=>{});S={...fresh(),cfg:S.cfg,cc:S.cc};render()}else{n.dataset.sure=1;n.textContent='Tap again to leave';setTimeout(()=>{delete n.dataset.sure;n.textContent='Home'},3000)}});
$('#partyBtn').addEventListener('click',()=>{pm.open=true;if(!party)pm.view='menu';pm.err='';if(!pm.nick){try{pm.nick=localStorage.getItem('dt-nick')||''}catch(e){}}renderParty()});
$('#lookSel').addEventListener('change',e=>{setLook(e.target.value);if(S.screen==='setup')render()});
setLook(look);

function start(data){const f=fresh(),hot=data&&data.screen&&data.cc,keep=!hot&&!(savedParty&&!savedParty.host)?loadGame():null;
 S=hot?{...f,...revive(data),cfg:{...f.cfg,...data.cfg},cc:{...f.cc,...data.cc}}:keep?{...f,...keep,cfg:{...f.cfg,...keep.cfg},cc:{...f.cc,...keep.cc}}:f;
 [S.debate,S.trial].forEach(x=>{if(x&&x.run&&!(keep&&x.endAt>Date.now()))x.run=false});render();
 if(keep)toast('Picked up where you left off');
 window.claude?.hot?.snapshot?.(()=>S);
 window.claude?.use?.('dictation').then(d=>{if(!d)return;D=d;
  d.onFinal(({text})=>{const dd=timer();partial='';if(!dd||!text||(S.screen!=='debate'&&S.screen!=='trial'))return;const p=curPh();const sp=speaker();if(p.k==='prep'||p.k==='research'||p.k==='review'||!sp)return;
   const last=dd.tx[dd.tx.length-1];if(last&&!last.ev&&last.t===sp)last.x+=' '+text;else dd.tx.push({t:sp,x:text});updTx()});
  d.onPartial(({text})=>{partial=text||'';const p=$('#partial');if(p)p.textContent=partial});
  d.onState(({state})=>{listening=state==='listening';const m=$('#mic');if(m){m.classList.toggle('on',listening);$('#micl').textContent=micLabel()}});
  if(S.screen==='debate'||S.screen==='trial')render()}).catch(()=>{});
 if(STANDALONE)ROOM=makeMqRoom();else window.claude?.use?.('room').then(r=>{ROOM=r}).catch(()=>{});
 const hm=/^#party-([a-z0-9]{4})$/i.exec(location.hash||''),sp=savedParty;
 if(sp&&(!hm||hm[1].toLowerCase()===sp.code))resumeParty(sp);
 else{const m=hm;if(m){pm.open=true;pm.view='join';pm.code=m[1].toUpperCase();try{pm.nick=localStorage.getItem('dt-nick')||''}catch(e){}renderParty()}}
 window.claude?.use?.('sample').then(s=>{SAMPLE=s;if(['verdict','cverdict','trial'].includes(S.screen))render()}).catch(()=>{});
}
function updTx(){const x=$('#tx');if(x){x.innerHTML=txHtml();x.scrollTop=x.scrollHeight}const p=$('#partial');if(p)p.textContent=''}
window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data??{});
}
