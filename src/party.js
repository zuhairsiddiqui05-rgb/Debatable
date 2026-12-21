/* ---------- party (live sync across phones) ---------- */
let ROOM=null,USER=null,PR=null,party=null,FS=null,peers=[],pubTimer=null,pm={open:false,view:'menu',err:'',busy:false,code:'',nick:''},fEnd=0,fLeft=0,lastPub=0;
const ART_URL=STANDALONE?location.href.split('#')[0].split('?')[0]:'https://claude.ai/artifact/C37FjUYsAfYPzyJ7sZM83D';
const code4=()=>Array.from({length:4},()=>'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random()*31)]).join('');
const kindOf=s=>s==='lobby'?((typeof S!=='undefined'&&S&&S.lobbyK)||null):['ctype','csetup','trial','cverdict','creveal','cfinal'].includes(s)?'court':['modes','cats','subs','setup','board','pick','debate','verdict','final'].includes(s)?'debate':['tmodes','tsetup','tlobby','tdraft','tboard','tq','tmc','twg','tfinal'].includes(s)?'trivia':null;
const ROLE_IDS=['red','blue','judge','jury','aud','ta','tb','tc'];
const courtPros=f=>f&&f.k==='court'?((f.t&&f.t.pros)||f.pr||'red'):null;
const roleName=(r,f)=>{if(TT.includes(r))return tName(r,f);const P=courtPros(f);if(P&&(r==='red'||r==='blue'))return r===P?'Prosecution':'Defense';return({red:'Red team',blue:'Blue team',judge:'Judge',jury:'Jury',aud:'Audience'})[r]||''};
const LIVE=['board','pick','debate','verdict','trial','cverdict','creveal','tdraft','tboard','tq','tmc','twg'];
const locked=(role,s)=>!!role&&role!=='aud'&&LIVE.includes(s);
/* before round 1 starts (Pick for your opponent's first topic pick, the trivia category draft) the game hasn't really begun,
   so anyone still in the Audience, like a phone that just joined, can jump onto a team (Zuhair, Dec 17) */
const fJudgeCap=f=>+(f&&f.cap)||5;
/* ---------- who decides (Zuhair, Dec 18): in a party the host's screen shows the game, it doesn't score it. Only whoever holds the
   deciding seat (the judge, or the Lead Juror in a court with no judge) awards points, rules or undoes a score. The host decides only
   if it took that seat itself, or when there's no party (one device runs the whole game). ---------- */
const aiJudgeOn=()=>typeof S!=='undefined'&&S&&(kindOf(S.screen)==='court'?S.cc.judge==='ai':kindOf(S.screen)==='debate'&&S.cfg.judge==='ai');
const hostDecides=()=>!(party&&party.host)||aiJudgeOn()||clockBoss()==='host';
/* does this game need a judge right now that nobody holds? (the judge left mid-game) Then anyone in the Audience, or the host if it
   isn't on a team, can take the empty seat */
function judgeSeatOpen(){if(!party||!party.host||!S||!LIVE.includes(S.screen)||aiJudgeOn())return false;const k=kindOf(S.screen);
 if(k==='trivia'&&(!S.tg||S.tg.m==='mc'))return false;if(k==='court'&&!hasJudge())return false;return!judgeId()}
const canTakeJudge=()=>judgeSeatOpen()&&freeSeat(party.role);
const takeJudgeBtn=()=>canTakeJudge()?`<div class="jseat"><p><b>There's no judge right now.</b> Anyone in the Audience can take the seat from their phone. You can judge too, since you're not on a team.</p><button class="pri" type="button" data-pact="takejudge">I'll be the judge</button></div>`:judgeSeatOpen()?`<div class="jseat"><p><b>There's no judge right now.</b> Anyone in the Audience can take the seat from their phone.</p></div>`:'';
/* in a party the game can't start without the seats that decide it */
function lobbyBlock(){if(!party||!party.host||!S)return'';const k=S.lobbyK;if(k==='trivia')return'';
 if(k==='court'){if(S.cc.judge==='ai')return'';const jur=phoneJurors(),jd=!!judgeId();if(S.cc.jury&&!jur)return'Someone needs to join the Jury.';
  if(hasJudge()&&!jd&&!(S.cc.jury&&jur===1))return'Someone needs to take the Judge spot. You can too.';return''}
 if(S.cfg.judge==='ai')return'';return judgeId()?'':'Someone needs to take the Judge spot. You can too.'}
const preGame=(s,r)=>s==='tdraft'||((s==='pick'||s==='board')&&!(+r));
const freeSeat=r=>!r||r==='aud';
/* the spots this game has. A spot from another game (a trivia team in a debate, Red in trivia) doesn't count there */
function rolesOk(f){if(!f||!f.k)return null;if(f.k==='trivia')return[...(f.tt||TT.slice(0,2)),...(f.tm==='mc'?[]:['judge']),'aud'];return rolesFor(f).map(r=>r[0])}
const hostF=()=>({k:kindOf(S.screen),pr:S.pros,cj:!!S.cc.jury,dc:S.cc.dec,n:[name('red'),name('blue')],t:S.trial&&['trial','cverdict','creveal'].includes(S.screen)?{pros:S.trial.pros,jury:!!S.cc.jury}:null});
const roundId=f=>f.t?'t'+f.t.id:f.d?'d'+f.d.q:'';
function rolesFor(f){const N=f?f.n:['Red team','Blue team'],P=courtPros(f);
 if(P){const jury=f.t?!!f.t.jury:!!f.cj,dc=f.dc||(jury?'both':'judge');return[[P,'Prosecution','rp'],[other(P),'Defense','rd'],...(dc!=='jury'?[['judge','Judge','rj']]:[]),...(jury?[['jury','Jury','rjy']]:[]),['aud','Audience','raud']]}
 return[['red',esc(N[0]),'rr'],['blue',esc(N[1]),'rb'],...(f&&f.k==='trivia'&&f.tm==='mc'?[]:[['judge','Judge','']]),['aud','Audience','']]}
const hostRole=()=>party&&party.host?party.role:(S&&S.hrole)||null;
// In a party, teams play from their own phones. The host screen only acts for a team if the host joined that team (Zuhair, Dec 17).
const hostPlays=t=>!(party&&party.host)||hostRole()===t;
/* team leaders: one per team (Red Chief, Blue Captain, Lead Prosecutor, Lead Defense, Lead Juror); everyone else is an agent */
const hasLead=r=>r==='red'||r==='blue'||r==='jury';
const leadName=(r,f)=>{const P=courtPros(f);if(P&&(r==='red'||r==='blue'))return r===P?'Lead Prosecutor':'Lead Defense';return r==='jury'?'Lead Juror':r==='red'?'Red Chief':r==='blue'?'Blue Captain':''};
const agentName=(r,f)=>{const P=courtPros(f);if(P&&(r==='red'||r==='blue'))return r===P?'Prosecutor':'Defense Attorney';return r==='jury'?'Juror':r==='red'?'Red Agent':r==='blue'?'Blue Agent':''};
const fullRole=(r,lead,f)=>hasLead(r)?(lead?leadName(r,f):agentName(r,f)):roleName(r,f);
const teamLabel=(r,f,N)=>{const P=courtPros(f);if(P&&(r==='red'||r==='blue'))return r===P?'Prosecution Team':'Defense Team';if(r==='jury')return'Jury';return esc(N[r==='red'?0:1])};
const hostLead=()=>party&&party.host?!!party.lead:!!(S&&S.hlead);
const roster=t=>{const jd=t==='judge'?judgeId():null,ld=hasLead(t)?leadId(t):null,st=(id,n)=>ld&&ld===id?'★ '+n:n;
 const mine=(!party||party.host)&&hostRole()===t&&(t!=='judge'||!jd||jd==='host');
 return[...(mine?[party?st('host',party.nick?party.nick+' (Host)':'You (host)'):(S.hlead&&hasLead(t)?'★ You (host)':'You (host)')]:[]),...others().filter(p=>p.presence.role===t&&(t!=='judge'||p.peer===jd)).map(p=>st(p.peer,pstr(p.presence.nick,20)||'Someone'))]};
/* only one judge and one leader per team: the host keeps whoever took the seat first, and anyone else is moved back */
function seatHolder(key,c){const jt=party.jt||(party.jt={}),m=jt[key]||(jt[key]={}),now=Date.now();
 Object.keys(m).forEach(k=>{if(!c.includes(k))delete m[k]});c.forEach(k=>{if(!m[k])m[k]=now});return c.sort((a,b)=>m[a]-m[b])[0]||null}
function judgeId(){if(!party||!party.host)return null;const c=[];if(party.role==='judge')c.push('host');if(typeof S!=='undefined'&&S&&S.fj&&others().some(p=>p.peer===S.fj&&p.presence.role!=='judge'))c.push(S.fj);others().forEach(p=>{if(p.presence.role==='judge')c.push(p.peer)});return seatHolder('judge',c)}
/* leaders take turns: in games with more than 2 rounds nobody leads their team two rounds in a row.
   S.lrot holds this round's Red Chief / Blue Captain (Lead Prosecutor / Lead Defense in court); a team of one keeps its leader */
const teamIds=t=>!party||!party.host?[]:[...(party.role===t?['host']:[]),...others().filter(p=>p.presence.role===t).map(p=>p.peer)];
function leadId(t){if(!party||!party.host)return null;const r=(t==='red'||t==='blue')&&typeof S!=='undefined'&&S&&S.lrot&&LIVE.includes(S.screen)?S.lrot[t]:null;if(r&&teamIds(t).includes(r))return r;const pk=pickedLead(t);if(pk||!(t==='red'||t==='blue')||typeof S==='undefined'||!S||!LIVE.includes(S.screen)||preGame(S.screen,S.round))return pk;
 /* nobody took the lead before the game started (say the teams carried over from the last game): the first teammate leads, so the
    opening speech always has someone and the leaders still take turns */
 return teamIds(t)[0]||null}
function rotateLeads(){if(!party||!party.host)return;const rot={...(S.lrot||{})},hist=S.lhist||(S.lhist={}),msg=[];
 ['red','blue'].forEach(t=>{const cur=leadId(t),ids=teamIds(t);if(!cur||ids.length<2)return;let h=(hist[t]||[]).filter(x=>ids.includes(x));if(!h.includes(cur))h.push(cur);let nx=ids.find(x=>!h.includes(x));if(!nx){h=[cur];nx=ids.find(x=>x!==cur)}h.push(nx);hist[t]=h;rot[t]=nx;msg.push(leadName(t,hostF())+': '+nickOf(nx))});
 S.lrot=rot;if(msg.length)setTimeout(()=>toast('New leaders this round. '+msg.join(' · ')),400)}
function pickedLead(t){const c=[],rt=rtLive(),no=id=>rt&&rt.a[id]&&!rt.a[id][1];if(party.role===t&&party.lead)c.push('host');others().forEach(p=>{if(p.presence.role===t&&p.presence.lead&&!no(p.peer))c.push(p.peer)});return seatHolder('l'+t,c)}
/* ---------- random teams (Zuhair, Dec 17): the host shuffles everyone except the judge and the jury onto the teams, as evenly as
   it can. The host only joins in if it's already on a team. Phones take their new spot from the host's next update.
   In debates and court the first one dealt onto each team leads it. ---------- */
const RT_MS=10000;
const rtLive=()=>typeof S!=='undefined'&&S&&S.rt&&Date.now()-S.rt.at<RT_MS&&(S.screen==='lobby'||S.screen==='tlobby')?S.rt:null;
function randomTeams(teams){
 if(!party||!party.host){toast('Random teams needs players on phones. Tap the QR button to open a party.');return}
 const pool=[...(teams.includes(party.role)?['host']:[]),...others().filter(p=>p.presence.role!=='judge'&&p.presence.role!=='jury').map(p=>p.peer)];
 if(pool.length<2){toast('Random teams needs at least 2 players');return}
 for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}
 const T=[...teams];for(let i=T.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[T[i],T[j]]=[T[j],T[i]]}   // who gets the odd player out is random too
 const a={},led={};pool.forEach((id,i)=>{const t=T[i%T.length],L=hasLead(t)&&!led[t];if(L)led[t]=1;a[id]=[t,L?1:0]});
 if(party.jt){delete party.jt.lred;delete party.jt.lblue}
 S.rt={id:Date.now().toString(36),at:Date.now(),a};
 if(a.host){party.role=a.host[0];party.lead=!!a.host[1];PR&&PR.presence({role:party.role,lead:party.lead}).catch(()=>{});updPartyBtn()}
 toast('Teams shuffled');render();pub()}
const nickOf=id=>{if(id==='host')return hostNick();const p=others().find(x=>x.peer===id);return p?pstr(p.presence.nick,20)||'Someone':''};
/* who leads a team, as a name for the big screen ('' if nobody) */
function leadNick(t){if(!party)return S.hrole===t&&S.hlead?'The host':'';const id=leadId(t);return id?nickOf(id):''}
function leadTakenBy(t){if(!party)return null;
 if(party.host){const id=leadId(t);return id&&id!=='host'?nickOf(id)||null:null}
 const f=FS,me=myPeer(),x=f&&f.ld&&f.ld[t];if(!x||!me||x[0]===me)return null;if(x[0]!=='host'&&!peers.some(p=>p.peer===x[0]))return null;return pstr(x[1],20)||'Someone'}
const myLead=(me,f)=>f&&LIVE.includes(f.s)&&f.ld&&hasLead(me.role)?!!(f.ld[me.role]&&f.ld[me.role][0]===myPeer()):!!me.lead;
const myPeer=()=>{const p=peers.find(x=>x.isMe||x.sameTab);return p?p.peer:null};
function judgeTakenBy(){if(!party)return null;
 if(party.host){const id=judgeId();if(!id||id==='host')return null;const p=others().find(x=>x.peer===id);return p?pstr(p.presence.nick,20)||'Someone':null}
 const f=FS,me=myPeer();if(!f||!f.jd||!me||f.jd===me)return null;if(f.jd!=='host'&&!peers.some(p=>p.peer===f.jd))return null;return pstr(f.jn,20)||'Someone'}
function phoneObjRule(o){if(!party||!party.host)return null;const id=judgeId();if(!id||id==='host')return null;const p=others().find(x=>x.peer===id),r=p&&p.presence.or;return r&&typeof r==='object'&&r.id===o.id&&(r.v==='s'||r.v==='o')?r.v:null}
function rosterHtml(t,pick){if(!party||!party.host)return'';const r=roster(t);return r.length?`<span class="lab">Players</span> ${r.map(n=>pick?`<button type="button" class="chip" data-act="${pick}" data-t="${t}" data-v="${esc(n)}">${esc(n)}</button>`:`<span class="chip">${esc(n)}</span>`).join('')}`:'<span class="lab">No phones on this team yet</span>'}
function updRosters(){document.querySelectorAll('[data-roster]').forEach(el=>{el.innerHTML=rosterHtml(el.dataset.roster,el.dataset.pick||'')});
 // the leader's name on the big screen follows the rosters too (it showed "Nobody yet" after a host refresh until the next full redraw)
 document.querySelectorAll('[data-lead]').forEach(el=>{const n=leadNick(el.dataset.lead)||'Nobody yet';if(el.textContent!==n)el.textContent=n})}
const others=()=>peers.filter(p=>!p.sameTab&&p.kind==='viewer'&&!p.presence.host);
/* who's here and what they've set; repeat announcements with nothing new don't redraw anything */
const peerSig=ps=>JSON.stringify(ps.map(p=>[p.peer,!!p.sameTab,p.presence]));
const pstr=(v,n=30)=>typeof v==='string'?v.slice(0,n):'';
/* the host's name everywhere it shows: "Zuhair (Host)" (Zuhair, Dec 21). pNick is the same for any player's presence, so phones show it too */
const hostNick=()=>party&&party.host&&party.nick&&party.nick!=='Host'?party.nick+' (Host)':'The host';
const pNick=p=>{const n=pstr(p.presence.nick,20);return p.presence.host?(n&&n!=='Host'?n+' (Host)':'The host'):n||'Someone'};

function pubState(){const jd=party&&party.host?judgeId():null,jp=jd&&jd!=='host'?others().find(x=>x.peer===jd):null;const rt=party&&party.host?rtLive():null;const st={...(rt?{rt:{id:rt.id,a:rt.a}}:{}),fj:S.fj||null,sv:S.sv&&(S.screen==='debate'||S.screen==='trial')?svView():null,cb:party&&party.host?clockBoss():null,ld:(()=>{if(!party||!party.host)return null;const o={};['red','blue','jury'].forEach(t=>{const id=leadId(t);if(id)o[t]=[id,nickOf(id)]});return o})(),fb:S.debate&&S.debate.floorBy||'',jd,nj:judgeSeatOpen()?1:0,ud:S.undo&&UNDO_ON.includes(S.screen)?1:0,jn:jd==='host'?hostNick():jp?pstr(jp.presence.nick,20):'',s:S.screen,n:[name('red'),name('blue')],sc:[S.score.red,S.score.blue],m:S.cfg.mode,k:kindOf(S.screen),cap:capNow(),r:S.round};
 if(S.screen==='pick')st.pk=S.cfg.mode==='pick'?picker():null;
 if(S.screen==='pick'&&p3Ready()){const P=S.p3;st.cf={re:P.re?1:0,q:[P.red.topic.q,P.blue.topic.q],w:P.flip&&!flipSpin()?P.flip:null,sp:flipSpin(),wh:spinPub(P.sp)}}
 const d=S.debate;if(d&&(S.screen==='debate'||S.screen==='verdict')){const p=phases(d)[d.ph],left=d.run?Math.max(0,(d.endAt-Date.now())/1000):d.left;
  st.d={q:d.topic.q,c:d.topic.cat||'',val:d.value,st:[stance(d,'red'),stance(d,'blue')],k:p.k,pn:p.name,secs:p.secs,who:p.k==='prep'||p.k==='research'?null:(p.who==='floor'?d.floor:p.who),left:Math.round(left*10)/10,run:d.run,i:[d.ints.red,d.ints.blue],mi:+S.cfg.ints,sp:[leadNick('red'),leadNick('blue')]}}
 if(S.screen==='verdict'&&S.verdict){st.v=[S.verdict.red,S.verdict.blue];st.rk=S.round}
 if(st.k==='court'){st.pr=S.pros;st.cj=!!S.cc.jury;st.dc=S.cc.dec;st.cm=[S.clog.length,S.cc.match==='quick'?1:cTrials(),S.cwin?1:0]}
 if(S.screen==='final')st.w=S.log.slice(-8).map(l=>[l.q.slice(0,90),l.w]);
 const tr=S.trial;if(tr&&['trial','cverdict','creveal'].includes(S.screen)){const p=cphases(tr)[tr.ph],left=tr.run?Math.max(0,(tr.endAt-Date.now())/1000):tr.left;
  st.t={ci:CASES.indexOf(tr.cs),id:tr.id,n:tr.n,pros:tr.pros,k:p.k,pn:p.name,secs:p.secs,who:p.who?tside(p.who):null,left:Math.round(left*10)/10,run:tr.run,o:[tr.objs.red,tr.objs.blue],mo:+S.cc.objs,ob:tr.obj?(()=>{const o=tr.obj,v=o.m==='jury'?objVotes(o):null;return{id:o.id,by:o.by,m:o.m,el:Math.round((Math.min(Date.now(),o.resAt||Infinity)-o.at)/100)/10,v:v?[v.s,v.o]:null,nd:v?v.need:0,r:o.res||null,w:o.why||''}})():null,jury:!!S.cc.jury,J:+S.cc.jurors,vt:[tr.votes.g,tr.votes.n],jv:tr.jv||null,ov:!!tr.over,ru:tr.ruling||null,rev:!!tr.revealed,law:[leadNick('red'),leadNick('blue')],mc:[(tr.caseBy||{}).red||'',(tr.caseBy||{}).blue||'']}}
 trivPub(st);
 let j=JSON.stringify(st);if(j.length>3800&&st.bd){delete st.bd;j=JSON.stringify(st)}
 return st}
function pub(){if(!party||!party.host||!PR)return;lastPub=Date.now();PR.emit('state',pubState()).catch(()=>{})}

async function createParty(reuse){const nick=(reuse&&reuse.nick||pm.nick||'').trim().slice(0,20);if(!nick){pm.view='create';pm.err='Type your name so everyone knows who the host is.';pm.open=true;renderParty();return}
 if(!ROOM){pm.err=STANDALONE?'Live sync is not available right now. Check your internet connection.':'Parties are not available in this view. Open the game on claude.ai while signed in.';renderParty();return}
 pm.busy=true;pm.err='';renderParty();const code=reuse&&reuse.code||code4();if(party&&party.code===code)dropParty();
 let room=null;try{room=await ROOM.join('p-'+code);if(!reuse)await room.emit('state',{s:'home'})}catch(e){pm.busy=false;room&&room.leave&&room.leave().catch(()=>{});pm.err=e&&e.code==='not_permitted'?'Only the game\'s owner or an editor can host a party. You can still join one.':'Could not start a party. Check your connection and try again.';renderParty();return}
 dropParty();PR=room;
 party={code,host:true,nick,role:reuse?reuse.role:S.hrole||null,lead:reuse?!!reuse.lead:!!S.hlead,seen:{}};pm.busy=false;pm.view='host';if(reuse)pm.open=false;
 try{localStorage.setItem('dt-nick',nick)}catch(e){}
 PR.presence({host:true,nick,...(party.role?{role:party.role,lead:party.lead}:{})}).catch(()=>{});
 room.onPeers(ch=>{if(PR!==room||!party)return;const sig=peerSig(ch.peers);if(sig===party.psig)return;party.psig=sig;peers=[...ch.peers];pub();roleToasts();phoneEvents();if(S.screen==='lobby'||S.screen==='tlobby'){render();renderParty();updPartyBtn();return}renderParty();updPartyBtn();updRosters();
  // the judge left or someone took the empty seat: redraw, so the screen shows who decides now
  {const j=judgeId()||'';if(j!==party.hadJ){party.hadJ=j;if(LIVE.includes(S.screen))render()}}
  if(S.screen==='verdict'&&judgePoints())return;if(S.screen==='cverdict'){const jr=judgePhone();if(jr){if(jr==='n'&&S.trial.jv==='g')S.trial.over=true;rule(jr);return}render()}});
 clearInterval(pubTimer);pubTimer=setInterval(pub,2500);pub();renderParty();updPartyBtn()}

/* taps from phones: interrupt, objection, and the judge's (or Lead Juror's) clock buttons */
function clockBoss(){const jd=judgeId();if(jd)return jd;return kindOf(S.screen)==='court'&&!hasJudge()?leadId('jury'):null}
function phoneEvents(){if(!party||!party.host)return;const seen=party.seenEv||(party.seenEv={}),boss=clockBoss();
 others().forEach(p=>{['pint','pobj','plus','ptog','pnext','pundo'].forEach(k=>{const e=p.presence[k];if(!e||typeof e!=='object'||!e.id||seen[p.peer+k]===e.id)return;seen[p.peer+k]=e.id;if(Math.abs(Date.now()-(+e.at||0))>20000)return;
  const r=p.presence.role,n=pstr(p.presence.nick,20)||'Someone';
  if(k==='pundo'){if(p.peer===boss&&S.undo&&UNDO_ON.includes(S.screen))undoLast();return}
  if(k==='pint'&&S.screen==='debate'&&(r==='red'||r==='blue'))doInt(r,n);
  else if(k==='pobj'&&S.screen==='trial'&&(r==='red'||r==='blue'))doObject(r,n);
  else if(p.peer===boss&&(S.screen==='debate'||S.screen==='trial')){if(k==='plus')doPlus();else if(k==='ptog'&&r==='judge')doToggle();else if(k==='pnext'&&r==='judge')doNext()}})});trivPhone()}
function roleToasts(){if(!party||!party.host)return;const seen=party.seen||(party.seen={});const msgs=[];
 others().forEach(p=>{const r=pstr(p.presence.role,10),was=seen[p.peer];seen[p.peer]=r;if(r&&r!==was&&(!LIVE.includes(S.screen)||preGame(S.screen,S.round))){const n=pstr(p.presence.nick,20)||'Someone';msgs.push(r==='aud'?(was?`${n} moved to the Audience`:`${n} joined the Audience`):`${n} joined ${S.screen==='lobby'?lobbyLabel(r):roleName(r,hostF())}`)}});
 if(msgs.length)toast(msgs.slice(-2).join(' · '))}
async function joinParty(reuse){const code=pm.code.trim().toLowerCase().replace(/[^a-z0-9]/g,''),nick=pm.nick.trim().slice(0,20);
 if(code.length!==4){pm.err='Party codes are 4 characters.';renderParty();return}if(!nick){pm.err='Type a nickname so others know who you are.';renderParty();return}
 if(!ROOM){pm.err=STANDALONE?'Live sync is not available right now. Check your internet connection.':'Parties are not available in this view. Open the game on claude.ai while signed in, from a link the host shared with you.';renderParty();return}
 pm.busy=true;pm.err='';renderParty();if(party&&party.code===code)dropParty();
 let room;try{room=await ROOM.join('p-'+code)}catch(e){pm.busy=false;pm.err='Could not join that party. Check the code and try again.';if(reuse){pm.open=true;pm.view='join'}renderParty();return}
 dropParty();PR=room;
 party={code,host:false,nick,role:reuse&&ROLE_IDS.includes(reuse.role)?reuse.role:null,lead:!!(reuse&&reuse.lead),next:reuse&&reuse.next||null,nextLead:!!(reuse&&reuse.nextLead),vote:null};pm.busy=false;pm.open=false;FS=null;
 try{localStorage.setItem('dt-nick',nick)}catch(e){}
 PR.presence(party.role?{nick,role:party.role,lead:party.lead}:{nick}).catch(()=>{});if(reuse)toast('Back in party '+code.toUpperCase());
 room.on('state',m=>{if(PR!==room||!party||!m||!m.data||typeof m.data!=='object')return;const prev=FS;FS=m.data;phoneCues(prev,FS);
  if(prev&&LIVE.includes(prev.s)&&LIVE.includes(FS.s)&&(party.role==='red'||party.role==='blue')){const a=myLead(party,prev),b=myLead(party,FS);if(a!==b)toast(b?`You're ${leadName(party.role,FS)} this round`:`You're ${agentName(party.role,FS)} this round. Leaders take turns.`)}if(prev&&prev.s!=='verdict'&&FS.s==='verdict'&&party.jp)party.jp=null;
  let rtNow=false;if(FS.rt&&typeof FS.rt==='object'&&FS.rt.id!==party.rtSeen){party.rtSeen=FS.rt.id;const x=FS.rt.a&&FS.rt.a[myPeer()];
   if(Array.isArray(x)&&ROLE_IDS.includes(x[0])){rtNow=true;party.role=x[0];party.lead=!!x[1]&&hasLead(x[0]);party.next=null;party.late=false;party.pick=hasLead(x[0])?x[0]:null;PR.presence({role:party.role,lead:party.lead}).catch(()=>{});
    try{navigator.vibrate&&navigator.vibrate(120)}catch(e){}toast('Random teams: you\'re '+(TT.includes(x[0])?'on '+tName(x[0],FS):fullRole(x[0],party.lead,FS)))}}
  if(!party.role){party.role='aud';party.late=LIVE.includes(FS.s)&&!preGame(FS.s,FS.r);PR.presence({role:'aud'}).catch(()=>{})}
  else if(party.role==='aud'&&party.next&&FS.s==='lobby'){const P=courtPros(FS)||'red';party.role=party.next==='pros'?P:party.next==='def'?other(P):party.next;party.lead=!!party.nextLead&&hasLead(party.role);party.next=null;party.late=false;PR.presence({role:party.role,lead:party.lead}).catch(()=>{})}
  if(party.lead&&!rtNow&&leadTakenBy(party.role)){toast(leadTakenBy(party.role)+' is already '+leadName(party.role,FS));party.lead=false;PR.presence({lead:false}).catch(()=>{})}
  if(FS.fj&&FS.fj===myPeer()&&party.role==='jury'){party.role='judge';party.lead=false;PR.presence({role:'judge',lead:false}).catch(()=>{});toast("You're the only juror and there's no judge, so you're the judge now")}
  if(party.role==='judge'&&judgeTakenBy()){toast(judgeTakenBy()+' is already the judge');party.role='aud';PR.presence({role:'aud'}).catch(()=>{})}
  else if(party.role&&party.role!=='aud'&&rolesOk(FS)&&!rolesOk(FS).includes(party.role)){const was=party.role;party.role='aud';party.lead=false;party.pick=null;PR.presence({role:'aud',lead:false}).catch(()=>{});toast(FS.k==='court'&&was==='judge'&&FS.dc==='jury'?'This court has no judge, so you moved to the Audience':'This game has different teams, so pick your spot again')}
  {const o=FS.t&&FS.t.ob;if(o){const at=Date.now()-(+o.el||0)*1000;if(!party.ob||party.ob.id!==o.id||Math.abs(party.ob.at-at)>800)party.ob={id:o.id,at}}}const x=FS.t||FS.d;if(x){const l=Number(x.left)||0;if(x.run)fEnd=Date.now()+l*1000;else{fEnd=0;fLeft=l}}render()});
 room.onPeers(ch=>{if(PR!==room||!party)return;const sig=peerSig(ch.peers);if(sig===party.psig)return;party.psig=sig;peers=[...ch.peers];if(!party.host)render()});
 renderParty();updPartyBtn();render()}

/* rejoin the same party after a refresh, with the same name and role */
function resumeParty(sp,tries=0){if(party)return;if(!ROOM){if(tries<20)setTimeout(()=>resumeParty(sp,tries+1),500);return}
 if(sp.host)createParty({code:sp.code,role:sp.role,nick:sp.nick||(()=>{try{return localStorage.getItem('dt-nick')}catch(e){return''}})()||'Host'});else{pm.code=sp.code;pm.nick=sp.nick||'';if(pm.nick)joinParty(sp);else{pm.open=true;pm.view='join';renderParty()}}}
/* phones: buzz and chime when your team gets the floor, buzz when time runs out */
function phoneCues(a,b){if(!party||party.host||!a||!b)return;const x=a.d||a.t,y=b.d||b.t,me=party.role;if(!x||!y)return;
 const vib=p=>{try{navigator.vibrate&&navigator.vibrate(p)}catch(e){}};
 if((me==='red'||me==='blue')&&y.who===me&&x.who!==me&&b.s===a.s){vib(200);cue('turn');toast('Your team has the floor')}
 if(y.left===0&&x.left>0&&y.k===x.k)vib([120,80,120]);
 if(y.ob&&(!x.ob||x.ob.id!==y.ob.id)){vib([60,40,60]);cue('int')}}
/* drop the current party's connection. Each party's listeners check they still own PR, so an old party's
   updates can't leak into a new one (that's what made a player who switched parties not count as a player) */
function dropParty(){if(PR)PR.leave().catch(()=>{});PR=null;party=null;FS=null;peers=[];clearInterval(pubTimer)}
function leaveParty(){dropParty();pm={...pm,open:false,view:'menu',err:''};renderParty();updPartyBtn();render()}

function updPartyBtn(){const b=$('#partyBtn');if(!b)return;b.textContent=party?(party.host?`Party ${party.code.toUpperCase()} · ${others().length}${party.role?' · You: '+roleName(party.role,hostF()):''}`:`In party ${party.code.toUpperCase()}`):'Join / create a party';b.classList.toggle('on',!!party)}

function qrSvg(text){try{if(!window.qrcode)return'';const q=window.qrcode(0,'M');q.addData(text);q.make();return q.createSvgTag(5,2)}catch(e){return''}}
function renderParty(){const el=$('#pmodal');if(!el)return;if(!pm.open){el.innerHTML='';el._h='';return}
 let body='';
 if(party&&party.host){const url=ART_URL+'#party-'+party.code,list=others();
  body=`<h3>Party ${party.code.toUpperCase()}</h3><p class="muted" style="margin:0">Friends scan the code or open the game link and enter the code. They follow along on their phones while you run the game here.</p>
  <div class="qrbox">${qrSvg(STANDALONE?url:ART_URL)||''}<div><div class="bigcode">${party.code.toUpperCase()}</div><p class="small muted" style="margin:6px 0 0;overflow-wrap:anywhere">${esc(url)}</p><button type="button" data-pact="copy" style="margin-top:8px">Copy link</button></div></div>
  ${STANDALONE?'<div class="pwarn" style="background:#e8f8ee;border-color:#b9e8c9;color:#146c35">Scan the code with a phone camera to join. No account needed.</div>':`<div class="pwarn">Scan, open the game, tap <b>Join / create a party</b> and enter <b>${party.code.toUpperCase()}</b>. If the scan opens the Claude app instead of the game, open the link in the phone's browser. Players need a claude.ai account and access to this game.</div>`}
  <label>Your name<input id="phname" maxlength="20" autocomplete="off" value="${esc(pm.nick)}" placeholder="What should people call you?"><small class="muted">Everyone sees you as <b>${esc(hostNick())}</b>.</small></label>
  <p class="small muted" style="margin:0">${S.screen==='lobby'?'Everyone picks their spot in the lobby behind this window, you included.':'Everyone picks their spot once you finish setting up and reach the lobby, you included.'}</p>
  <h3 style="font-size:18px">In the party (${list.length})</h3>
  <div class="plist">${list.length?list.map(p=>`<div><b>${esc(pstr(p.presence.nick,20)||'Someone')}</b><span>${esc(fullRole(pstr(p.presence.role,10),leadId(p.presence.role)===p.peer,hostF())||'No role yet')}${p.guest?' · guest':''}</span></div>`).join(''):`<p class="muted small" style="margin:0">${STANDALONE?'Nobody yet. Players scan the code or open the link to join.':'Nobody yet. Players need to be signed in to claude.ai, and you need to share the game with them first (Share, top right of the game page).'}</p>`}</div>
  <div class="row"><button class="pri" type="button" data-pact="close">Back to the game</button><button type="button" data-pact="leave">End party</button></div>`}
 else if(pm.view==='create')body=`<h3>Create a party</h3><form id="pcreate" style="display:grid;gap:12px"><label>Your name<input id="pnick" maxlength="20" value="${esc(pm.nick)}" placeholder="What should people call you?"><small class="muted">Everyone will see you as "${esc((pm.nick.trim()||'Your name')+' (Host)')}".</small></label>
  <button class="pri" type="submit" ${pm.busy?'disabled':''}>${pm.busy?'Starting…':'Create party'}</button></form><button type="button" class="ghost" data-pact="menu" style="justify-self:start">← Back</button>`;
 else if(pm.view==='join')body=`<h3>Join a party</h3><form id="pjoin" style="display:grid;gap:12px"><label>Party code<input id="pcode" maxlength="4" autocomplete="off" autocapitalize="characters" value="${esc(pm.code.toUpperCase())}" style="font-size:28px;font-weight:800;letter-spacing:.2em;text-transform:uppercase"></label><label>Your nickname<input id="pnick" maxlength="20" value="${esc(pm.nick)}" placeholder="What should people call you?"></label>
  <button class="pri" type="submit" ${pm.busy?'disabled':''}>${pm.busy?'Joining…':'Join'}</button></form><button type="button" class="ghost" data-pact="menu" style="justify-self:start">← Back</button>`;
 else body=`<h3>Play together</h3><p class="muted" style="margin:0">One device hosts and runs the game. Everyone else follows along on their phone and picks a spot in the lobby.</p>
  <div class="pchoice"><button type="button" data-pact="create" ${pm.busy?'disabled':''}><b>${pm.busy?'Starting…':'Create a party'}</b><span class="muted small">Host on this device and get a code to share</span></button><button type="button" data-pact="join"><b>Join a party</b><span class="muted small">Enter a code from the host</span></button></div>
  <button type="button" class="ghost" data-pact="close" style="justify-self:start">Close</button>`;
 const inner=body+(pm.err?`<p style="color:var(--redt);margin:0">${esc(pm.err)}</p>`:'');
 /* redraw only what changed: rebuilding the whole popup replayed its fade-in and reset its scroll, which made it flash */
 if(el._h===inner)return;const box=el.querySelector('.modal>div');el._h=inner;
 if(box){const y=box.scrollTop,f=document.activeElement,fid=f&&box.contains(f)?f.id:'';const sel=f&&fid&&'selectionStart'in f?[f.selectionStart,f.selectionEnd]:null;box.innerHTML=inner;box.scrollTop=y;if(fid){const n=document.getElementById(fid);if(n){n.focus();try{sel&&n.setSelectionRange(sel[0],sel[1])}catch(e){}}}return}
 el.innerHTML=`<div class="modal" role="dialog" aria-modal="true" aria-label="Party"><div>${inner}</div></div>`}

document.addEventListener('click',e=>{const b=e.target.closest('[data-pact]');if(!b)return;const a=b.dataset.pact;
 if(a==='close'){pm.open=false;renderParty()}
 else if(a==='menu'){pm.view='menu';pm.err='';renderParty()}
 else if(a==='join'){pm.view='join';pm.err='';renderParty()}
 else if(a==='create'){pm.view='create';pm.err='';renderParty()}
 else if(a==='leave')leaveParty();
 else if(a==='copy'){try{navigator.clipboard.writeText(ART_URL+'#party-'+party.code).then(()=>{b.textContent='Copied'},()=>{b.textContent='Copy failed'})}catch(x){}}
 else if(a==='rpick'){if(!party||(!party.host&&(!FS||(FS.s!=='lobby'&&!(preGame(FS.s,FS.r)&&freeSeat(party.role))))))return;const v=b.dataset.v;party.pick=party.pick===v?null:v;party.pickAt=Date.now();if(party.host)renderParty();else render()}
 else if(a==='role'){if(!party)return;const v=b.dataset.v,L=b.dataset.l==='1'&&hasLead(v);
  if(L&&leadTakenBy(v)){toast(leadTakenBy(v)+' is already '+leadName(v,party.host?hostF():FS));return}
  if(v==='judge'&&judgeTakenBy()){toast(judgeTakenBy()+' is already the judge');return}
  if(party.host){if(locked(party.role,S.screen))return;party.role=v;party.lead=L;PR&&PR.presence({role:v,lead:L}).catch(()=>{});renderParty();updPartyBtn();updRosters();render();return}
  const pre=!!FS&&preGame(FS.s,FS.r)&&freeSeat(party.role);
  // the judge left mid-game: someone in the Audience can take the empty seat right away
  if(v==='judge'&&FS&&FS.nj&&freeSeat(party.role)&&LIVE.includes(FS.s)){party.role='judge';party.lead=false;party.next=null;party.late=false;PR&&PR.presence({role:'judge',lead:false}).catch(()=>{});toast("You're the judge now");render();return}
  if(!FS||(FS.s!=='lobby'&&!pre)){toast('Pick your spot once the host opens the lobby');render();return}
  if(locked(party.role,FS&&FS.s)){party.lockMsg=1;render();return}
  if(party.role==='aud'&&FS&&LIVE.includes(FS.s)&&!pre){const P=courtPros(FS);party.next=v==='aud'?null:P&&(v==='red'||v==='blue')?(v===P?'pros':'def'):v;party.nextLead=L;party.nextAt=roundId(FS)}else{party.role=v;party.lead=L;party.next=null;party.late=false;PR&&PR.presence({role:party.role,lead:L}).catch(()=>{})}if(!hasLead(v))party.pick=null;if(pre&&v!=='aud')toast('You joined '+fullRole(v,L,FS));render()}
 else if(a==='takejudge'){if(!party||!party.host||!canTakeJudge())return;party.role='judge';party.lead=false;PR&&PR.presence({role:'judge',lead:false}).catch(()=>{});toast("You're the judge now");updPartyBtn();render();pub()}
 else if(a==='pint'||a==='pobj'||a==='plus'||a==='ptog'||a==='pnext'||a==='pundo'){if(!party||party.host)return;const e={id:Math.random().toString(36).slice(2,9),at:Date.now()};party[a]=e;PR&&PR.presence({[a]:e}).catch(()=>{});if(a==='pint'||a==='pobj'||a==='plus')toast(a==='pint'?'You interrupted':a==='pobj'?'You objected':'Added 30 seconds')}
 else if(a==='svote'||a==='snot'){const v=FS&&FS.sv;if(!party||party.host||!v||v.r)return;if(a==='snot'){party.svn=v.id;PR&&PR.presence({snot:{id:v.id}}).catch(()=>{})}else{if(party.svn===v.id)return;party.svv={id:v.id,v:b.dataset.v};PR&&PR.presence({svote:party.svv}).catch(()=>{})}render()}
 else if(a==='vote'){if(!party||!FS||!FS.t)return;party.vote={id:FS.t.id,v:b.dataset.v};PR&&PR.presence({vote:party.vote}).catch(()=>{});render()}
 else if(a==='orule'||a==='ovote'){const o=FS&&FS.t&&FS.t.ob;if(!party||!o||o.r||(b.dataset.v!=='s'&&b.dataset.v!=='o'))return;const x={id:o.id,v:b.dataset.v};if(a==='orule'){if(party.role!=='judge'||(party.or&&party.or.id===o.id))return;party.or=x;PR&&PR.presence({or:x}).catch(()=>{})}else{if(party.role!=='jury')return;party.ov=x;PR&&PR.presence({ov:x}).catch(()=>{})}render()}
 else if(a==='jrule'){if(!party||!FS||!FS.t)return;party.jr={id:FS.t.id,v:b.dataset.v};PR&&PR.presence({jr:party.jr}).catch(()=>{});render()}
 else if(a==='jpt'||a==='jlock'){if(!party||!party.jp||party.role!=='judge')return;const J=party.jp,cap=fJudgeCap(FS);if(a==='jlock'){J.lock=true;J.lid=Math.random().toString(36).slice(2,9)}else{const t=b.dataset.t,o=J[t];J[t]=Math.max(0,Math.min(cap-J[t==='r'?'b':'r'],o+(+b.dataset.d)));if(J[t]>o)glowQ.add('fv-'+(t==='r'?'red':'blue'))}PR&&PR.presence({jp:{...J}}).catch(()=>{});render()}
 else if(a==='fleave')leaveParty()});
document.addEventListener('submit',e=>{if(e.target.id==='pcreate'){e.preventDefault();pm.nick=$('#pnick').value;createParty();return}if(e.target.id!=='pjoin')return;e.preventDefault();pm.code=$('#pcode').value;pm.nick=$('#pnick').value;joinParty()});
document.addEventListener('input',e=>{if(e.target.id==='pcode')pm.code=e.target.value;if(e.target.id==='pnick'){pm.nick=e.target.value;if(pm.view==='create'){const s=e.target.nextElementSibling;if(s)s.textContent=`Everyone will see you as "${(pm.nick.trim()||'Your name')+' (Host)'}".`}}
 // the host renames themselves from the party popup: phones get the new name with the next update; a blank box keeps the last name
 if(e.target.id==='phname'&&party&&party.host){pm.nick=e.target.value;const n=pm.nick.trim().slice(0,20);if(!n)return;party.nick=n;try{localStorage.setItem('dt-nick',n)}catch(x){}PR&&PR.presence({nick:n}).catch(()=>{});const s=e.target.nextElementSibling;if(s)s.innerHTML='Everyone sees you as <b>'+esc(hostNick())+'</b>.';updRosters();saveParty();pub()}});

/* phone votes seen by the host */
function phoneVotes(){const tr=S.trial;const v={g:0,n:0};if(!party||!party.host||!tr)return v;if(party.role==='jury'&&party.hvote&&party.hvote.id===tr.id)v[party.hvote.v]++;others().forEach(p=>{const x=p.presence.vote;if(x&&typeof x==='object'&&x.id===tr.id&&(x.v==='g'||x.v==='n'))v[x.v]++});return v}

const phoneJurors=()=>party&&party.host?others().filter(p=>p.presence.role==='jury').length+(party.role==='jury'?1:0):0;
function judgePhone(){const tr=S.trial;if(!party||!party.host||!tr||!(tr.jv==='g'||!S.cc.jury))return null;const jd=judgeId();const p=others().find(p=>p.peer===jd&&p.presence.role==='judge'&&p.presence.jr&&p.presence.jr.id===tr.id&&(p.presence.jr.v==='g'||p.presence.jr.v==='n')&&JSON.stringify(p.presence.jr)!==tr.skipJr);return p?p.presence.jr.v:null}

function judgePoints(){const v=S.verdict,d=S.debate;if(!party||!party.host||!v||!d)return false;const jd=judgeId();const p=others().find(p=>p.peer===jd&&p.presence.role==='judge'&&p.presence.jp&&p.presence.jp.k===S.round+':'+d.topic.q);if(!p)return false;const j=p.presence.jp,cap=capNow();
 let ch=false;const fc=fitCap(Math.round(+j.r||0),Math.round(+j.b||0),cap);['red','blue'].forEach((t,i)=>{const n=fc[i];if(n!==v[t]){if(n>v[t])glowQ.add('v-'+t);v[t]=n;ch=true}});
 if(j.lock&&(j.lid||j.k)!==party.lastLock){party.lastLock=j.lid||j.k;lock();return true}  // each lock tap has its own id, so locking again after an undo counts
 if(ch)render();return false}

/* ---------- role chooser: pick a team first, then leader or agent ---------- */
function roleChooser(RF,f,N,o){const at='pact',tk=k=>k==='judge'&&o.cur!==k&&judgeTakenBy();
 const items=RF.map(([k,l,c])=>{const on=o.cur===k,team=hasLead(k),t=tk(k);
  return`<button type="button" class="${c}${t?' taken':''}${team&&o.pick===k?' open':''}" data-${at}="${team?'rpick':'role'}" data-v="${k}" aria-pressed="${on}"${team?` aria-expanded="${o.pick===k}"`:''} ${o.lk&&!on?'disabled':''}>${team?teamLabel(k,f,N):l}${on?(o.next&&k!=='aud'?' · next game':' ✓'):t?' · taken':''}</button>`});
 const wrap=x=>`<div class="froles${o.lk?' locked':''}${o.court?' court':''}" role="group" aria-label="Pick your team">${x.join('')}</div>`;
 const k=o.lk?null:o.pick;if(!k||!hasLead(k))return wrap(items);const lt=leadTakenBy(k),onL=o.cur===k&&o.lead,onA=o.cur===k&&!o.lead,dis=o.lk&&o.cur!==k;
 const ln=leadName(k,f),an=agentName(k,f),court=!!courtPros(f);
 const lsub=lt&&!onL?'Taken by '+esc(lt):k==='jury'?'Speaks for the jury':court?'Gives the opening statement':f&&f.k==='trivia'?(f.tm==='mc'?'Locks in your team\'s answers':'Leads the team'):'Gives the opening speech';
 const asub=k==='jury'?'Votes with the jury':court?'Can object during the other side\'s case':f&&f.k==='trivia'?(f.tm==='jbuzz'?'Can buzz in':'Plays for the team'):'Can interrupt in the open round';
 const sub=`<div class="subpick ${k==='jury'?'sj':court?(k===courtPros(f)?'sp':'sd'):'s'+k}${o.anim?' anim':''}" role="group" aria-label="${esc(teamLabel(k,f,N))}"><button type="button" data-${at}="role" data-v="${k}" data-l="1" aria-pressed="${onL}" ${(lt&&!onL)||dis||(o.lk&&!onL)?'disabled':''}><b>${ln}${onL?' ✓':''}</b><span>${lsub}</span></button><button type="button" data-${at}="role" data-v="${k}" data-l="0" aria-pressed="${onA}" ${dis||(o.lk&&!onA)?'disabled':''}><b>${an}${onA?' ✓':''}</b><span>${asub}</span></button></div>`;const ix=RF.findIndex(r=>r[0]===k);items.splice(Math.min(items.length,(ix|1)+1),0,sub);return wrap(items)}
/* ---------- "who starts" vote: each team picks who opens the open round (debates) or makes the case (court) ---------- */
const SV_SECS=15,SV_SHOW=2400;
function svMembers(t){const m=[];if(!party||!party.host)return m;if(party.role===t)m.push(['host',hostNick()]);others().forEach(p=>{if(p.presence.role===t)m.push([p.peer,pstr(p.presence.nick,20)||'Someone'])});return m}
function startVote(teams,kind){const v=S.sv;if(v&&!v.res)return;S.sv=null;if(!party||!party.host)return;const now=Date.now(),auto={},T=[];
 teams.forEach(t=>{const m=svMembers(t);if(m.length>1)T.push(t);else if(m.length===1)auto[t]=m[0][1]});
 svApply(kind,auto);if(!T.length)return;S.sv={id:now.toString(36),k:kind,teams:T,at:now,endAt:now+SV_SECS*1000,hv:null,hnot:false,res:null}}
function svTally(sv,t){const m=svMembers(t),out=new Set(),vote={};
 m.forEach(([id])=>{if(id==='host'){if(sv.hnot)out.add(id);else if(sv.hv)vote[id]=sv.hv;return}const p=others().find(x=>x.peer===id),pr=p&&p.presence;if(!pr)return;if(pr.snot&&pr.snot.id===sv.id)out.add(id);else if(pr.svote&&pr.svote.id===sv.id)vote[id]=pr.svote.v});
 const cand=m.filter(([id])=>!out.has(id)),ok=new Set(cand.map(c=>c[0])),n={};cand.forEach(([id])=>n[id]=0);
 Object.entries(vote).forEach(([who,v])=>{if(!out.has(who)&&ok.has(v))n[v]++});
 const done=m.every(([id])=>out.has(id)||vote[id]!==undefined);
 return{t,m,cand:cand.map(([id,nk])=>[id,nk,n[id]]),done,voted:Object.keys(vote).filter(k=>!out.has(k)).length,need:m.length-out.size}}
function svPick(T){const pool=T.cand.length?T.cand:T.m.map(([id,nk])=>[id,nk,0]);if(!pool.length)return'';const top=Math.max(...pool.map(c=>c[2]||0)),tied=pool.filter(c=>(c[2]||0)===top);return tied[Math.floor(Math.random()*tied.length)][1]}
function svApply(kind,res){if(kind==='open'&&S.debate){const d=S.debate,n=res[d.first];if(n){d.floorBy=n;d.tx.push({ev:1,x:n+' starts the open round for '+name(d.first)})}}
 else if(kind==='case'&&S.trial){const tr=S.trial;tr.caseBy={...(tr.caseBy||{}),...res};Object.entries(res).forEach(([t,n])=>tr.tx.push({ev:1,x:n+' makes the case for the '+rname(t)}))}}
setInterval(()=>{const sv=S&&S.sv;if(!sv||!party||!party.host)return;const now=Date.now();
 if(sv.res){if(now-sv.resAt>=SV_SHOW){S.sv=null;render()}return}
 const T=sv.teams.map(t=>svTally(sv,t)),k=JSON.stringify(T.map(x=>[x.cand,x.voted]));
 if(T.every(x=>x.done)||now>=sv.endAt){const res={},why={};T.forEach(x=>{const top=Math.max(0,...x.cand.map(c=>c[2])),tied=x.cand.filter(c=>c[2]===top);res[x.t]=svPick(x);why[x.t]=!x.cand.length?'nobody volunteered, so a random pick':top===0?'no votes, so a random pick':tied.length>1?'a tie, so a random pick':top+' vote'+(top>1?'s':'')});sv.res=res;sv.why=why;sv.resAt=now;svApply(sv.k,res);cue('turn');render();return}
 if(k!==sv.lastK){sv.lastK=k;render()}},250);
/* the popup, drawn the same way on the host's screen and on phones. v = {k,el,teams:[{t,c:[[id,nick,votes]],n,need}],r,w} */
function svPopHtml(v,f,me){const court=v.k==='case',el=Math.max(0,Math.min(SV_SECS,v.el||0));
 const tl=t=>court?(t===courtPros(f)?'Prosecution':'Defense'):esc(t==='red'?f.n[0]:f.n[1]);
 const tc=t=>court?ccol(t,courtPros(f)):tcol(t);
 const title=court?'Who makes the case?':'Who starts the open round?';
 const cols=v.teams.map(T=>{const mine=me.team===T.t,out=mine&&me.out,res=v.r&&v.r[T.t];
  const list=res?`<div class="svwin" style="color:${tc(T.t)}">${esc(res)}</div><p class="objsmall" style="color:var(--mut)">${esc((v.w||{})[T.t]||'')}</p>`:
   `${T.c.length?T.c.map(([id,nk,n])=>mine&&!out?`<button type="button" class="svc" data-${me.at}="svote" data-v="${esc(id)}" aria-pressed="${me.voted===id}"><span>${esc(nk)}${id===me.id?' (you)':''}</span><b>${n}</b></button>`:`<div class="svc"><span>${esc(nk)}</span><b>${n}</b></div>`).join(''):'<p class="objsmall" style="color:var(--mut)">Nobody has volunteered yet.</p>'}
   ${mine?(out?`<p class="svout">🙅 You're out of this vote.</p>`:`<button type="button" class="svnot" data-${me.at}="snot"><span aria-hidden="true">🙅</span> Not Me</button>`):''}<p class="objsmall" style="color:var(--mut)">${T.n} of ${T.need} voted</p>`;
  return`<div class="svteam"><h4 style="color:${tc(T.t)}">${tl(T.t)}${mine?' · your team':''}</h4>${list}</div>`}).join('');
 return`<div class="objpop svpop" role="alertdialog" aria-modal="true" aria-label="${title}"><div class="svcard"><h3>${title}</h3><p class="muted" style="margin:0">${court?'Each side votes on who makes their case.':'Vote for who starts. After that, whoever interrupts takes the floor.'}${v.r?'':' Tap Not Me to sit this one out.'}</p><div class="svcols">${cols}</div></div>
 <div class="objbot">${v.r?'':`<p class="objwho">${v.teams.length>1?'The teams are voting':tl(v.teams[0].t)+' is voting'}</p><div class="objbar"><i style="animation-duration:${SV_SECS}s;animation-delay:-${el.toFixed(2)}s"></i></div>`}</div></div>`}
function svView(){const sv=S.sv;return{id:sv.id,k:sv.k,el:Math.round((Math.min(Date.now(),sv.resAt||Infinity)-sv.at)/100)/10,teams:sv.teams.map(t=>{const x=svTally(sv,t);return{t,c:x.cand,n:x.voted,need:x.need}}),r:sv.res||null,w:sv.why||null}}
function svHostPop(){if(!S.sv||(S.screen!=='debate'&&S.screen!=='trial'))return'';return svPopHtml(svView(),hostF(),{id:'host',team:party&&party.role,voted:S.sv.hv,out:S.sv.hnot,at:'act'})}
/* ---------- follower view ---------- */
function fObjPop(t,me){const o=t.ob,by=o.by===t.pros?'Prosecution':'Defense',el=party.ob&&party.ob.id===o.id?(Date.now()-party.ob.at)/1000:+o.el||0;let body='';
 const v=o.v?{s:+o.v[0]||0,o:+o.v[1]||0}:null;
 if(o.m==='jury'){const mv=me.ov&&me.ov.id===o.id?me.ov.v:null;body=(v?objTally(v,+o.nd||1):'')+(me.role==='jury'?`<p class="objsmall">You're on the jury. Cast your vote:</p>${objBtns('ovote',mv,'pact')}`:'')}
 else if(o.m==='judge'&&me.role==='judge'&&FS.jd===myPeer()){const mr=me.or&&me.or.id===o.id?me.or.v:null;body=mr?`<p class="objsmall">You ruled. Waiting for the host's screen…</p>`:`<p class="objsmall">You're the judge. Make your ruling:</p>${objBtns('orule',null,'pact')}`}
 return objPopHtml({by,col:ccol(o.by,t.pros),m:o.m,el,res:o.r,why:o.w,body})}
function fclockTxt(){const l=fEnd?Math.max(0,(fEnd-Date.now())/1000):fLeft,s=Math.ceil(l);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
const fcls=()=>{const s=Math.ceil(fEnd?Math.max(0,(fEnd-Date.now())/1000):fLeft);return s===0?'zero':s<=10?'urg':''};
setInterval(()=>{const c=$('#fclock');if(c&&fEnd){c.textContent=fclockTxt();c.classList.toggle('urg',fcls()==='urg');c.classList.toggle('zero',fcls()==='zero')}},250);
function vFollow(){const f=FS,me=party,N=f?f.n:['Red team','Blue team'],nm=t=>esc(courtPros(f)&&(t==='red'||t==='blue')?roleName(t,f):t==='red'?N[0]:N[1]);
 const head=`<div class="fhead"><div><small>Party</small><b>${me.code.toUpperCase()}</b></div><div><small>You</small><b>${esc(me.nick)}</b></div><div><small>Role</small><b>${esc(fullRole(me.role,myLead(me,f),f)||'None yet')}</b></div><button type="button" data-pact="fleave">Leave</button></div>`+(f&&f.nj&&freeSeat(me.role)&&LIVE.includes(f.s)?`<div class="jseat"><p><b>There's no judge right now.</b> Want to judge the rest of this game?</p><button class="pri" type="button" data-pact="role" data-v="judge">I'll be the judge</button></div>`:'')+(f&&f.ud&&f.cb&&f.cb===myPeer()?`<div class="jseat"><p>${f.k==='court'?'Ruling':'Points'} locked in. Made a mistake?</p><button type="button" data-pact="pundo">↶ Undo</button></div>`:'');
 if(!f)return head+`<div class="wrap fwait"><h2>Waiting for the host</h2><p class="muted">You're in. The game will appear here as soon as the host's screen sends an update.</p></div>`;
 {const tf=trivFollowAll(f,me,head);if(tf!==null)return tf}
 const RF=rolesFor(f),court=!!courtPros(f);
 const pre=preGame(f.s,f.r)&&freeSeat(me.role),waiting=me.role==='aud'&&LIVE.includes(f.s)&&!pre,CP=courtPros(f),nxt=waiting&&me.next?(me.next==='pros'?CP:me.next==='def'?other(CP):me.next):null,nl=nxt?(hasLead(nxt)?fullRole(nxt,me.nextLead,f):(RF.find(r=>r[0]===nxt)||[])[1]):'';
 const audNote=me.role==='aud'?`<div class="faud">${waiting?(nxt?`<b>You're in the Audience for this round.</b> You'll join as <b>${nl}</b> when the next game starts. Tap Audience to stay watching.`:`<b>You're in the Audience${me.late?' because the game had already started':''}.</b> Follow along below, and tap a role to join the next game.`):`<b>You're in the Audience.</b> Tap a spot to join the game.`}</div>`:'';
 const lk=locked(me.role,f.s),lockNote=lk?`<p class="small muted" style="margin:0 0 8px">🔒 You're locked in on <b>${esc(roleName(me.role,f))}</b> until this game ends.${hasLead(me.role)&&me.role!=='jury'&&f.ld?` This round you're <b>${esc(fullRole(me.role,myLead(me,f),f))}</b>. Leaders take turns each round.`:''}</p>`:'';
 if(me.pick===undefined)me.pick=hasLead(me.role)?me.role:null;if(me.pick&&!RF.some(r=>r[0]===me.pick))me.pick=null;
 const inLobby=f.s==='lobby',live=LIVE.includes(f.s);
 const roles=pre?`<div class="faud"><b>The game hasn't started yet.</b> Pick a team to jump in.</div>${roleChooser(RF,f,N,{cur:'aud',lead:false,next:false,lk:false,pick:me.pick,anim:Date.now()-(me.pickAt||0)<500,court})}`:!inLobby?(live?(lk?lockNote:me.role==='aud'?`<div class="faud"><b>You're in the Audience${me.late?' because the game had already started':''}.</b> Follow along below. You can pick a spot when the host opens the lobby for the next game.</div>`:''):`<div class="faud fwaitrole">${f.s==='final'||f.s==='cfinal'?'<b>Game over.</b> You\'ll pick your spot for the next game when the host opens the lobby.':'<b>Hang tight.</b> The host is still setting up. You\'ll pick your spot as soon as the host opens the lobby.'}${me.role&&me.role!=='aud'?` For now you're down as <b>${esc(fullRole(me.role,me.lead,f))}</b>.`:''}</div>`):`${audNote}${lockNote}${roleChooser(RF,f,N,{cur:waiting?(nxt||'aud'):me.role,lead:waiting?me.nextLead:me.lead,next:waiting&&!!nxt,lk,pick:me.pick,anim:Date.now()-(me.pickAt||0)<500,court})}`;
 const CPf=courtPros(f),score=CPf?`<div class="fscore">${[CPf,other(CPf)].map(t=>`<span class="${t===CPf?'cp':'cd'}">${t===CPf?'Prosecution':'Defense'} <b>${fmt(+f.sc[t==='red'?0:1]||0)}</b></span>`).join('')}</div>`:`<div class="fscore"><span class="r">${nm('red')} <b>${fmt(+f.sc[0]||0)}</b></span><span class="b">${nm('blue')} <b>${fmt(+f.sc[1]||0)}</b></span></div>`;
 const myTeam=me.role==='red'||me.role==='blue'?me.role:null;
 const mates=myTeam?peers.filter(p=>!p.sameTab&&p.presence.role===myTeam).map(p=>esc(pNick(p))):[];
 const teamLine=myTeam?`<p class="small" style="margin:0;color:${court?ccol(myTeam,courtPros(f)):tcol(myTeam)};font-weight:700">You're on ${court?'the '+roleName(myTeam,f):nm(myTeam)}${mates.length?' with '+mates.join(', '):''}.</p>`:'';
 let body='';
 const boss=!!f.cb&&f.cb===myPeer(),bj=boss&&me.role==='judge';
 const ctl=x=>{if(f.s!=='debate'&&f.s!=='trial')return'';const b=[];if(bj)b.push(`<button type="button" class="pri" data-pact="${x.k==='prep'?'pnext':'ptog'}">${x.k==='prep'?'Start':x.run?'Pause':'Start the clock'}</button>`);if(boss&&x.k!=='prep')b.push('<button type="button" data-pact="plus">+30s</button>');if(bj&&x.k!=='prep')b.push('<button type="button" data-pact="pnext">Next phase</button>');return b.length?`<div class="fctl">${b.join('')}</div><p class="muted small" style="margin:0">${bj?"You're the judge, so you run the clock.":"There's no judge, so the Lead Juror can add time."}</p>`:''};
 const clock=(x)=>`<div class="fmid"><div class="muted small" style="font-weight:700">${esc(x.pn)}</div><div class="who" style="color:${x.who?tcol(x.who):'var(--ink)'}">${x.who?nm(x.who)+(x.who===myTeam?' (your team)':'')+(f.s==='debate'&&x.k==='open'&&f.fb?' · '+esc(pstr(f.fb,20)):''):x.k==='prep'?'Getting ready':'Everyone prepares'}</div>${x.k==='prep'?'':`<div class="clock ${fcls()}" id="fclock">${fclockTxt()}</div><div class="muted small">${x.run?'Clock running':'Clock paused'}</div>`}${ctl(x)}</div>`;
 switch(f.s){
 case'pick':body=f.cf?`<h2 class="ftitle">Tiebreaker spin</h2>${f.cf.wh?`<div class="tdspin sm">${wheelHTML(['var(--red)','var(--blue)'],[N[0],N[1]],f.cf.wh,spinLocal(f.cf.wh,1))}</div>`:''}<p class="muted">${f.cf.wh&&spinLocal(f.cf.wh)?'Spinning…':f.cf.w?`It landed on ${nm(f.cf.w)}. You'll debate ${f.cf.re?`topic ${f.cf.w==='red'?1:2} again`:`${nm(f.cf.w)}'s pick`}.`:f.cf.sp?'Spinning…':'Both teams picked. The host is about to spin the wheel.'}</p><div class="flipgrid fphone">${['red','blue'].map((t,i)=>`<div class="fcard ${t}${f.cf.w?(f.cf.w===t?' win':' lose'):''}"><small>${f.cf.re?`Topic ${i+1}, picked by ${nm(t)}`:`${nm(t)}'s pick`}</small><h3>${esc(pstr(f.cf.q[i],160))}</h3></div>`).join('')}</div>`:`<h2 class="ftitle">${f.pk?nm(f.pk)+' is choosing a topic':'The host is choosing a topic'}</h2><p class="muted">${+f.r>=2&&f.m==='pick'?'Tiebreaker: both teams pick a new topic, then a 50/50 spin decides.':`Topic ${Math.min((+f.r||0)+1,3)} of 3.`}</p>`;break;
 case'debate':case'verdict':{const d=f.d;if(!d)break;body=`<p class="muted small" style="margin:0;font-weight:700">${esc(d.c)}${d.val?' · '+esc(String(d.val))+' points':''}</p><h2 class="ftitle">${esc(d.q)}</h2>${f.s==='debate'?(()=>{if(!myTeam||d.k!=='open')return'';const left=+d.i[myTeam==='red'?0:1]||0;if(d.who===myTeam)return`<p class="fnote">${f.fb===me.nick?'You have the floor.':'Your team has the floor.'}</p>`;return`<button type="button" class="fbig int" data-pact="pint" ${left?'':'disabled'}>${left?'Interrupt':'No interruptions left'}</button><p class="muted small" style="margin:0;text-align:center">Whoever interrupts takes the floor.</p>`})():''}
  <div class="fsides">${['red','blue'].map((t,i)=>`<div class="half ${t} ${d.who===t&&f.s==='debate'?'live':''}"><div class="tn">${nm(t)}${myTeam===t?' · your team':''}</div><div class="st" style="font-size:20px">${esc(d.st[i])}</div><div class="small">${leadName(t,f)}: <b>${esc(pstr(d.sp[i])||'Nobody yet')}</b></div>${d.k==='open'?`<div class="small">Interruptions left: <b>${+d.i[i]||0}</b></div>`:''}</div>`).join('')}</div>
  ${f.s==='debate'?clock(d):me.role==='judge'&&f.v?(()=>{const k=f.rk+':'+d.q,cap=fJudgeCap(f);if(!me.jp||me.jp.k!==k)me.jp={k,r:+f.v[0]||0,b:+f.v[1]||0,lock:false};const J=me.jp;return`<div class="fmid"><div class="who">You're the judge. Give points.</div><p class="muted small" style="margin:0">${cap} point${cap===1?'':'s'} to split between both teams · ${Math.max(0,cap-J.r-J.b)} left.</p><div class="fjudge">${['red','blue'].map((t,i)=>`<div class="${t}"><b>${nm(t)}</b><div class="step"><button type="button" data-pact="jpt" data-t="${i?'b':'r'}" data-d="-1" aria-label="Lower">−</button><b data-g="fv-${t}">${i?J.b:J.r}</b><button type="button" data-pact="jpt" data-t="${i?'b':'r'}" data-d="1" aria-label="Raise" ${J.r+J.b>=cap?'disabled':''}>+</button></div></div>`).join('')}</div><button class="pri go" type="button" data-pact="jlock" ${J.lock?'disabled':''}>${J.lock?'Points locked in':'Lock in points'}</button></div>`})():`<div class="fmid"><div class="who">The judge is scoring</div>${f.v?`<div class="fscore" style="margin:0"><span class="r">${nm('red')} <b data-g="fv-red">${+f.v[0]||0}</b></span><span class="b">${nm('blue')} <b>${+f.v[1]||0}</b></span></div><p class="muted small">${fJudgeCap(f)} point${fJudgeCap(f)===1?'':'s'} to split</p>`:''}</div>`}`;break}
 case'cfinal':{const P=f.pr||'red',sc=x=>+f.sc[x==='red'?0:1]||0,w=sc(P)===sc(other(P))?null:sc(P)>sc(other(P))?P:other(P);body=`<div class="crown" style="color:${w?ccol(w,P):'var(--ink)'}">${w?(w===P?'Prosecution':'Defense')+' wins the game':'Game over'}</div><div class="big-score"><div class="cpros">Prosecution<b>${sc(P)}</b></div><div class="cdef">Defense<b>${sc(other(P))}</b></div></div>`;break}
 case'final':{const w=f.sc[0]===f.sc[1]?null:f.sc[0]>f.sc[1]?'red':'blue';body=`<div class="crown" style="color:${w?tcol(w):'var(--ink)'}">${w?nm(w)+' wins':'It\'s a tie'}</div>${(f.w||[]).map(l=>`<div class="loglist" style="margin:6px 0"><div><span>${esc(l[0])}</span><span class="tag ${l[1]==='red'||l[1]==='blue'?l[1]:'tie'}">${l[1]==='tie'?'Tie':nm(l[1])}</span></div></div>`).join('')}`;break}
 case'trial':case'cverdict':case'creveal':{const t=f.t,cs=CASES[t&&t.ci];if(!t||!cs)break;const P=t.pros,Df=other(P);
  const objs=`<div class="fsides">${[P,Df].map(x=>`<div class="half ${x===P?'pros':'def'} ${t.who===x&&f.s==='trial'?'live':''}"><span class="role">${x===P?'Prosecution':'Defense'}</span>${myTeam===x?'<div class="tn">Your side</div>':''}<div class="small">${x===P?'Lead Prosecutor':'Lead Defense'}: <b>${esc(pstr((t.law||[])[x==='red'?0:1])||'Nobody yet')}</b></div>${(t.mc||[])[x==='red'?0:1]?`<div class="small">Making the case: <b>${esc(pstr(t.mc[x==='red'?0:1]))}</b></div>`:''}<div class="small">Objections left: <b>${+t.o[x==='red'?0:1]||0}</b></div></div>`).join('')}</div>`;
  const myObj=myTeam&&f.s==='trial'&&t.who&&t.who!==myTeam&&!t.ob?(()=>{const left=+t.o[myTeam==='red'?0:1]||0;return`<button type="button" class="fbig obj" data-pact="pobj" ${left?'':'disabled'}>${left?'Objection!':'No objections left'}</button>`})():'';
  const cm=f.cm||[0,1,0],prog=cm[1]>1?`Trial ${t.n||cm[0]+1}, best of ${cm[1]} · `:'Quick Match · ';
  if(f.s==='trial')body=`<p class="muted small" style="margin:0;font-weight:700">${prog}${esc(ctTag(cs))}</p><h2 class="ftitle">${esc(cs.title)}</h2>${myObj}${objs}${clock(t)}${caseFile(cs)}${t.ob?fObjPop(t,me):''}`;
  else if(f.s==='cverdict'){const mv=party.vote&&party.vote.id===t.id?party.vote.v:null;const mj=party.jr&&party.jr.id===t.id?party.jr.v:null;body=`<h2 class="ftitle">Is ${esc(cs.defendant.split(',')[0])} guilty?</h2>${t.jv==='g'?`<div class="stamp g">Jury: Guilty</div>${me.role==='judge'?`<p class="muted">You're the judge. You can uphold the jury's guilty verdict or overturn it to not guilty.</p><div class="gv"><button class="g" type="button" data-pact="jrule" data-v="g" aria-pressed="${mj==='g'}">Uphold: Guilty${mj==='g'?' ✓':''}</button><button class="n" type="button" data-pact="jrule" data-v="n" aria-pressed="${mj==='n'}">Overturn: Not guilty${mj==='n'?' ✓':''}</button></div>`:'<p class="muted">The jury says guilty. The judge is deciding whether to uphold it or overturn it.</p>'}`:t.jury?(me.role==='jury'?`<p class="muted">You're on the jury. Cast your vote:</p><div class="gv"><button class="g" type="button" data-pact="vote" data-v="g" aria-pressed="${mv==='g'}">Guilty${mv==='g'?' ✓':''}</button><button class="n" type="button" data-pact="vote" data-v="n" aria-pressed="${mv==='n'}">Not guilty${mv==='n'?' ✓':''}</button></div><p class="muted small">You can change your vote until the verdict is read.</p>`:`<p class="muted">The jury is voting${me.role==='judge'?'. If they say guilty, you can overturn it':''}.</p>`):me.role==='judge'&&f.jd===myPeer()?`<p class="muted">You're the judge. What's your verdict?</p><div class="gv"><button class="g" type="button" data-pact="jrule" data-v="g" aria-pressed="${mj==='g'}">Guilty${mj==='g'?' ✓':''}</button><button class="n" type="button" data-pact="jrule" data-v="n" aria-pressed="${mj==='n'}">Not guilty${mj==='n'?' ✓':''}</button></div>`:`<p class="muted">The judge is deciding the verdict.</p>`}${caseFile(cs)}`}
  else body=`<div style="text-align:center">${t.ru?`<div class="stamp ${t.ru==='g'?'g':'n'}">${t.ru==='g'?'Guilty':'Not guilty'}</div>`:''}${t.ov?'<p class="muted">The judge overturned the jury\'s guilty verdict.</p>':''}</div>${t.rev?`<div class="truth"><small>What really happened</small><h3>${esc(cs.truth.head)}</h3><p>${esc(cs.truth.story)}</p></div>`:'<p class="muted" style="text-align:center">Waiting for the host to reveal what really happened…</p>'}`;
  break}
 case'lobby':{const all=[...peers.filter(p=>!p.sameTab).map(p=>[pstr(p.presence.role,10),pNick(p)]),[me.role,me.nick+' (you)']];
  body=`<h2 class="ftitle">Pre-game lobby</h2><p class="muted">Tap a spot above to join it. The host starts the game when everyone's set.</p><div class="flobby">${RF.map(([k,l,c])=>{const ns=all.filter(x=>x[0]===k).map(x=>x[1]);return`<div class="${c}"><b>${l}</b><span>${ns.length?ns.map(n=>esc(n)).join(', '):'Nobody yet'}</span></div>`}).join('')}</div>`;break}
 case'ctype':case'csetup':body=`<h2 class="ftitle">The host is setting up a court case</h2><p class="muted">You'll pick your spot in the lobby.</p>`;break;
 case'modes':case'cats':case'subs':case'setup':body=`<h2 class="ftitle">The host is setting up a debate</h2><p class="muted">You'll pick your spot in the lobby.</p>`;break;
 default:body=`<h2 class="ftitle">The host is choosing a game</h2><p class="muted">You'll pick your spot once the host sets up a game and opens the lobby.</p>`}
 return head+`<div class="wrap fbody">${score}${roles}${teamLine}${body}</div>${f.sv&&(f.s==='debate'||f.s==='trial')?svPopHtml(f.sv,f,{id:myPeer(),team:me.role,voted:me.svv&&me.svv.id===f.sv.id?me.svv.v:null,out:me.svn===f.sv.id,at:'pact'}):''}`}
