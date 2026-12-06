/* KOL Approval Board — หน้าเว็บ (GitHub Pages) · หลังบ้าน = Google Apps Script (server.js) */
(function(){
const TIERS=[
  {k:"mega", n:"Mega", d:"1M+", min:1e6, c:"var(--h5)"},
  {k:"macro",n:"Macro",d:"100K–999K", min:1e5, c:"var(--h4)"},
  {k:"mid",  n:"Mid", d:"50K–99K", min:5e4, c:"var(--h3)"},
  {k:"micro",n:"Micro",d:"10K–49K", min:1e4, c:"var(--h2)"},
  {k:"nano", n:"Nano", d:"<10K", min:0, c:"var(--h1)"},
];
const $=s=>document.querySelector(s);
/* ===== API: คุยกับ Apps Script (ตั้งค่า URL ใน config.js) ===== */
const APP_URL=(window.KOL_CONFIG&&window.KOL_CONFIG.APP_URL)||"";
const TARGET=Number(window.KOL_CONFIG&&window.KOL_CONFIG.TARGET)||50;
const CFG=window.KOL_CONFIG||{};
const AGENCY=CFG.AGENCY||"ทีมงาน"; /* ชื่อเอเจนซี (ขึ้นในข้อความ เช่น "ทีมงาน X คัดมาให้") */
const PHASES=(CFG.PHASES||[]).map(p=>Object.assign({},p));
const HASHTAGS=CFG.HASHTAGS||"";
const VISIT_TARGET=+CFG.VISIT_TARGET||0, VISIT_RATE=+CFG.VISIT_RATE||0.01; /* ประมาณคนที่จะมา = reach × VISIT_RATE */
const PR_VALUE_TARGET=+CFG.PR_VALUE_TARGET||0;
function api(name,args){ if(!APP_URL) return Promise.reject(new Error("ยังไม่ได้ตั้งค่า APP_URL ใน config.js"));
  args=(args||[]).map((a,i)=>(i===0&&a&&typeof a==="object"&&!Array.isArray(a))?Object.assign({_vid:(typeof VID!=="undefined"?VID:"")},a):a); if(!args.length) args=[{_vid:(typeof VID!=="undefined"?VID:"")}];
  return fetch(APP_URL,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({name,args}),redirect:"follow"})
    .then(r=>r.json()).then(j=>{ if(j&&j.error) throw new Error(j.error); return j&&("result" in j)?j.result:j; }); }

function parseCSV(t){const rows=[];let row=[],f="",q=false;for(let i=0;i<t.length;i++){const c=t[i];
  if(q){ if(c==='"'){ if(t[i+1]==='"'){f+='"';i++;} else q=false; } else f+=c; }
  else if(c==='"') q=true; else if(c===','){row.push(f);f="";} else if(c==='\n'){row.push(f);rows.push(row);row=[];f="";} else if(c==='\r'){} else f+=c; }
  row.push(f); if(row.some(x=>x!=="")) rows.push(row); return rows;}
function num(s){ if(!s) return null; s=String(s).replace(/ผู้ติดตาม/g,"").trim(); const m=s.match(/([\d.,]+)\s*([KkMm]?)/); if(!m) return null;
  let v=parseFloat(m[1].replace(/,/g,"")); if(isNaN(v)) return null; if(/m/i.test(m[2])) v*=1e6; else if(/k/i.test(m[2])) v*=1e3; return Math.round(v); }
function tierOf(f){ if(f==null) return "nano"; for(const t of TIERS) if(f>=t.min) return t.k; return "nano"; }
function linkOf(s){ s=(s||"").trim(); if(/^https?:\/\//.test(s)) return s; const m=s.match(/@([\w.\-]+)/); return m?("https://www.tiktok.com/@"+m[1]):""; }
function hash(str){ let h=5381; for(let i=0;i<str.length;i++) h=((h<<5)+h+str.charCodeAt(i))|0; return (h>>>0).toString(36); }
function parseRows(csv){
  const rows=parseCSV(csv); const out=[]; let group="", col=null, codeCol=null;
  for(const r of rows){ const a=(r[0]||"").trim();
    if(codeCol==null){ r.forEach((h,i)=>{ if(/^\s*(code|รหัส)\s*$/i.test(h||"")) codeCol=i; }); }
    if(a==="ลำดับ"){ col={}; r.forEach((h,i)=>{h=(h||"").trim(); if(/ชื่อ/.test(h))col.name=i; else if(/หมวด/.test(h))col.cat=i; else if(/ติดตาม/.test(h))col.f=i; else if(/ลิงก์/.test(h))col.link=i; else if(/หมายเหตุ/.test(h))col.note=i; else if(/rate|เรท/i.test(h))col.rate=i; else if(/^code$|รหัส/i.test(h))col.code=i;}); if(col.code==null&&codeCol!=null) col.code=codeCol; continue; }
    if(!col) continue;
    if(a && !/^\d+$/.test(a) && !(r[1]||"").trim()){ group=a; continue; }
    if(!/^\d+$/.test(a)) continue;
    const g=i=>i==null?"":(r[i]||"");
    const name=g(col.name).replace(/\s+/g," ").trim(); if(!name) continue;
    const it={idx:+a, group, name, cat:g(col.cat).replace(/\s+/g," ").trim(), fRaw:g(col.f).trim(), link:g(col.link).trim(), note:g(col.note).trim(), code:g(col.code).replace(/[^A-Za-z0-9ก-๙_\-]/g,"").replace(/^[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]+/,"").trim().toUpperCase()};
    it.f=num(it.fRaw); it.tier=tierOf(it.f); it.url=linkOf(it.link); it.artist=/ศิลปิน/.test(group); it.key=it.name.toLowerCase();
    it.h=hash([it.cat,it.fRaw,it.link,it.note,it.code].join("|")); out.push(it);
  } return out;
}
const fmtN=n=>n==null?"—":n>=1e6?(n/1e6).toFixed(n%1e6?1:0)+"M":n>=1e3?(n/1e3).toFixed(n%1e3&&n<1e4?1:0)+"K":String(n);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

let data=[], baseline=null, filterTier="", q="", scale="sqrt", filterRv="", filterCode="", reviews={}, canWrite=true, reviewer="";
/* รูปโปรไฟล์: avatars/map.json (ชื่อ→ไฟล์) โหลดครั้งเดียว */
let AV={}; fetch("avatars/map.json?v="+Date.now()).then(r=>r.json()).then(m=>{ AV=m||{}; render(); }).catch(()=>{});
const normName=s=>String(s||"").normalize("NFC").toLowerCase().replace(/[^a-z0-9ก-๙]/g,"");
let AVD={}; const avData=d=>AVD[normName(d.name)]||"";
function avatarEl(d){ const f=AV[normName(d.name)], dd=!f&&avData(d); const ini=esc(String(d.name||"?").trim().replace(/^[^a-zA-Zก-๙0-9]+/,"").slice(0,1).toUpperCase()||"?");
  return (f||dd)?`<div class="av"><img src="${f?"avatars/"+f:dd}" alt="" loading="lazy" width="40" height="40"></div>`:`<div class="av av-txt">${ini}</div>`; }
const avSrc=d=>{ const f=AV[normName(d.name)]; return f?"avatars/"+f:avData(d); };
let avLoaded=false; function loadAvatars(){ if(avLoaded) return; avLoaded=true; api("listAvatars",[]).then(m=>{ AVD=m||{}; if(Object.keys(AVD).length) render(); }).catch(()=>{ avLoaded=false; }); }
const iniOf=d=>esc(String(d.name||"?").trim().replace(/^[^a-zA-Zก-๙0-9]+/,"").slice(0,1).toUpperCase()||"?");
let POSTS={}; /* key = rid_day → {format,brief,status,link,by} */
const STATUS=[["plan","วางแผน"],["brief","บรีฟแล้ว"],["draft","ส่งดราฟต์"],["done","โพสต์แล้ว"]];
const FORMATS=["คลิปสั้น (TikTok/Reels)","Vlog","ไลฟ์","โพสต์ภาพ/แคโรเซล","สตอรี่"];
const datesOf=d=>{ const r=reviews[rid(d)]; return String(r&&r.dates||"").split(",").map(s=>+s).filter(n=>n>=TL_A&&n<=TL_B); };
const phasesOf=d=>{ const r=reviews[rid(d)]; return String(r&&r.phase||"").split(",").map(s=>s.trim()).filter(Boolean); };
/* ป้าย Code ที่แสดงบนหน้า: ชื่อที่โชว์ (ค่าว่าง = ไม่โชว์) */
const CODE_LABEL=Object.assign({ "":AGENCY },CFG.CODE_LABEL||{}); /* ป้ายผู้แนะนำ: รหัสในคอลัมน์ CODE → ชื่อที่โชว์ */
const codeLabel=c=>{ c=c||""; return c in CODE_LABEL?CODE_LABEL[c]:c; };
const codeSoft=c=>!c||(CFG.CODE_SOFT||[]).includes(c);
let REASONS=["ไม่ตรงสาย / กลุ่มเป้าหมาย","ภาพลักษณ์ยังไม่เหมาะ","ยอดผู้ติดตามน้อยเกินไป","คอนเทนต์ไม่น่าสนใจ","เคยรับงานแล้วทิ้ง"];
let history={};
const rid=d=>"r_"+hash(d.key);
const rvOf=d=>(reviews[rid(d)]&&reviews[rid(d)].status)||"";
const inTeam=d=>rvOf(d)!=="fail";
function teamList(sorted){ const all=sorted.filter(inTeam); const ranked=[...all.filter(d=>rvOf(d)==="pass"),...all.filter(d=>rvOf(d)!=="pass")]; const pick=new Set(ranked.slice(0,TARGET)); const byReach=(a,b)=>(b.f||0)-(a.f||0); return {all,team:all.filter(d=>pick.has(d)).sort(byReach),spare:all.filter(d=>!pick.has(d)).sort(byReach)}; }
try{ const s=JSON.parse(localStorage.getItem("kol_ladder_seen")||"null"); if(s&&typeof s==="object") baseline=s; }catch(e){}
try{ reviewer=localStorage.getItem("kol_reviewer")||""; }catch(e){}
const statusOf=d=>!baseline?"":!(d.key in baseline)?"new":baseline[d.key]!==d.h?"changed":"";

/* heat ramp: 6 stops on a log scale 1K → 3M */
const STOPS=["--h0","--h1","--h2","--h3","--h4","--h5"];
function heat(f){ if(!f) return `var(--h0)`; const t=Math.max(0,Math.min(1,(Math.log10(f)-3)/(Math.log10(3e6)-3))); const p=t*(STOPS.length-1); const i=Math.floor(p), k=Math.round((p-i)*100);
  if(i>=STOPS.length-1) return `var(${STOPS[STOPS.length-1]})`; return `color-mix(in oklab, var(${STOPS[i+1]}) ${k}%, var(${STOPS[i]}))`; }
function widthOf(f,max){ if(!f) return 0; if(scale==="linear") return f/max; if(scale==="log") return Math.log10(Math.max(f,1))/Math.log10(max); return Math.sqrt(f/max); }

function render(){ try{ renderTimeline(); }catch(e){} try{ const qv=$("#q").value.trim().toLowerCase(); if(qv!==q) q=qv; }catch(e){}
  const sorted=[...data].sort((a,b)=>(b.f||0)-(a.f||0)||a.idx-b.idx);
  const max=Math.max(...sorted.map(d=>d.f||0),1), reach=sorted.reduce((s,d)=>s+(d.f||0),0), upd=data.filter(statusOf);
  $("#k-n").textContent=data.length; $("#k-reach").textContent=fmtN(reach);
  const np=data.filter(d=>rvOf(d)==="pass").length, nf=data.filter(d=>rvOf(d)==="fail").length, nw=data.length-np-nf;
  $("#k-pass").textContent=np; $("#k-fail").textContent=nf;
  $("#rev-l").textContent=`อยู่ในทีม ${data.length-nf} คน · ยืนยันแล้ว ${np} · ยังไม่ได้ดู ${nw} · ตัดออก ${nf}`+(upd.length?` · อัปเดตใหม่ ${upd.length}`:"");
  $("#rvchips").innerHTML=[["","ทั้งหมด",data.length],["pass","ยืนยันแล้ว",np],["fail","ตัดออก",nf],["wait","ยังไม่ได้ดู",nw]].filter(Boolean).map(([k,l,n])=>`<button type="button" class="chip${filterRv===k?" active":""}" data-k="${k}">${l} <b>${n}</b></button>`).join("");
  $("#rvchips").querySelectorAll(".chip").forEach(b=>b.onclick=()=>{filterRv=b.dataset.k;logEv("filter","rv:"+(b.dataset.k||"all"));render();});
  const codeKey=d=>codeSoft(d.code)?"_AG":d.code; const codes=[...new Set(data.map(codeKey))].sort((a,b)=>a==="_AG"?1:b==="_AG"?-1:a.localeCompare(b)); const cc=$("#codechips"); cc.hidden=codes.length<2;
  cc.innerHTML=[["*","ทั้งหมด",data.length]].concat(codes.map(c=>[c,c==="_AG"?AGENCY+" แนะนำ":codeLabel(c),data.filter(d=>codeKey(d)===c).length])).map(([k,l,n])=>`<button type="button" class="chip code${(filterCode||"*")===k?" active":""}${k==="_AG"?" soft":""}" data-k="${esc(k)}">${esc(l)} <b>${n}</b></button>`).join("");
  cc.querySelectorAll(".chip").forEach(b=>b.onclick=()=>{filterCode=b.dataset.k==="*"?"":b.dataset.k;logEv("filter","code:"+(filterCode||"all"));render();});
  // share by tier
  const sh=$("#share"); sh.innerHTML=""; const lbl=[];
  TIERS.forEach(t=>{ const g=sorted.filter(d=>d.tier===t.k), r=g.reduce((s,d)=>s+(d.f||0),0); if(!r) return;
    const sp=document.createElement("span"); sp.style.width=(r/reach*100)+"%"; sp.style.background=t.c; sp.title=`${t.n} ${fmtN(r)}`; sh.appendChild(sp); lbl.push(`${t.n} ${Math.round(r/reach*100)}%`); });
  $("#share-l").textContent="สัดส่วน reach: "+lbl.join(" · ");
  // histogram
  const hist=$("#hist"); hist.innerHTML=""; const maxC=Math.max(...TIERS.map(t=>sorted.filter(d=>d.tier===t.k).length),1);
  TIERS.forEach(t=>{ const n=sorted.filter(d=>d.tier===t.k).length; const b=document.createElement("button"); b.type="button"; b.className="hb"+(filterTier===t.k?" active":"");
    b.innerHTML=`<span class="n">${n}</span><div class="bar" style="height:${Math.max(4,n/maxC*70)}px;background:${t.c}"></div><span class="t">${t.n} <span style="opacity:.7">${t.d}</span></span>`;
    b.onclick=()=>{filterTier=filterTier===t.k?"":t.k;logEv("filter","tier:"+(filterTier||"all"));render();}; hist.appendChild(b); });
  // feed
  $("#feed").hidden=!upd.length; $("#feed-n").textContent=`${upd.length} รายการ`;
  $("#feed-list").innerHTML=upd.map(d=>`<li><span class="t">${statusOf(d)==="new"?"NEW":"EDIT"}</span>${esc(d.name)} · ${fmtN(d.f)}</li>`).join("");
  // ticks
  const tk=$("#ticks"); tk.innerHTML=""; const tv=scale==="linear"?[0,0.5e6,1e6,1.5e6,2e6]:[1e4,1e5,1e6]; tv.filter(v=>v<=max).forEach(v=>{ const s=document.createElement("span"); s.style.left=(widthOf(v,max)*88)+"%"; s.textContent=v?fmtN(v):"0"; tk.appendChild(s); });
  // rows
  const vis=sorted.filter(d=>(!filterTier||d.tier===filterTier)&&(!filterRv||(filterRv==="wait"?!rvOf(d):filterRv==="zoom"?zoomOf(d):rvOf(d)===filterRv))&&(!filterCode||(filterCode==="_AG"?codeSoft(d.code):d.code===filterCode))&&(!q||(d.name+" "+d.cat+" "+d.group+" "+(d.code||"")+" "+codeLabel(d.code)+(codeSoft(d.code)?" "+AGENCY+" แนะนำ":"")).toLowerCase().includes(q)));
  const wrap=$("#rows"); wrap.innerHTML=""; let lastTier=null, rank=0; const rankOf=new Map(sorted.map((d,i)=>[d,i+1]));
  const pinned=vis.filter(d=>d.sug&&!rvOf(d)); const rest=vis.filter(d=>!(d.sug&&!rvOf(d)));
  if(pinned.length){ const ph=document.createElement("div"); ph.className="pinhead"; ph.innerHTML=`<b>KOL เพิ่มมาใหม่</b><span>${pinned.length} รายการ รอพิจารณา</span><span class="blink">● กดดูแล้วติ๊กผล</span>`; wrap.appendChild(ph); pinned.forEach(d=>wrap.appendChild(rowEl(d,rankOf,reach,max,true))); const sp=document.createElement("div"); sp.className="pin"; wrap.appendChild(sp); }
  rest.forEach(d=>{ if(d.tier!==lastTier){ lastTier=d.tier; const t=TIERS.find(x=>x.k===d.tier); const g=sorted.filter(x=>x.tier===d.tier), r=g.reduce((s,x)=>s+(x.f||0),0);
      const h=document.createElement("div"); h.className="tierhead"; h.innerHTML=`<i style="background:${t.c}"></i><b>${t.n}</b><span>${t.d} ผู้ติดตาม</span><span class="m">${g.length} คน · reach ${fmtN(r)} (${Math.round(r/reach*100)}%)</span>`; wrap.appendChild(h); }
    wrap.appendChild(rowEl(d,rankOf,reach,max,false)); });
  if(!vis.length){ wrap.innerHTML=data.length?`<div class="empty">ไม่พบ KOL ที่ตรงกับตัวกรอง${q?` · คำค้นหา “${esc(q)}”`:""}${filterTier?` · ระดับ ${esc(filterTier)}`:""}<br><button type="button" class="btn" id="clr-f" style="margin-top:10px">ล้างตัวกรอง แสดงทั้งหมด</button></div>`:`<div class="skel" id="skel"></div>`; const cb=$("#clr-f"); if(cb) cb.onclick=()=>{ q=""; $("#q").value=""; filterTier=""; filterRv=""; filterCode=""; render(); }; }
  const tl=teamList(sorted);
  $("#t-review").textContent=`${np}/${data.length}`; $("#t-review").parentElement.title=`ลูกค้ายืนยันผ่านแล้ว ${np} จาก ${data.length} คน · ตัดออก ${nf} · ยังไม่ได้ดู ${nw}`; $("#t-team").textContent=`${Math.min(tl.all.length,TARGET)}/${TARGET}`; $("#t-target").textContent=TARGET;
  $("#t-plan").textContent=tl.all.filter(d=>phasesOf(d).length).length+"/"+tl.all.length;
  NWP=nanoPlan(tl.all); renderTeam(sorted,reach); renderPlan(sorted); renderNanoWeek(tl.all); renderAI(tl.all); renderSched(tl.all);
  $("#t-sched").textContent=tl.all.filter(d=>datesOf(d).length).length+"/"+tl.all.length;
}
/* ===== tabs ===== */
const TABS=["review","team","plan","sched"]; let TAB="review"; try{ TAB=localStorage.getItem("kol_tab")||"review"; }catch(e){} if(TABS.indexOf(TAB)<0) TAB="review";
function pmOK(){ try{ return !!sessionStorage.getItem("pm_who"); }catch(e){ return false; } }
function setTab(t){ if(TABS.indexOf(t)<0) t="review"; if(t==="pm"&&!pmOK()){ if(window.openPmGate){ openPmGate(); return; } t="review"; } TAB=t; document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===t)); document.querySelectorAll(".page").forEach(p=>p.hidden=p.dataset.page!==t); try{localStorage.setItem("kol_tab",t);}catch(e){} try{ logEv("tab",t); }catch(e){} if(t==="pm"&&window.renderPM) renderPM(); if(t==="sched"&&typeof renderSched==="function"&&data.length) renderSched(teamList([...data].sort((a,b)=>(b.f||0)-(a.f||0))).all); }
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>setTab(b.dataset.tab)); setTab(TAB);
$("#present").onclick=()=>{ const on=document.body.classList.toggle("present"); $("#present").textContent=on?"✕ ออกจากนำเสนอ":"▶ นำเสนอ"; if(on&&document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(()=>{}); if(!on&&document.fullscreenElement) document.exitFullscreen().catch(()=>{}); logEv("present",on?"on":"off"); };
document.addEventListener("keydown",e=>{ if(e.key==="Escape"&&document.body.classList.contains("present")) $("#present").click(); });
/* ===== team 50 ===== */
const CATS=[["สื่อมวลชน / สำนักข่าว",/สื่อ|ข่าว|news|media|นิตยสาร|magazine/i],["ออกแบบ / คราฟต์ / ศิลปะ",/ออกแบบ|design|คราฟต์|craft|ศิลปะ|art|แฟชั่น|fashion|handmade/i],["กิน / คาเฟ่",/กิน|อาหาร|อร่อย|ร้าน|food|restaurant|คาเฟ่|cafe/i],["ท่องเที่ยว",/เที่ยว|travel|ทริป/i],["ไลฟ์สไตล์ / อื่น ๆ",/.*/]];
function catsOf(d){ const s=(d.cat||"")+" "+(d.group||""); const out=CATS.filter(([k,re],i)=>i<CATS.length-1&&re.test(s)).map(x=>x[0]); return out.length?out:[CATS[CATS.length-1][0]]; }
function renderTeam(sorted,reachAll){
  const {all,team,spare}=teamList(sorted); const fails=sorted.filter(d=>rvOf(d)==="fail"), np=all.length, confirmed=all.filter(d=>rvOf(d)==="pass").length;
  const pct=Math.min(100,Math.round(np/TARGET*100)); const ring=$("#tp-ring"); ring.style.setProperty("--p",pct); ring.classList.toggle("full",np>=TARGET);
  $("#tp-n").textContent=Math.min(np,TARGET); $("#tp-t").textContent=TARGET; $("#tp-t2").textContent=TARGET;
  const short=TARGET-np;
  $("#tp-line").textContent=np>=TARGET?`ทีมพร้อม ${TARGET} คน${spare.length?` · สำรอง ${spare.length} คน`:""} · ยืนยันแล้ว ${confirmed} · ตัดออก ${fails.length}`:`อยู่ในทีม ${np} คน · ตัดออก ${fails.length} · ขาดอีก ${short} ช่อง`;
  const w=$("#tp-warn"); if(short>0){ w.hidden=false; w.className="tp-warn"; w.textContent=`⚠ ตัดออกแล้ว ${fails.length} คน — ทีมเหลือ ${np} ยังขาด ${short} คน ทีมงานกำลังหา KOL มาเติม`; } else { w.hidden=false; w.className="tp-warn ok"; w.textContent=fails.length?`ตัดออก ${fails.length} คน ทีมยังครบ ${TARGET} · ตัดได้อีก ${np-TARGET} คนก่อนจะขาด`:`✓ ทีมครบ ${TARGET} · ตัดได้อีก ${np-TARGET} คนก่อนจะขาด — ไม่ชอบใครกด "ตัดออก" ได้เลย`; }
  const reach=team.reduce((s,d)=>s+(d.f||0),0);
  const media=team.filter(d=>MEDIA_RE.test([d.name,d.cat,d.group].join(" "))).length;
  $("#tp-stats").innerHTML=`<div><div class="l">Reach ของทีม</div><div class="v">${fmtN(reach)}</div></div><div><div class="l">คาดคนเข้างานจาก KOL (${Math.round(VISIT_RATE*1000)/10}%)</div><div class="v">${fmtN(Math.round(reach*VISIT_RATE))}${VISIT_TARGET?`<small> / ${fmtN(VISIT_TARGET)}</small>`:""}</div></div><div><div class="l">สื่อมวลชน / สำนักข่าว</div><div class="v">${media}<small> คน</small></div></div>`;
  const byPh=PHASES.map(p=>all.filter(d=>phasesOf(d).includes(p.n)).length), unsetN=all.filter(d=>!phasesOf(d).length).length, miss=PHASES.filter((p,i)=>p.min&&byPh[i]<p.min);
  const torEl=$("#tor"); torEl.innerHTML=`<span class="lb">${esc(CFG.TOR_LABEL||"KPI TOR · สื่อ/KOL เข้าร่วมงาน")}</span>`+PHASES.map((p,i)=>`<span class="${!p.min||byPh[i]>=p.min?"ok":"bad"}" title="${esc(p.title)}">${esc(p.short||p.title)} <b>${byPh[i]}</b>${p.min?` / ≥${p.min}`:""}</span>`).join("")+`<span class="hint">${miss.length?`ขาดอีก ${miss.reduce((s,p)=>s+p.min-byPh[PHASES.indexOf(p)],0)} คน${unsetN?` · ยังไม่จัดงาน ${unsetN} คน (ไปที่แท็บแผนระยะ)`:""}`:"ครบตามเงื่อนไข ✓"}</span>`;
  const slots=$("#slots"); slots.innerHTML="";
  for(let i=0;i<TARGET;i++){ const d=team[i]; const el=document.createElement("div");
    if(!d){ el.className="slot empty"; el.textContent=i+1; }
    else { const src=avSrc(d); el.className="slot"+(i<10?" lead":"")+(d.sug?" new":"")+(src?"":" txt"); el.title=`${d.name} · ${fmtN(d.f)}`; el.innerHTML=(src?`<img src="${src}" alt="" loading="lazy">`:iniOf(d))+`<span class="n">${i+1}</span>`+(d.sug?`<span class="nw">ใหม่</span>`:""); el.onclick=()=>openCard(d); }
    slots.appendChild(el); }
  const sp=$("#spare"); sp.hidden=!spare.length; sp.innerHTML=spare.length?`<span class="lb">สำรอง +${spare.length}</span>`+spare.map(d=>{ const src=avSrc(d); return `<div class="slot${src?"":" txt"}" title="${esc(d.name)}">${src?`<img src="${src}" alt="">`:iniOf(d)}</div>`; }).join("")+`<span>เกินโควตา ${TARGET} — ขึ้นมาแทนอัตโนมัติเมื่อมีคนถูกตัดออก</span>`:"";
  sp.querySelectorAll(".slot").forEach((el,i)=>el.onclick=()=>openCard(spare[i]));
  // mixes
  const tierRows=TIERS.map(t=>[t.n+" "+t.d,team.filter(d=>d.tier===t.k).length,t.c]);
  $("#mix-tier").innerHTML=mixHtml(tierRows,team.length,"คน");
  const catRows=CATS.map(([k])=>[k,team.filter(d=>catsOf(d).includes(k)).length,"var(--ink2)"]);
  $("#mix-cat").innerHTML=mixHtml(catRows,team.length,"คน",true);
}
function mixHtml(rows,total,unit,warnZero){ const mx=Math.max(1,...rows.map(r=>r[1])); return rows.map(([k,n,c])=>`<div class="m"><span class="k${warnZero&&!n&&total?" warn-k":""}" title="${esc(k)}">${esc(k)}${warnZero&&!n&&total?" · ยังไม่มี":""}</span><span class="bar"><i style="width:${n/mx*100}%;background:${c}"></i></span><span class="v">${n} ${unit}</span></div>`).join(""); }
/* ===== ระยะแคมเปญ = งานแต่ละที่ (ตั้งใน config.js → PHASES) ===== */
const MON=["ม.ค.","ก.พ.","มี.ค.","เม.ย.","พ.ค.","มิ.ย.","ก.ค.","ส.ค.","ก.ย.","ต.ค.","พ.ย.","ธ.ค."];
const DOW=["อา","จ","อ","พ","พฤ","ศ","ส"];
/* วันในระบบ = ตัวเลข yyyymmdd (เช่น 20270204) เก็บลงชีตตรง ๆ */
const isoD=s=>{ const m=String(s||"").match(/(\d{4})-(\d{2})-(\d{2})/); return m?new Date(+m[1],+m[2]-1,+m[3]):null; };
const dk=dt=>dt.getFullYear()*10000+(dt.getMonth()+1)*100+dt.getDate();
const dOf=k=>new Date(Math.floor(k/10000),Math.floor(k/100)%100-1,k%100);
const addD=(k,n)=>{ const t=dOf(k); t.setDate(t.getDate()+n); return dk(t); };
const diffD=(a,b)=>Math.round((dOf(b)-dOf(a))/864e5);
const lbl=k=>{ const t=dOf(k); return t.getDate()+" "+MON[t.getMonth()]; };
const dowOf=k=>dOf(k).getDay();
const rng=(a,b)=>{ const out=[]; for(let k=a;k<=b;k=addD(k,1)) out.push(k); return out; };
const fmtRange=(a,b)=>{ const x=dOf(a), y=dOf(b); return a===b?lbl(a):x.getMonth()===y.getMonth()?`${x.getDate()}–${y.getDate()} ${MON[y.getMonth()]}`:`${lbl(a)} – ${lbl(b)}`; };
PHASES.forEach((p,i)=>{ p.n=String(p.n||i+1); p.s=dk(isoD(p.from)||new Date()); p.e=dk(isoD(p.to)||isoD(p.from)||new Date()); p.lead=+p.lead||14; p.a=addD(p.s,-p.lead); p.min=+p.min||0;
  p.d=p.d||`${fmtRange(p.s,p.e)}${p.place?" · "+p.place:""}`; p.re=p.match?new RegExp(p.match,"i"):null; });
const phOf=n=>PHASES.find(p=>p.n===String(n));
const phC=n=>{ const p=phOf(n); return p?p.c:"#c9c9ce"; };
const TL_A=Math.min(...PHASES.map(p=>p.a)), TL_B=Math.max(...PHASES.map(p=>p.e));
const TL_DAYS=rng(TL_A,TL_B);
const colOf=k=>TL_DAYS.indexOf(k)+1;
/* วันนี้อยู่ระยะไหน: อยู่ในวันงาน → ระยะนั้น · ไม่งั้น → งานถัดไปที่กำลังโปรโมต */
const tlPhase=k=>{ const ev=PHASES.find(p=>k>=p.s&&k<=p.e); if(ev) return +ev.n; const up=PHASES.filter(p=>k>=p.a&&k<p.s).sort((a,b)=>a.s-b.s)[0]; return up?+up.n:0; };
const inWin=(p,k)=>!!p&&k>=p.a&&k<=p.e;
/* ความเข้มที่แนะนำ 1–5: ยิ่งใกล้วันงานยิ่งเข้ม (คนตัดสินใจมา "ก่อน" วันงาน) */
const TL_W={}; TL_DAYS.forEach(k=>{ let w=1; PHASES.forEach(p=>{ if(k>=p.s&&k<=p.e) w=Math.max(w,4); else if(k>=p.a&&k<p.s){ const t=diffD(k,p.s); w=Math.max(w,t<=3?5:t<=7?4:t<=10?3:2); } }); TL_W[k]=w; });
const TL_EV=()=>PHASES.map(p=>({d:p.s,t:p.short||p.title,s:p.d})).concat((CFG.EVENTS||[]).map(e=>({d:dk(isoD(e.date)||new Date()),t:e.t,s:e.s||""}))).filter(e=>e.d>=TL_A&&e.d<=TL_B).sort((a,b)=>a.d-b.d);
const tlEvents=TL_EV;

function renderPlan(sorted){
  const passed=teamList(sorted).all;
  $("#phases").innerHTML=PHASES.map(p=>{ const list=passed.filter(d=>phasesOf(d).includes(p.n)); const reach=list.reduce((s,d)=>s+(d.f||0),0);
    const faces=list.slice(0,14).map(d=>{ const s=avSrc(d); return s?`<img src="${s}" alt="" title="${esc(d.name)}" data-k="${esc(d.key)}">`:`<span class="f" title="${esc(d.name)}" data-k="${esc(d.key)}">${iniOf(d)}</span>`; }).join("")+(list.length>14?`<span class="f more">+${list.length-14}</span>`:"");
    const ok=!p.min||list.length>=p.min;
    return `<div class="ph" style="--ph:${p.c}"><div class="num">ระยะที่ ${p.n}${p.min?` · TOR ≥ ${p.min} ราย`:""}</div><h3>${esc(p.title)}</h3><div class="d">${esc(p.d)}</div><div class="g">${esc(p.goal||"")}</div>${p.brief?`<div class="brief">📝 ${esc(p.brief)}</div>`:""}<div class="kpi"><div><b${p.min?` style="color:${ok?"var(--ok,#1f8a4c)":"var(--brand)"}"`:""}>${list.length}${p.min?`<small>/${p.min}</small>`:""}</b>KOL</div><div><b>${fmtN(reach)}</b>reach</div></div><div class="faces">${list.length?faces:`<div class="empty-p">ยังไม่มี KOL ในระยะนี้ — เลือกจากรายชื่อด้านล่าง</div>`}</div></div>`; }).join("");
  $("#phases").querySelectorAll("[data-k]").forEach(el=>el.onclick=()=>{ const d=data.find(x=>x.key===el.dataset.k); if(d) openCard(d); });
  const unset=passed.filter(d=>!phasesOf(d).length).length; const byz=[...new Set(passed.map(d=>(reviews[rid(d)]||{}).phaseBy).filter(Boolean))]; $("#plan-who").textContent=byz.length?"จัดโดย: "+byz.join(", "):"";
  const list=$("#plan-list"); if(!passed.length){ list.innerHTML=`<div class="empty">ยังไม่มี KOL ในทีม</div>`; return; }
  list.innerHTML=(unset?`<p class="plan-note">ยังไม่ได้จัดระยะ ${unset} คน (แถบเหลือง)</p>`:`<p class="plan-note">จัดครบทุกคนแล้ว ✓</p>`)+passed.map(d=>{ const ph=phasesOf(d); return `<div class="pl${ph.length?"":" unset"}" data-k="${esc(d.key)}">${avatarEl(d)}<div><div class="nm">${esc(d.name)}</div><div class="ct">${fmtN(d.f)} · ${esc(d.cat||"—")}</div></div><div class="pch">${PHASES.map(p=>`<button type="button" data-p="${p.n}" class="${ph.includes(p.n)?"on":""}" style="--ph:${p.c}" title="${esc(p.title)}">${esc(p.short||p.n)}</button>`).join("")}</div></div>`; }).join("");
  list.querySelectorAll(".pl").forEach(el=>{ const d=data.find(x=>x.key===el.dataset.k); el.querySelector(".nm").onclick=()=>openCard(d); el.querySelector(".av").onclick=()=>openCard(d);
    el.querySelectorAll(".pch button").forEach(b=>b.onclick=()=>togglePhase(d,b.dataset.p)); });
}
/* ===== จัดให้อัตโนมัติ: กติกาที่อธิบายได้ =====
   1) บัญชีที่ระบุพื้นที่ตรงภูมิภาค → งานภูมิภาคนั้น (คนในพื้นที่มางานได้จริง นับ KPI "เข้าร่วมงาน" ได้)
   2) สื่อมวลชน/สำนักข่าว + บัญชี reach สูง → งานแถลงข่าวกรุงเทพฯ (ระยะที่มี bkk:true)
   3) เติมทุกงานให้ถึงขั้นต่ำ TOR (min) ก่อน แล้วเกลี่ยที่เหลือตามสัดส่วนขั้นต่ำ */
const MEDIA_RE=/สื่อ|ข่าว|news|media|นักข่าว|นิตยสาร|magazine|สำนัก/i;
const CREATIVE_RE=/ออกแบบ|design|คราฟต์|craft|ศิลปะ|art|แฟชั่น|fashion|ของดี|sme|ช้อป|shop|ไลฟ์สไตล์|lifestyle|ของฝาก|ผ้า|เซรามิก|handmade/i;
function aiPlan(passed){
  const total=passed.reduce((s,d)=>s+(d.f||0),0); const N=PHASES.length; const out=new Map();
  const bkk=PHASES.findIndex(p=>p.bkk);
  passed.forEach(d=>{ const sc=Array(N).fill(0), why=PHASES.map(()=>[]); const txt=[d.name,d.cat,d.group,d.note].join(" "); const f=d.f||0;
    const add=(i,n,w)=>{ if(i<0) return; sc[i]+=n; why[i].push(w); };
    PHASES.forEach((p,i)=>{ if(p.re&&p.re.test(txt)) add(i,6,`บัญชีในพื้นที่ — ${p.place||p.title} มางานได้จริง นับ KPI เข้าร่วมงาน`); });
    if(MEDIA_RE.test(txt)) add(bkk,4,"สื่อมวลชน/สำนักข่าว — งานแถลงข่าว กทม. (KPI ≥ "+(PHASES[bkk]||{}).min+" ราย)");
    if(f>=1e6) add(bkk,3,"Mega "+fmtN(f)+" — เปิดการรับรู้ระดับประเทศ ช่วงแถลงข่าว");
    else if(f>=3e5) add(bkk,2,"Macro "+fmtN(f)+" — reach สูง เหมาะช่วงเปิดตัวโครงการ");
    if(CREATIVE_RE.test(txt)) PHASES.forEach((p,i)=>{ if(i!==bkk) add(i,1,"สายครีเอทีฟ/ไลฟ์สไตล์ — เล่าผลงาน SME ในภูมิภาค"); });
    if(!sc.some(Boolean)) PHASES.forEach((p,i)=>add(i,0,"ทั่วไป — ใส่เพื่อเติมจำนวนให้ครบขั้นต่ำ"));
    out.set(d.key,{d,sc,why}); });
  const pick={}; const cnt=Array(N).fill(0), sum=Array(N).fill(0);
  const order=[...passed].sort((a,b)=>Math.max(...out.get(b.key).sc)-Math.max(...out.get(a.key).sc)||(b.f||0)-(a.f||0));
  // รอบแรก: คนที่มีคะแนนชัด → ระยะคะแนนสูงสุด
  order.forEach(d=>{ const o=out.get(d.key); const best=Math.max(...o.sc); if(best<=1) return; const i=o.sc.indexOf(best); pick[d.key]={d,ph:[PHASES[i].n],whyP:o.why,why:[]}; cnt[i]++; sum[i]+=(d.f||0); });
  // รอบสอง: ที่เหลือ → ระยะที่ขาดขั้นต่ำมากที่สุด (สัดส่วน) แล้วค่อยเกลี่ย
  const need=i=>(PHASES[i].min||1);
  order.filter(d=>!pick[d.key]).forEach(d=>{ const o=out.get(d.key); const i=[...Array(N).keys()].sort((a,b)=>(cnt[a]/need(a))-(cnt[b]/need(b))||o.sc[b]-o.sc[a])[0];
    o.why[i].push(cnt[i]<PHASES[i].min?`เติมให้ถึงขั้นต่ำ TOR ${PHASES[i].min} ราย`:"เกลี่ยจำนวนให้สมดุลระหว่างงาน"); pick[d.key]={d,ph:[PHASES[i].n],whyP:o.why,why:[]}; cnt[i]++; sum[i]+=(d.f||0); });
  // รอบสาม: งานไหนยังขาดขั้นต่ำ → ย้ายคนที่ "ไม่ผูกพื้นที่" จากงานที่เกินขั้นต่ำ
  for(let i=0;i<N;i++){ let guard=500; while(cnt[i]<PHASES[i].min&&guard--){ const c=Object.values(pick).filter(x=>{ const j=+x.ph[0]-1; return j!==i&&cnt[j]>PHASES[j].min&&out.get(x.d.key).sc[j]<6; }).sort((a,b)=>(a.d.f||0)-(b.d.f||0))[0]; if(!c) break;
    const j=+c.ph[0]-1; c.ph=[PHASES[i].n]; c.whyP[i].push(`ย้ายมาเพื่อให้ถึงขั้นต่ำ TOR ${PHASES[i].min} ราย`); cnt[j]--; cnt[i]++; sum[j]-=(c.d.f||0); sum[i]+=(c.d.f||0); } }
  Object.values(pick).forEach(x=>{ x.why=x.whyP[+x.ph[0]-1].filter((v,k,a)=>a.indexOf(v)===k); if(!x.why.length) x.why=["ทั่วไป — ใส่ระยะนี้เพื่อบาลานซ์จำนวน"]; });
  return {pick,sum,total};
}
function renderTimeline(){ const el=$("#timeline"); if(!el||el.dataset.done==="1") return; el.dataset.done="1"; const td=dk(new Date());
  const N=TL_DAYS.length; const cells=[];
  let prevE=0; [...PHASES].sort((x,y)=>x.s-y.s).forEach(p=>{ const st=Math.max(p.a,TL_A,prevE?addD(prevE,1):0); prevE=p.e; cells.push(`<div class="tl-phase" data-n="${esc(p.short||p.n)}" style="--ph:${p.c};grid-column:${colOf(st)}/${colOf(p.e)+1}" title="${esc(p.title)} · โปรโมต ${fmtRange(p.a,addD(p.s,-1))} · งาน ${fmtRange(p.s,p.e)}">${esc(p.short||p.title)}</div>`); });
  TL_DAYS.forEach(k=>{ const w=TL_W[k]||1, p=tlPhase(k), dw=dowOf(k), dt=dOf(k); cells.push(`<div class="tl-bar${w>=4?" hot":""}" style="--ph:${phC(p)};grid-column:${colOf(k)}" title="${lbl(k)} · ความเข้ม ${w}/5"><i style="height:${w*20}%"></i></div>`); cells.push(`<div class="tl-day${dw===0||dw===6?" we":""}${k===td?" today":""}" style="grid-column:${colOf(k)}">${dt.getDate()===1||k===TL_A?`<b>${MON[dt.getMonth()]}</b>`:""}${dt.getDate()%2&&N>40?"":dt.getDate()}</div>`); });
  const EV=tlEvents();
  EV.forEach((e,i)=>{ const p=tlPhase(e.d); cells.push(`<div class="tl-ev" style="--ph:${phC(p)};grid-column:${colOf(e.d)}/span ${Math.min(10,N-colOf(e.d)+1)};grid-row:${4+(i%2)}"><div class="pin"><b>${esc(e.t)}</b>${esc(e.s)}</div></div>`); });
  el.innerHTML=`<h2>ไทม์ไลน์ ${fmtRange(TL_A,TL_B)} <span class="h-sub">แถบสูง = ช่วงที่ควรเน้นโพสต์ (ไล่ขึ้นก่อนวันงานแต่ละที่) · หมุด = วันเปิดงาน</span></h2><div class="tl-scroll"><div class="tl-grid" style="grid-template-columns:repeat(${N},minmax(9px,1fr));min-width:${Math.max(600,N*11)}px">${cells.join("")}</div></div><div class="tl-legend"><span><i></i>เน้นมาก: 7 วันก่อนเปิดงานแต่ละที่ (ช่วงคนตัดสินใจมา)</span><span><i class="lo"></i>ระหว่างงาน: ไลฟ์/ไฮไลต์ ดึงคนที่ยังไม่มา</span></div>`;
}
renderTimeline();
document.querySelectorAll(".cfg-eb").forEach(e=>e.textContent=CFG.EYEBROW||CFG.BRAND||""); document.querySelectorAll(".cfg-brand").forEach(e=>e.textContent=CFG.BRAND||""); { const h=$("#hash-l"); if(h) h.textContent=HASHTAGS||"—"; } { const t=$("#t-target"); if(t) t.textContent=TARGET; }
const splitWhy=w=>{ const i=w.indexOf(" — "); return i>0?[w.slice(0,i),w.slice(i+3)]:[w,""]; };
const chipsHtml=(arr,max)=>`<div class="why-chips">${arr.slice(0,max||99).map(w=>{ const [t,d]=splitWhy(w); const cls=/^ช่วงที่แนะนำ/.test(w)?"when":/^ย้าย|^เติม|^เกลี่ย/.test(w)?"mv":""; return `<span class="${cls}" title="${esc(w)}">${esc(t)}</span>`; }).join("")}</div>`;
let PLAN_MODE="manual";
$("#plan-seg").querySelectorAll("button").forEach(b=>b.onclick=()=>{ PLAN_MODE=b.dataset.m; $("#plan-seg").querySelectorAll("button").forEach(x=>x.classList.toggle("active",x===b)); $("#plan-manual").hidden=PLAN_MODE!=="manual"; $("#plan-ai").hidden=PLAN_MODE!=="ai"; logEv("planmode",PLAN_MODE); render(); });
function renderAI(passed){
  if(PLAN_MODE!=="ai") return; if(!passed.length){ $("#ai-sum").textContent="ยังไม่มี KOL ในทีม"; $("#ai-kpi").innerHTML=""; $("#ai-phases").innerHTML=""; $("#ai-list").innerHTML=""; return; }
  const {pick,total}=aiPlan(passed); const rows=Object.values(pick);
  const cnt=PHASES.map(p=>rows.filter(x=>x.ph.includes(p.n)).length), sum=PHASES.map(p=>rows.filter(x=>x.ph.includes(p.n)).reduce((s,x)=>s+(x.d.f||0),0));
  const diff=rows.filter(x=>{ const cur=phasesOf(x.d).join(","); return cur&&cur!==x.ph.join(","); }).length, unset=rows.filter(x=>!phasesOf(x.d).length).length;
  $("#ai-kpi").innerHTML=PHASES.map((p,i)=>`<div style="--ph:${p.c}"><span class="n">${cnt[i]}${p.min?`<small style="font-size:.5em">/${p.min}</small>`:""}</span><span class="l">${esc(p.short||"ระยะ "+p.n)}</span><span class="r">${fmtN(sum[i])}</span><span class="l">reach · ${total?Math.round(sum[i]/total*100):0}%</span></div>`).join("");
  const miss=PHASES.filter((p,i)=>p.min&&cnt[i]<p.min);
  $("#ai-sum").textContent=`จัด ${rows.length} คน · reach รวม ${fmtN(total)} · ${miss.length?`⚠ ยังไม่ถึงขั้นต่ำ TOR: ${miss.map(p=>`${p.short||p.title} ขาด ${p.min-cnt[PHASES.indexOf(p)]}`).join(", ")}`:"ทุกงานถึงขั้นต่ำ TOR แล้ว ✓"}${unset?` · ยังไม่จัดเอง ${unset} คน`:""}${diff?` · ต่างจากที่จัดเองอยู่ ${diff} คน`:""}`;
  $("#ai-phases").innerHTML=PHASES.map(p=>{ const list=rows.filter(x=>x.ph.includes(p.n)).sort((a,b)=>(b.d.f||0)-(a.d.f||0)); const reach=list.reduce((s,x)=>s+(x.d.f||0),0);
    return `<div class="ph" style="--ph:${p.c}"><div class="num">ระยะที่ ${p.n}</div><h3>${esc(p.title)}</h3><div class="d">${esc(p.d)}</div><div class="kpi"><div><b>${list.length}</b>KOL</div><div><b>${fmtN(reach)}</b>reach</div></div><div class="who-l">${list.map(x=>{ const s=avSrc(x.d); return `<div class="wl" data-k="${esc(x.d.key)}">${s?`<img src="${s}" alt="">`:`<span class="f">${iniOf(x.d)}</span>`}<div><b>${esc(x.d.name)} <span class="sub">${fmtN(x.d.f)}</span></b>${chipsHtml([...new Set(x.whyP[+p.n-1]||[])],3)}</div></div>`; }).join("")}</div></div>`; }).join("");
  $("#ai-phases").querySelectorAll("[data-k]").forEach(el=>el.onclick=()=>{ const d=data.find(x=>x.key===el.dataset.k); if(d) openCard(d); });
  $("#ai-list").innerHTML=rows.sort((a,b)=>(b.d.f||0)-(a.d.f||0)).map(x=>{ const cur=phasesOf(x.d).join(","); return `<div class="ai-row" data-k="${esc(x.d.key)}">${avatarEl(x.d)}<div><div class="nm">${esc(x.d.name)} <i style="font-style:normal;color:var(--mute);font-weight:500;font-size:12px">${fmtN(x.d.f)}</i>${cur&&cur!==x.ph.join(",")?` <span class="diff">จัดเองไว้: ระยะ ${esc(cur)}</span>`:""}</div>${chipsHtml(x.why)}</div><div class="tags">${x.ph.map(p=>`<span style="--ph:${phC(p)}">${esc((phOf(p)||{}).short||"ระยะ "+p)}</span>`).join("")}</div></div>`; }).join("");
  $("#ai-list").querySelectorAll(".ai-row .av,.ai-row .nm").forEach(el=>el.onclick=()=>{ const d=data.find(x=>x.key===el.closest(".ai-row").dataset.k); if(d) openCard(d); });
  $("#ai-apply-all").onclick=()=>applyAI(rows,false); $("#ai-apply-unset").onclick=()=>applyAI(rows,true);
}
function applyAI(rows,onlyUnset){ if(!reviewer){ askName(()=>applyAI(rows,onlyUnset)); return; } const list=rows.filter(x=>!onlyUnset||!phasesOf(x.d).length).map(x=>({key:rid(x.d),name:x.d.name,phase:x.ph.join(","),by:reviewer}));
  if(!list.length){ toast("ไม่มีรายการให้จัด"); return; } const prev={}; list.forEach(r=>{ prev[r.key]=reviews[r.key]; reviews[r.key]=Object.assign({},reviews[r.key],{phase:r.phase}); }); render(); logEv("ai-apply",(onlyUnset?"unset ":"all ")+list.length);
  api("setPhases",[list]).then(()=>{ toast(`บันทึกแผนให้ ${list.length} คนแล้ว`); PLAN_MODE="manual"; $("#plan-seg").querySelector('[data-m="manual"]').click(); }).catch(err=>{ Object.assign(reviews,prev); render(); toast("บันทึกไม่สำเร็จ: "+(err&&err.message||err)); }); }
function togglePhase(d,p){ if(!reviewer){ askName(()=>togglePhase(d,p)); return; } const id=rid(d); const cur=phasesOf(d); const next=cur.includes(p)&&cur.length===1?[]:[p]; /* 1 คน = 1 งาน */ const prev=reviews[id];
  reviews[id]=Object.assign({},prev,{phase:next.join(",")}); render(); logEv("phase",d.name+" → "+(next.join(",")||"-"));
  api("setPhase",[{key:id,name:d.name,phase:next.join(","),by:reviewer}]).then(()=>toast(`${d.name}: ${next.length?esc((phOf(next[0])||{}).short||"ระยะ "+next[0]):"ยังไม่จัดระยะ"}`)).catch(err=>{ reviews[id]=prev; render(); toast("บันทึกไม่สำเร็จ: "+(err&&err.message||err)); }); }
/* ===== schedule board: drag KOL → day ===== */
let SC_SEL=null;
function renderSched(all){ const el=$("#sc"); if(!el||TAB!=="sched") return;
  el.style.gridTemplateColumns=`176px repeat(${TL_DAYS.length},minmax(30px,1fr))`; el.style.minWidth=(176+TL_DAYS.length*30)+"px";
  const ev={}; tlEvents().forEach(e=>ev[e.d]=e.t);
  const SUG={}; try{ autoDates(all).forEach(r=>{ SUG[r.key]=r.dates.split(",").map(Number).filter(Boolean); }); }catch(e){}
  const tot={}; all.forEach(d=>datesOf(d).forEach(x=>{ tot[x]=tot[x]||{n:0,r:0}; tot[x].n++; tot[x].r+=(d.f||0); }));
  let h=`<div class="corner">KOL · ${all.length} คน</div>`+TL_DAYS.map(x=>{ const dw=dowOf(x), dt=dOf(x); return `<div class="hd${dw===0||dw===6?" we":""}" style="box-shadow:inset 0 3px 0 ${phC(tlPhase(x))}">${dt.getDate()}<small>${dt.getDate()===1||x===TL_A?MON[dt.getMonth()]:DOW[dw]}</small>${ev[x]?`<span class="ev" title="${esc(ev[x])}">${esc(ev[x])}</span>`:""}</div>`; }).join("");
  h+=`<div class="totl">โพสต์/วัน<br>reach/วัน<br><span style="font-size:9px">แถบ = แนะนำ</span></div>`+TL_DAYS.map(x=>{ const t=tot[x]||{n:0,r:0}; const w=TL_W[x]||1; return `<div class="tot${t.n?(w>=4&&t.n<2?" lo":t.n>=4?" hi":""):" lo"}" title="แนะนำความเข้ม ${w}/5">${t.n||"–"}<small>${t.r?fmtN(t.r):""}</small><span class="rec"><i style="width:${w*20}%"></i></span></div>`; }).join("");
  const groups=PHASES.map(p=>[p.n,`ระยะ ${p.n} · ${p.title} · ${p.d}`,p.c]).concat([["","ยังไม่ได้จัดระยะ","#c9c9ce"]]);
  const used=new Set();
  groups.forEach(([p,label,c])=>{ const P=phOf(p); const list=all.filter(d=>{ if(used.has(d.key)) return false; const ph=phasesOf(d); const ok=p?ph[0]===p:!ph.length; if(ok) used.add(d.key); return ok; }).sort((a,b)=>(b.f||0)-(a.f||0)); if(!list.length) return;
    h+=`<div class="grp" style="--ph:${c}">${esc(label)} · ${list.length} คน</div>`;
    list.forEach(d=>{ const ds=datesOf(d), ph=phasesOf(d); const src=avSrc(d); const ini=iniOf(d);
      h+=`<div class="who${SC_SEL===d.key?" sel":""}" draggable="true" data-k="${esc(d.key)}" title="ลากไปวางในช่องวัน หรือแตะเพื่อเลือก">${src?`<div class="av"><img src="${src}" alt=""></div>`:`<div class="av av-txt">${ini}</div>`}<div style="min-width:0"><div class="nm">${esc(d.name)}</div><div class="f">${fmtN(d.f)}${ph.length?` · ${esc((phOf(ph[0])||{}).short||"ระยะ "+ph[0])}`:""}</div></div><span class="n">${ds.length?ds.length+" โพสต์":""}</span></div>`;
      TL_DAYS.forEach(x=>{ const dw=dowOf(x); const inPh=P?inWin(P,x):false; const has=ds.includes(x);
        const sug=!ds.length&&(SUG[rid(d)]||[]).includes(x);
        h+=`<div class="cell${dw===0||dw===6?" we":""}${inPh&&!has?" rec":""}" data-k="${esc(d.key)}" data-d="${x}" style="--ph:${c}">${has?`<div class="post" draggable="true" data-k="${esc(d.key)}" data-d="${x}" title="${esc(d.name)} · ${lbl(x)} — กดเพื่อดู/แก้แนวคอนเทนต์" style="--ph:${c}">${src?`<img src="${src}" alt="">`:""}<span class="st st-${postOf(d,x).status}"></span></div>`:sug?`<div class="post sug" data-sug="1" title="${esc(AGENCY)}แนะนำ ${lbl(x)} — กดเพื่อยืนยัน หรือลากรูปไปวันอื่น" style="--ph:${c}">${src?`<img src="${src}" alt="">`:""}</div>`:""}</div>`; }); }); });
  el.innerHTML=h;
  const multi=all.filter(d=>datesOf(d).length>1).length, withDates=all.filter(d=>datesOf(d).length).length, posts=Object.values(tot).reduce((s,t)=>s+t.n,0);
  $("#sc-sum").textContent=(multi?`⚠ มี ${multi} คนลงเกิน 1 โพสต์ (กติกา: 1 คน 1 โพสต์) — กดรูปแล้ว "เอาออกจากวันนี้" · `:"")+`กำหนดวันแล้ว ${withDates}/${all.length} คน · รวม ${posts} โพสต์ · รูปจาง ๆ เส้นประ = วันที่แนะนำ (กดเพื่อยืนยัน หรือลากไปวันอื่น) · ขีดสีใต้ช่อง = ช่วงโปรโมต + วันงานของคนนั้น`;
  let drag=null;
  el.querySelectorAll(".who[data-k],.post[data-k]").forEach(n=>{ n.addEventListener("dragstart",e=>{ drag={k:n.dataset.k,from:n.dataset.d?+n.dataset.d:null}; e.dataTransfer.effectAllowed="move"; try{ e.dataTransfer.setData("text/plain",n.dataset.k); }catch(_){} n.classList.add("ghost"); }); n.addEventListener("dragend",()=>n.classList.remove("ghost")); });
  el.querySelectorAll(".cell").forEach(c=>{ const okDrop=()=>drag&&drag.k===c.dataset.k;
    c.addEventListener("dragover",e=>{ if(okDrop()){ e.preventDefault(); c.classList.add("over"); } }); c.addEventListener("dragleave",()=>c.classList.remove("over"));
    c.addEventListener("drop",e=>{ e.preventDefault(); c.classList.remove("over"); if(!okDrop()) return; const d=data.find(x=>x.key===c.dataset.k); setDates(d,[+c.dataset.d]); drag=null; /* 1 คน = 1 โพสต์ */ });
    c.addEventListener("click",e=>{ if(!c.dataset.k) return; const pst=e.target.closest(".post"); const d=data.find(x=>x.key===c.dataset.k); if(pst&&pst.dataset.sug){ setDates(d,[+c.dataset.d]); return; } if(pst){ openPost(d,+c.dataset.d); return; } if(SC_SEL===c.dataset.k&&!datesOf(d).includes(+c.dataset.d)) setDates(d,[+c.dataset.d]); }); });
  renderPostList(all);
  el.querySelectorAll(".who[data-k]").forEach(w=>w.addEventListener("click",()=>{ const sk=w.dataset.k; SC_SEL=SC_SEL===sk?null:sk; el.querySelectorAll(".who[data-k]").forEach(x=>x.classList.toggle("sel",x.dataset.k===SC_SEL)); if(SC_SEL) toast("แตะช่องวันเพื่อวาง "+(data.find(x=>x.key===w.dataset.k)||{}).name); }));
}
/* ===== แนวคอนเทนต์ที่ร่างให้ต่อโพสต์ (ก่อนงาน / ระหว่างงาน / หลังงาน × สายของช่อง) ===== */
function briefFor(d,day){ const pn=+(phasesOf(d)[0]||tlPhase(day)||1), P=phOf(pn)||PHASES[0]; const txt=[d.name,d.cat,d.group].join(" "), f=d.f||0;
  const media=MEDIA_RE.test(txt), creative=CREATIVE_RE.test(txt), food=/กิน|อาหาร|อร่อย|food|ร้าน|คาเฟ่|cafe/i.test(txt), travel=/เที่ยว|travel|ทริป/i.test(txt), local=P.re&&P.re.test(txt);
  const left=diffD(day,P.s), where=P.place||P.title, when=fmtRange(P.s,P.e);
  let fmt=FORMATS[0], b="";
  if(day<P.s){
    if(media) { fmt=FORMATS[3]; b=`ข่าว/บทความเปิดตัว "${CFG.BRAND}" ${where} ${when} — แนวคิด 5 Senses + ผู้ประกอบการสร้างสรรค์ที่มาร่วม + วิธีมาร่วมงาน`; }
    else if(f>=3e5) b=`คลิป 30–60 วิ "SAVE THE DATE ${when}" เล่าว่างานนี้มีอะไรให้ ดู–ชิม–ฟัง–ดม–สัมผัส ครบ 5 ประสาท + ชวนผู้ติดตามจองวัน`;
    else if(local) b=`"คนในพื้นที่ชวนมา" อีก ${left} วัน งาน ${CFG.BRAND} มาที่ ${where} — เลือก 1 ร้าน/แบรนด์ SME ท้องถิ่นที่อยากให้คนมาเจอในงาน`;
    else if(creative) b=`แนะนำผลงาน SME สร้างสรรค์ 1–3 แบรนด์ที่จะมาออกงาน (เรื่องราว/วัสดุ/ฝีมือ) + "ไปดูของจริงได้ที่ ${where} ${when}"`;
    else if(food) b=`ของกิน/ของดีภูมิภาคที่ต้องไปลองในงาน 3 อย่าง + นับถอยหลัง "อีก ${left} วัน"`;
    else if(travel) b=`วางแผนทริป 1 วัน: เที่ยว ${where} + แวะงาน ${when} + ร้าน/ที่พักใกล้งาน`;
    else b=`แนะนำงาน ${CFG.BRAND} ${where} ${when} ในสไตล์ช่องตัวเอง + ชวนผู้ติดตามจองวันไว้`; }
  else if(day<=P.e){ fmt=f>=1e5?FORMATS[2]:FORMATS[0];
    if(media) { fmt=FORMATS[3]; b=`รายงานข่าวจากหน้างาน ${where}: บรรยากาศ ไฮไลต์ ผู้ประกอบการเด่น + ภาพประกอบ (เก็บลิงก์ข่าวเป็นหลักฐาน PR Value)`; }
    else if(creative) b=`พาชมบูธ SME 3 แบรนด์ ให้เจ้าของเล่า 1 ประโยคว่าทำไมผลงานนี้ "สัมผัสได้" + พิกัดบูธ`;
    else if(food) b=`ชิมของในงาน 3 อย่าง รีวิวสั้น + ราคา + พิกัดบูธ ชวนคนใกล้ ๆ มาวันนี้`;
    else b=`ไลฟ์/คลิปบรรยากาศ "วันนี้ที่ ${where} มีอะไร" + ชวนคนที่ยังไม่มา มาก่อนงานจบ ${lbl(P.e)}`; }
  else { b=`สรุปงาน ${where}: 3 สิ่งที่ประทับใจ + แบรนด์ SME ที่ซื้อกลับบ้าน + ช่องทางสั่งซื้อออนไลน์ของแบรนด์`; fmt=FORMATS[3]; }
  return {format:fmt,brief:b+"\n"+(CFG.CTA||"")+"\n"+HASHTAGS}; }
const postKey=(d,day)=>rid(d)+"_"+day;
const postOf=(d,day)=>{ const p=POSTS[postKey(d,day)]; if(p&&(p.brief||p.format)) return Object.assign({sug:false},p); const b=briefFor(d,day); return {format:b.format,brief:b.brief,status:"plan",link:"",sug:true}; };
function openPost(d,day){ const p=postOf(d,day), pn=+(phasesOf(d)[0]||tlPhase(day)||0), P=phOf(pn), c=phC(pn), dw=DOW[dowOf(day)];
  $("#pcard").innerHTML=`<button class="kc-x" type="button" id="pc-x" aria-label="ปิด">×</button><div class="pc-top" style="--ph:${c}">${avatarEl(d)}<div><h3>${esc(d.name)}</h3><div class="d">${fmtN(d.f)} · ${esc(d.cat||"—")}<br>${P?`ระยะ ${P.n} · ${esc(P.title)}`:"ยังไม่จัดระยะ"}</div></div><div class="day"><b>${dOf(day).getDate()}</b><small>${MON[dOf(day).getMonth()]} · ${dw}</small></div></div>
  <div class="pc-bd"><div class="pc-row"><label>รูปแบบ</label><select id="pc-fmt">${FORMATS.map(f=>`<option${f===p.format?" selected":""}>${esc(f)}</option>`).join("")}</select></div>
  <div class="pc-row"><label>แนวคอนเทนต์</label><div><textarea id="pc-brief">${esc(p.brief)}</textarea><div class="pc-hint">${p.sug?`<b>ร่างให้อัตโนมัติ</b> ตามงาน/ช่วงเวลา/สายของช่อง — แก้ได้เลย`:`แก้ล่าสุดโดย ${esc(p.by||"-")}`} · กด "ใช้ร่างอัตโนมัติ" เพื่อคืนค่าเริ่มต้น</div></div></div>
  <div class="pc-row"><label>สถานะ</label><select id="pc-st">${STATUS.map(([k,l])=>`<option value="${k}"${k===p.status?" selected":""}>${l}</option>`).join("")}</select></div>
  <div class="pc-row"><label>ลิงก์โพสต์</label><input id="pc-link" type="url" placeholder="วางลิงก์เมื่อโพสต์แล้ว" value="${esc(p.link||"")}"></div>
  <div class="pc-acts"><div class="r"><button class="btn danger" type="button" id="pc-del">เอาออกจากวันนี้</button><button class="btn" type="button" id="pc-reset">ใช้ร่างอัตโนมัติ</button></div><div class="r"><button class="btn" type="button" id="pc-cancel">ยกเลิก</button><button class="btn primary" type="button" id="pc-save">บันทึก</button></div></div></div>`;
  $("#pmodal").hidden=false; const close=()=>{ $("#pmodal").hidden=true; }; $("#pc-x").onclick=close; $("#pc-cancel").onclick=close;
  $("#pc-reset").onclick=()=>{ const b=briefFor(d,day); $("#pc-brief").value=b.brief; $("#pc-fmt").value=b.format; };
  $("#pc-del").onclick=()=>{ close(); setDates(d,datesOf(d).filter(x=>x!==day)); };
  $("#pc-save").onclick=()=>{ if(!reviewer){ askName(()=>$("#pc-save").click()); return; } const rec={key:postKey(d,day),kol:rid(d),name:d.name,day,format:$("#pc-fmt").value,brief:$("#pc-brief").value.trim(),status:$("#pc-st").value,link:$("#pc-link").value.trim(),by:reviewer}; const prev=POSTS[rec.key]; POSTS[rec.key]=rec; close(); render(); logEv("post",d.name+" "+day);
    api("setPost",[rec]).then(()=>toast(`บันทึกแนวคอนเทนต์ ${d.name} · ${lbl(day)}`)).catch(err=>{ if(prev) POSTS[rec.key]=prev; else delete POSTS[rec.key]; render(); toast("บันทึกไม่สำเร็จ: "+(err&&err.message||err)); }); }; logEv("post-open",d.name+" "+day); }
$("#pmodal").addEventListener("click",e=>{ if(e.target.id==="pmodal") $("#pmodal").hidden=true; });
function renderPostList(all){ const el=$("#plist"); if(!el) return; const items=[]; all.forEach(d=>{ datesOf(d).forEach(day=>items.push({d,day,p:postOf(d,day)})); }); items.sort((a,b)=>a.day-b.day||(b.d.f||0)-(a.d.f||0));
  if(!items.length){ el.innerHTML=`<div class="empty">ยังไม่มีโพสต์ในตาราง — กดรูปจาง ๆ ที่แนะนำ หรือ "ใช้วันที่แนะนำ"</div>`; return; }
  let last=-1; el.innerHTML=items.map(({d,day,p})=>{ const pn=+(phasesOf(d)[0]||0), P=phOf(pn), c=phC(pn); const head=last!==pn?`<div class="gh">${P?`ระยะ ${P.n} · ${esc(P.title)} · ${esc(fmtRange(P.s,P.e))}`:"ยังไม่จัดระยะ"}</div>`:""; last=pn; const st=STATUS.find(x=>x[0]===p.status)||STATUS[0];
    return head+`<div class="pl2" data-k="${esc(d.key)}" data-d="${day}" style="--ph:${c}"><div class="dy">${dOf(day).getDate()}<small>${MON[dOf(day).getMonth()]}</small></div>${avatarEl(d)}<div style="min-width:0"><div class="nm">${esc(d.name)}</div><div class="fm">${esc(p.format)}</div></div><div class="br${p.sug?" sug":""}">${esc(p.brief.split("\n")[0])}</div><div class="stt st-${p.status}">${st[1]}</div></div>`; }).join("");
  el.querySelectorAll(".pl2").forEach(r=>r.onclick=()=>{ const d=data.find(x=>x.key===r.dataset.k); if(d) openPost(d,+r.dataset.d); }); }
function setDates(d,ds){ if(!reviewer){ askName(()=>setDates(d,ds)); return; } ds=[...new Set(ds)].sort((a,b)=>a-b); const id=rid(d); const prev=reviews[id]; const s=ds.join(","); reviews[id]=Object.assign({},prev,{dates:s}); render(); logEv("dates",d.name+" → "+(s||"-"));
  api("setDates",[{key:id,name:d.name,dates:s,by:reviewer}]).then(()=>toast(`${d.name}: ${ds.length?ds.map(lbl).join(", "):"ไม่มีวัน"}`)).catch(err=>{ reviews[id]=prev; render(); toast("บันทึกไม่สำเร็จ: "+(err&&err.message||err)); }); }
/* วางวันให้: reach สูง/สื่อ → 5–10 วันก่อนงาน (ให้อัลกอริทึมมีเวลากระจาย) · คนในพื้นที่ → 1–4 วันก่อนงาน หรือวันงาน · กระจายไม่ให้วันเดียวแน่น */
function autoDates(all){ const load={}; all.forEach(d=>datesOf(d).forEach(x=>load[x]=(load[x]||0)+1)); const out=[]; const AIP=aiPlan(all).pick;
  const pickDay=(days)=>{ days=days.filter(x=>TL_W[x]); if(!days.length) return 0; let best=days[0], bl=Infinity; days.forEach(x=>{ const l=(load[x]||0)-(TL_W[x]||1)*0.5; if(l<bl){ bl=l; best=x; } }); load[best]=(load[best]||0)+1; return best; };
  all.filter(d=>datesOf(d).length>1).forEach(d=>{ const ds=datesOf(d), P=phOf(phasesOf(d)[0]); const keep=(P&&ds.find(x=>inWin(P,x)))||ds[0]; out.push({key:rid(d),name:d.name,dates:String(keep),by:reviewer}); });
  all.filter(d=>!datesOf(d).length).sort((a,b)=>(b.f||0)-(a.f||0)).forEach(d=>{ let ph=phasesOf(d); if(!ph.length&&AIP[d.key]) ph=AIP[d.key].ph; const P=phOf(ph[0]); if(!P) return; const f=d.f||0, txt=[d.name,d.cat,d.group].join(" ");
    const pre=(a,b)=>rng(addD(P.s,-b),addD(P.s,-a)).filter(x=>x>=P.a);
    const day=MEDIA_RE.test(txt)?pickDay(rng(P.s,P.e)):f>=3e5?pickDay(pre(5,10)):f>=5e4?pickDay(pre(2,7)):pickDay(pre(1,4).concat(rng(P.s,P.e)));
    if(day) out.push({key:rid(d),name:d.name,dates:String(day),by:reviewer}); });
  return out; }
/* (ฟีเจอร์ Nano Week ของโปรเจกต์เดิมตัดออก) */
const nanoDatesOf=()=>[]; let NWP={pick:[],short:0,sug:{},angle:{}}; const nanoPlan=()=>NWP; const renderNanoWeek=()=>{};
function snapshot(label){ const snap={}; data.forEach(d=>{ const r=reviews[rid(d)]; const ds=String(r&&r.dates||""); if(ds) snap[rid(d)]={name:d.name,dates:ds}; }); if(!Object.keys(snap).length) return Promise.resolve(); return api("snapshotDates",[{by:reviewer,label,snap}]).catch(()=>{}); }
$("#sc-undo").onclick=()=>{ $("#umodal").hidden=false; $("#ulist").textContent="กำลังโหลด…"; api("listSnapshots",[]).then(list=>{ if(!list||!list.length){ $("#ulist").textContent="ยังไม่มีสำเนา — ระบบจะเก็บให้เองเมื่อกดล้างหรือใช้วันที่แนะนำ"; return; }
    $("#ulist").innerHTML=list.map(x=>`<button type="button" data-id="${esc(x.id)}"><span>${esc(x.label||"สำเนา")} · ${x.n} คน</span><small>${new Date(x.at).toLocaleString("th-TH",{dateStyle:"short",timeStyle:"short"})} · ${esc(x.by||"")}</small></button>`).join("");
    $("#ulist").querySelectorAll("button").forEach(b=>b.onclick=()=>{ if(!reviewer){ askName(()=>b.click()); return; } $("#umodal").hidden=true; prog.manual=true; progStart(); api("restoreSnapshot",[{id:b.dataset.id,by:reviewer}]).then(()=>{ toast("กู้คืนแล้ว"); load(); }).catch(err=>{ progDone(); toast("กู้คืนไม่สำเร็จ: "+(err&&err.message||err)); }); }); }).catch(err=>{ $("#ulist").textContent="โหลดไม่สำเร็จ: "+(err&&err.message||err); }); };
$("#u-cancel").onclick=()=>{ $("#umodal").hidden=true; }; $("#umodal").addEventListener("click",e=>{ if(e.target.id==="umodal") $("#umodal").hidden=true; });
$("#sc-auto").onclick=async()=>{ if(!reviewer){ askName(()=>$("#sc-auto").onclick()); return; } const all=teamList([...data].sort((a,b)=>(b.f||0)-(a.f||0))).all; const list=autoDates(all);
  if(!list.length){ toast("ทุกคนมีวันแล้ว"); return; } await snapshot("ก่อนใช้วันที่แนะนำ"); const prev={}; list.forEach(r=>{ prev[r.key]=reviews[r.key]; reviews[r.key]=Object.assign({},reviews[r.key],{dates:r.dates}); }); render(); logEv("auto-dates",list.length);
  api("setDatesMany",[list]).then(()=>toast(`วางวันให้ ${list.length} คนแล้ว — ลากขยับได้เลย`)).catch(err=>{ Object.assign(reviews,prev); render(); toast("บันทึกไม่สำเร็จ: "+(err&&err.message||err)); }); };
$("#sc-clear").onclick=async()=>{ if(!reviewer){ askName(()=>$("#sc-clear").onclick()); return; } if(!confirm("ล้างวันโพสต์ของทุกคน? (กู้คืนได้จากปุ่ม ↶ ย้อนกลับ)")) return; await snapshot("ก่อนล้างทั้งหมด"); const list=data.filter(d=>datesOf(d).length).map(d=>({key:rid(d),name:d.name,dates:"",by:reviewer})); list.forEach(r=>{ reviews[r.key]=Object.assign({},reviews[r.key],{dates:""}); }); render(); api("setDatesMany",[list]).then(()=>toast("ล้างแล้ว")).catch(()=>{ load(); }); };
function openCard(d){ const R=reviews[rid(d)]||{}, rv=rvOf(d), ph=phasesOf(d), t=TIERS.find(x=>x.k===d.tier); const rank=[...data].sort((a,b)=>(b.f||0)-(a.f||0)).indexOf(d)+1; const hs=histLine(d);
  $("#kcard").innerHTML=`<button class="kc-x" type="button" id="kc-x" aria-label="ปิด">×</button><div class="kc-top">${avatarEl(d)}<div><h3>${esc(d.name)}</h3><div class="ct">${esc(d.cat||"—")}</div>${codeLabel(d.code)?`<span class="badge code${codeSoft(d.code)?" soft":""}">${esc(codeLabel(d.code))}</span>`:""}${d.artist?` <span class="badge art">ARTIST</span>`:""}</div></div>
  <div class="kc-bd"><div class="kc-k"><div><div class="l">ผู้ติดตาม</div><div class="v">${fmtN(d.f)}</div></div><div><div class="l">ระดับ</div><div class="v">${t?t.n:"—"}</div></div><div><div class="l">อันดับ reach</div><div class="v">#${rank}</div></div></div>
  <div class="kc-row">สถานะ: <b>${rv==="pass"?"✓ ยืนยันแล้ว":rv==="fail"?"✗ ตัดออกจากทีม":"อยู่ในทีม (ยังไม่ได้ยืนยัน)"}</b>${R.by?` · โดย ${esc(R.by)}`:""}${R.reason?`<br>เหตุผล: ${esc(R.reason)}`:""}</div>${hs?`<div class="kc-row">ประวัติ: ${esc(hs)}</div>`:""}${d.note?`<div class="kc-row">หมายเหตุ: ${esc(d.note).slice(0,300)}</div>`:""}
  ${inTeam(d)?`<div class="kc-row">ระยะในแผน:<div class="kc-ph">${PHASES.map(p=>`<button type="button" data-p="${p.n}" class="${ph.includes(p.n)?"on":""}" style="--ph:${p.c}">ระยะ ${p.n}</button>`).join("")}</div></div>`:""}
  <div class="kc-acts">${d.url?`<a class="btn" href="${esc(d.url)}" target="_blank" rel="noopener">เปิดโปรไฟล์ ↗</a>`:""}<button class="btn${rv==="pass"?" primary":""}" type="button" id="kc-pass">✓ ยืนยัน</button><button class="btn" type="button" id="kc-fail">✗ ตัดออก</button></div></div>`;
  $("#kmodal").hidden=false; $("#kc-x").onclick=closeCard; $("#kc-pass").onclick=()=>{ closeCard(); setReview(d,rv==="pass"?"":"pass",""); }; $("#kc-fail").onclick=()=>{ closeCard(); if(rv==="fail") setReview(d,"",""); else askReason(d); };
  $("#kcard").querySelectorAll(".kc-ph button").forEach(b=>b.onclick=()=>{ togglePhase(d,b.dataset.p); setTimeout(()=>openCard(d),50); }); logEv("card",d.name); }
function closeCard(){ $("#kmodal").hidden=true; }
$("#kmodal").addEventListener("click",e=>{ if(e.target.id==="kmodal") closeCard(); });
function histLine(d){ const hs=history[rid(d)]||[]; const fails=[...new Set(hs.filter(x=>x.status==="fail").map(x=>x.by).filter(Boolean))], passes=[...new Set(hs.filter(x=>x.status==="pass").map(x=>x.by).filter(Boolean))];
  const parts=[]; if(fails.length) parts.push("ไม่ผ่าน: "+fails.join(", ")); if(passes.length) parts.push("ผ่าน: "+passes.join(", ")); return parts.join(" · "); }
/* เงื่อนไขรับงานต่อ KOL: เก็บในชีต Posts key = kc:<rid> · ไม่แตะผลผ่าน/ตัดออก */
const COND_OPTS=["คลิปพรีโปรโมตเท่านั้น","ไม่ไปหน้างาน","ไปหน้างานได้","ไลฟ์ได้","โพสต์ 1 ชิ้นเท่านั้น"];
const condOf=d=>{ const p=POSTS["kc:"+rid(d)]; if(!p||!p.brief) return null; try{ const c=JSON.parse(p.brief); return (c.t&&c.t.length)||c.x?c:null; }catch(e){ return null; } };
function condHTML(d){ const c=condOf(d); if(!c) return `<button type="button" class="kcd add" title="ระบุว่า KOL คนนี้รับงานแบบไหน">+ เงื่อนไขรับงาน</button>`;
  return `<button type="button" class="kcd" title="แก้เงื่อนไขรับงาน${c.by?" · ใส่โดย "+esc(c.by):""}">🎬 ${esc((c.t||[]).concat(c.x?[c.x]:[]).join(" · "))} <i>✎</i></button>`; }
function openCond(d){ if(!reviewer){ askName(()=>openCond(d)); return; } const c=condOf(d)||{t:[],x:""}; let m=$("#cmodal");
  if(!m){ m=document.createElement("div"); m.id="cmodal"; m.className="modal"; document.body.appendChild(m); m.addEventListener("click",e=>{ if(e.target.id==="cmodal") m.hidden=true; }); }
  const sel=new Set(c.t||[]);
  m.innerHTML=`<div class="card kcm"><h3>เงื่อนไขรับงาน · ${esc(d.name)}</h3><p class="sub">ป้ายนี้ขึ้นใต้ชื่อให้ทุกคนเห็น ไม่เปลี่ยนผลผ่าน/ตัดออก</p>
    <div class="reasons kco">${COND_OPTS.map(o=>`<button type="button" class="${sel.has(o)?"on":""}" data-o="${esc(o)}">${esc(o)}</button>`).join("")}</div>
    <input id="kc-x2" placeholder="พิมพ์เพิ่ม เช่น รับเฉพาะ TikTok" value="${esc(c.x||"")}">
    <div class="acts">${condOf(d)?`<button type="button" class="btn ghost" id="kc-clr">ลบป้าย</button>`:""}<span class="sp"></span><button type="button" class="btn" id="kc-cn">ยกเลิก</button><button type="button" class="btn primary" id="kc-ok">บันทึก</button></div></div>`;
  m.hidden=false; m.querySelectorAll("[data-o]").forEach(b=>b.onclick=()=>{ const o=b.dataset.o; if(sel.has(o)) sel.delete(o); else sel.add(o); b.classList.toggle("on"); });
  const save=(t,x)=>{ m.hidden=true; const rec={key:"kc:"+rid(d),kol:rid(d),name:d.name,day:0,format:"cond",brief:(t.length||x)?JSON.stringify({t,x,by:reviewer,at:Date.now()}):"",status:"",link:"",by:reviewer}; const prev=POSTS[rec.key]; POSTS[rec.key]=rec; render(); logEv("cond",d.name+" "+t.concat(x?[x]:[]).join(","));
    api("setPost",[rec]).then(()=>toast(rec.brief?`บันทึกเงื่อนไขรับงาน ${d.name} แล้ว`:`ลบป้ายเงื่อนไข ${d.name} แล้ว`)).catch(err=>{ if(prev) POSTS[rec.key]=prev; else delete POSTS[rec.key]; render(); toast("บันทึกไม่สำเร็จ: "+(err&&err.message||err)); }); };
  $("#kc-cn").onclick=()=>{ m.hidden=true; }; $("#kc-ok").onclick=()=>save([...sel],$("#kc-x2").value.trim()); const cl=$("#kc-clr"); if(cl) cl.onclick=()=>save([],""); }
/* เข้าประชุม ZOOM ได้: ทีมติ๊ก เก็บในชีต Posts key = zm:<rid> · ไม่แตะผลผ่าน/ตัดออก */
const zoomRec=d=>{ const p=POSTS["zm:"+rid(d)]; if(!p||!p.brief) return null; try{ const z=JSON.parse(p.brief); return z&&z.ok?z:null; }catch(e){ return null; } };
const zoomOf=d=>!!zoomRec(d);
function zoomHTML(d){ const z=zoomRec(d); return `<button type="button" class="zmb${z?" on":""}" title="${z?"ติ๊กโดย "+esc(z.by||"")+" · กดอีกครั้งเพื่อเอาออก":"ติ๊กถ้า KOL คนนี้เข้าประชุม ZOOM ได้"}">${z?"☑":"☐"} เข้า ZOOM ได้</button>`; }
function toggleZoom(d){ if(!reviewer){ askName(()=>toggleZoom(d)); return; } const on=!zoomOf(d); const rec={key:"zm:"+rid(d),kol:rid(d),name:d.name,day:0,format:"zoom",brief:on?JSON.stringify({ok:1,by:reviewer,at:Date.now()}):"",status:"",link:"",by:reviewer}; const prev=POSTS[rec.key]; POSTS[rec.key]=rec; render(); logEv("zoom",d.name+" "+(on?"on":"off"));
  api("setPost",[rec]).then(()=>toast(on?`${d.name} · เข้า ZOOM ได้ ✓`:`เอา ${d.name} ออกจากรายชื่อ ZOOM แล้ว`)).catch(err=>{ if(prev) POSTS[rec.key]=prev; else delete POSTS[rec.key]; render(); toast("บันทึกไม่สำเร็จ: "+(err&&err.message||err)); }); }
function renderZoom(){ const el=$("#zoom-box"); if(!el) return; const inTeam=data.filter(d=>rvOf(d)!=="fail"), yes=[...data].filter(zoomOf).sort((a,b)=>(b.f||0)-(a.f||0));
  el.innerHTML=`<div class="zm-h"><h2>📹 เข้าประชุม ZOOM ได้</h2><div class="zm-n"><b>${yes.length}</b> คน <small>จาก ${inTeam.length} คนในทีม</small></div>${yes.length?`<button type="button" class="btn" id="zm-only">${filterRv==="zoom"?"ดูทั้งหมด":"ดูเฉพาะคนที่เข้าได้"}</button>`:""}</div>
    <div class="zm-list">${yes.length?yes.map(d=>`<span class="zm-chip${rvOf(d)==="fail"?" out":""}" title="ติ๊กโดย ${esc(zoomRec(d).by||"")}">${esc(d.name)}</span>`).join(""):`<span class="zm-empty">ยังไม่มีใครถูกติ๊ก · ทีมกด "☐ เข้า ZOOM ได้" ในแถวของ KOL ด้านล่าง</span>`}</div>`;
  const b=$("#zm-only"); if(b) b.onclick=()=>{ filterRv=filterRv==="zoom"?"":"zoom"; logEv("filter","rv:"+(filterRv||"all")); render(); }; }
function rowEl(d,rankOf,reach,max,isNew){
    const st=statusOf(d), rk=rankOf.get(d), rv=rvOf(d), R=reviews[rid(d)]||{}; const row=document.createElement("div"); row.className="row"+(st?" "+st:"")+(rv?" "+rv:"")+(isNew?" sugnew":"");
    const nm=`<a href="#" class="open-card">${esc(d.name)}</a>`;
    row.innerHTML=`<div class="rk${rk<=10?" lead":""}">${d.sug?"★":rk}</div>
      <div class="who">${avatarEl(d)}<div class="who-t"><div class="nm">${nm}${codeLabel(d.code)?`<span class="badge code${codeSoft(d.code)?" soft":""}" title="${codeSoft(d.code)?AGENCY+" แนะนำ":"Code: "+esc(d.code)}">${esc(codeLabel(d.code))}</span>`:""}${d.artist?`<span class="badge art">ARTIST</span>`:""}${d.sug?`<span class="badge sug" title="เพิ่มโดย ${esc(d.by)}">เพิ่มใหม่ · ${esc(d.by||"ลูกค้า")}</span>`:""}${st?`<span class="badge ${st}">${st==="new"?"NEW":"EDIT"}</span>`:""}</div><div class="ct" title="${esc(d.cat)}">${esc(d.cat||"—")}</div>${condHTML(d)}</div></div>
      <div class="trk" title="${fmtN(d.f)} ผู้ติดตาม"><div class="fill" style="width:${(widthOf(d.f,max)*100).toFixed(2)}%;background:${heat(d.f)}"></div></div>
      <div class="val">${fmtN(d.f)}<small>${d.f?Math.round(d.f/reach*1000)/10+"% ของ reach":"ไม่ระบุ"}</small></div>
      <div class="rvw"><span class="rv-lbl ${rv||"wait"}">${rv==="pass"?"✓ ยืนยัน":rv==="fail"?"✗ ตัดออก":"ในทีม"}</span><div class="rv" title="ติ๊กผลพิจารณา"><button type="button" class="pass${rv==="pass"?" on":""}" data-s="pass">✓ ผ่าน</button><button type="button" class="fail${rv==="fail"?" on":""}" data-s="fail">✗ ตัดออก</button></div>${rv&&R.by?`<div class="meta" title="${esc((R.by||"")+(R.reason?" · "+R.reason:""))}"><b>${rv==="fail"?"✗":"✓"} ${esc(R.by)}</b>${R.reason?` · ${esc(R.reason)}`:""}</div>`:""}${histLine(d)?`<div class="meta" title="${esc(histLine(d))}">${esc(histLine(d))}</div>`:""}</div>`;
    row.querySelectorAll(".rv button").forEach(b=>b.onclick=()=>{ const s=rv===b.dataset.s?"":b.dataset.s; if(s==="fail") askReason(d); else setReview(d,s,""); });
    row.querySelector(".kcd").onclick=e=>{ e.preventDefault(); openCond(d); };
    row.querySelector(".open-card").onclick=e=>{ e.preventDefault(); openCard(d); }; row.querySelector(".av").onclick=()=>openCard(d); row.querySelector(".av").style.cursor="pointer";
    return row;
}
$("#q").addEventListener("input",e=>{q=e.target.value.trim().toLowerCase();render();}); $("#q").addEventListener("change",e=>{ if(e.target.value.trim()) logEv("search",e.target.value.trim()); });
$("#ack").onclick=()=>{ baseline={}; data.forEach(d=>baseline[d.key]=d.h); try{localStorage.setItem("kol_ladder_seen",JSON.stringify(baseline));}catch(e){} render(); };
$("#who").onclick=askName;
render();

function parseGrid(grid){ return parseRows(grid.map(r=>r.map(c=>{ c=c==null?"":String(c); return /[",\n]/.test(c)?'"'+c.replace(/"/g,'""')+'"':c; }).join(",")).join("\n")); }
function toast(msg){ const el=$("#toast"); el.textContent=msg; el.hidden=false; clearTimeout(toast.t); toast.t=setTimeout(()=>el.hidden=true,2600); }
function setStatus(cls,txt){ const d=$("#dot"); d.className="dot"+(cls?" "+cls:""); $("#status").textContent=txt; }
function setStamp(ms){ $("#stamp").textContent="อัปเดตล่าสุด "+new Date(ms).toLocaleTimeString("th-TH",{hour:"2-digit",minute:"2-digit"}); }
function showMsg(html){ const m=$("#msg"); m.hidden=!html; m.innerHTML=html||""; }
function showName(){ $("#who-n").textContent=reviewer||"ยังไม่ระบุชื่อ"; }
let pendingAction=null;
function askName(next){ pendingAction=typeof next==="function"?next:null; $("#name-in").value=reviewer; $("#modal").hidden=false; setTimeout(()=>$("#name-in").focus(),50); }
$("#name-cancel").onclick=()=>{ $("#modal").hidden=true; pendingAction=null; };
$("#name-ok").onclick=()=>{ const v=$("#name-in").value.trim(); if(!v){ $("#name-in").focus(); return; } reviewer=v; try{localStorage.setItem("kol_reviewer",v);}catch(e){} showName(); logEv("name",v); $("#modal").hidden=true; const a=pendingAction; pendingAction=null; if(a) a(); };
$("#name-in").addEventListener("keydown",e=>{ if(e.key==="Enter") $("#name-ok").click(); });
let rTarget=null, rSel=new Set();
function askReason(d){ if(!reviewer){ askName(()=>askReason(d)); return; } rTarget=d; rSel=new Set(); $("#r-title").textContent=`ตัด ${d.name} ออกเพราะอะไร?`; $("#r-note").value="";
  $("#r-chips").innerHTML=REASONS.map((r,i)=>`<button type="button" data-i="${i}">${esc(r)}</button>`).join("");
  $("#r-chips").querySelectorAll("button").forEach(b=>b.onclick=()=>{ const r=REASONS[+b.dataset.i]; rSel.has(r)?rSel.delete(r):rSel.add(r); b.classList.toggle("on",rSel.has(r)); });
  $("#rmodal").hidden=false; }
$("#r-cancel").onclick=()=>{ $("#rmodal").hidden=true; rTarget=null; };
$("#r-ok").onclick=()=>{ if(!rTarget) return; const note=$("#r-note").value.trim(); const reason=[...rSel].concat(note?[note]:[]).join(", "); if(!reason){ $("#r-note").placeholder="เลือกหรือพิมพ์เหตุผลอย่างน้อย 1 ข้อ"; $("#r-note").focus(); return; } const d=rTarget; $("#rmodal").hidden=true; rTarget=null; setReview(d,"fail",reason); };
function setReview(d,status,reason){ if(!reviewer){ askName(()=>setReview(d,status,reason)); return; }
  const id=rid(d); const prev=reviews[id]; reviews[id]=Object.assign({},prev,{status,by:reviewer,reason:reason||"",at:Date.now()}); if(!history[id]) history[id]=[]; if(status) history[id].push({status,by:reviewer}); render();
  logEv("review",(status||"clear")+" | "+d.name);
  const fails=data.filter(x=>rvOf(x)==="fail").length, short=TARGET-(data.length-fails);
  api("setReview",[{key:id,name:d.name,status,by:reviewer,reason:reason||"",code:d.code||"",extra:status==="fail"?`ไม่ผ่านแล้ว ${fails} คน · ${short>0?`ต้องหา KOL เพิ่มอีก ${short} คน`:`ยังพอครบ ${TARGET} (เผื่อ ${-short} คน)`}`:""}])
    .then(()=>{ toast(status?`บันทึกแล้ว: ${d.name} — ${status==="pass"?"ยืนยัน":"ตัดออกจากทีม"}`:`คืน ${d.name} กลับเข้าทีม`); })
    .catch(err=>{ reviews[id]=prev; render(); toast("บันทึกไม่สำเร็จ: "+(err&&err.message||err)); }); }
function sugRows(list){ return (list||[]).map((s,i)=>{ const it={idx:1000+i,group:"เพิ่มใหม่",name:String(s.name||"").trim(),cat:String(s.cat||"").trim(),fRaw:String(s.f||""),link:String(s.link||""),note:String(s.note||""),sug:true,by:String(s.by||"")}; it.f=num(it.fRaw); it.tier=tierOf(it.f); it.url=linkOf(it.link); it.artist=false; it.key="s:"+it.name.toLowerCase(); it.h=hash([it.cat,it.fRaw,it.link,it.note].join("|")); return it; }).filter(x=>x.name); }
function applyPayload(p){ const rows=parseGrid(p.grid||[]).concat(sugRows(p.suggestions)); if(!rows.length) throw new Error("empty");
  if(!baseline){ baseline={}; rows.forEach(d=>baseline[d.key]=d.h); try{ const s=JSON.parse(localStorage.getItem("kol_ladder_seen")||"null"); if(s&&typeof s==="object") baseline=s; }catch(e){} }
  data=rows; const m={}; (p.reviews||[]).forEach(r=>{ m[r.key]=r; }); reviews=m; POSTS={}; (p.posts||[]).forEach(x=>{ POSTS[x.key]=x; }); history=p.history||{}; if(Array.isArray(p.reasons)&&p.reasons.length) REASONS=p.reasons; render(); if(TAB==="pm"&&window.renderPM&&!(window.PM_BUSY&&window.PM_BUSY())) window.renderPM(); progDone(); setStamp(p.at||Date.now()); setStatus("on","LIVE · อัปเดตทุก 30 วิ"); showMsg(""); }
/* ---- suggestions ---- */
$("#suggest").onclick=()=>{ if(!reviewer){ askName(()=>$("#suggest").onclick()); return; } $("#smodal").hidden=false; setTimeout(()=>$("#s-name").focus(),50); };
$("#s-cancel").onclick=()=>{ $("#smodal").hidden=true; };
$("#s-ok").onclick=()=>{ const s={name:$("#s-name").value.trim(),link:$("#s-link").value.trim(),f:$("#s-f").value.trim(),cat:$("#s-cat").value.trim(),note:$("#s-note").value.trim(),by:reviewer,vid:VID};
  if(!s.name){ $("#s-name").focus(); return; } $("#s-ok").disabled=true;
  api("addSuggestion",[s]).then(()=>{ $("#s-ok").disabled=false; $("#smodal").hidden=true; ["s-name","s-link","s-f","s-cat","s-note"].forEach(i=>$("#"+i).value=""); toast("เพิ่มแล้ว: "+s.name); logEv("suggest",s.name); load(); })
    .catch(err=>{ $("#s-ok").disabled=false; toast("บันทึกไม่สำเร็จ: "+(err&&err.message||err)); }); };
/* ---- activity log (anonymous visitor id + events, batched) ---- */
let VID=""; try{ VID=localStorage.getItem("kol_vid")||""; if(!VID){ VID="v_"+Math.random().toString(36).slice(2,10)+Date.now().toString(36); localStorage.setItem("kol_vid",VID); } }catch(e){ VID="v_tmp"+Math.random().toString(36).slice(2,8); }
const META={ua:navigator.userAgent,screen:screen.width+"x"+screen.height,lang:navigator.language,tz:(Intl.DateTimeFormat().resolvedOptions().timeZone||""),ref:document.referrer||""};
const logQ=[]; const t0=Date.now();
function logEv(ev,detail){ logQ.push({t:Date.now(),vid:VID,who:reviewer||"",ev,detail:String(detail||"").slice(0,200),dur:Math.round((Date.now()-t0)/1000)}); if(logQ.length>=12) flushLog(); }
function flushLog(){ if(!logQ.length) return; const batch=logQ.splice(0,logQ.length); try{ api("logEvents",[batch,META]).catch(()=>{}); }catch(e){} }
setInterval(flushLog,20000); document.addEventListener("visibilitychange",()=>{ if(document.hidden){ logEv("hide"); flushLog(); } }); window.addEventListener("pagehide",()=>{ logEv("leave"); flushLog(); });
logEv("open",location.href.slice(0,120));
document.addEventListener("click",e=>{ const a=e.target.closest("a[href]"); if(a) logEv("link",a.href); });
let prog={t:null,v:0};
function ovSet(v,on){ const o=$("#ov"); o.hidden=!on; if(on){ o.firstElementChild.style.setProperty("--p",v); $("#ov-p").textContent=v+"%"; } }
function progStart(){ const el=$("#prog"); el.classList.remove("done"); prog.v=0; el.firstElementChild.style.width="0%"; clearInterval(prog.t); const t0=Date.now(); if(!data.length||prog.manual) ovSet(0,true);
  prog.t=setInterval(()=>{ const s=(Date.now()-t0)/1000; prog.v=Math.min(92,Math.round(100*(1-Math.exp(-s/4)))); el.firstElementChild.style.width=prog.v+"%"; setStatus("warn",`กำลังโหลดข้อมูล… ${prog.v}%`); if(!$("#ov").hidden) ovSet(prog.v,true); if(s>40){ clearInterval(prog.t); setStatus("warn","โหลดช้าผิดปกติ"); showMsg("โหลดนานเกิน 40 วินาที — ลองกดรีเฟรช หรือตรวจว่าสคริปต์ได้รับสิทธิ์เข้าถึงชีตแล้ว (เปิด Apps Script → รัน setup)"); } },200); }
function progDone(){ clearInterval(prog.t); prog.manual=false; const el=$("#prog"); el.firstElementChild.style.width="100%"; el.classList.add("done"); if(!$("#ov").hidden){ ovSet(100,true); setTimeout(()=>ovSet(100,false),350); } }
function skeleton(n){ const s=$("#skel"); if(!s) return; s.innerHTML=Array.from({length:n},(_,i)=>`<div><span style="width:28px"></span><span style="width:${120+((i*37)%90)}px"></span><span style="flex:1;max-width:${30+((i*53)%50)}%"></span><span style="width:50px"></span></div>`).join(""); }
function load(){ progStart(); setStatus("warn","กำลังโหลดข้อมูล… 0%"); api("getData",[]).then(p=>{ try{ applyPayload(p); loadAvatars(); }catch(e){ setStatus("warn","อ่านข้อมูลไม่ได้"); showMsg("อ่านข้อมูลจากชีตไม่ได้ — ตรวจรูปแบบตารางต้นทาง"); } })
  .catch(err=>{ clearInterval(prog.t); ovSet(0,false); const m=String(err&&err.message||err); if(/ยังไม่ได้รับอนุญาต|ถูกปฏิเสธ/.test(m)){ try{ localStorage.removeItem("kol_access"); }catch(e){} ACCESS=null; gateShow(/ปฏิเสธ/.test(m)?"gate-denied":"gate-form"); return; } setStatus("warn","โหลดไม่สำเร็จ"); showMsg("โหลดข้อมูลไม่สำเร็จ: "+m); }); }
$("#refresh").onclick=()=>{ prog.manual=true; load(); }; showName(); skeleton(8);
/* ===== ประตูหน้าแรก: ขอสิทธิ์ → ทีมงานอนุมัติ ===== */
let ACCESS=null; try{ ACCESS=JSON.parse(localStorage.getItem("kol_access")||"null"); }catch(e){}
const isAdmin=()=>!!(ACCESS&&ACCESS.admin);
function gateShow(id){ ["gate-form","gate-staff","gate-wait","gate-denied"].forEach(x=>$("#"+x).hidden=x!==id); $("#gate").hidden=false; }
function gateOpen(){ ovSet(0,false); clearInterval(prog.t); setStatus("",""); $("#gate").hidden=true; if(ACCESS&&ACCESS.name&&!reviewer){ reviewer=ACCESS.name; try{localStorage.setItem("kol_reviewer",reviewer);}catch(e){} showName(); } $("#adm-btn").hidden=!isAdmin(); load(); setInterval(()=>{ if(!document.hidden) load(); },30000); document.addEventListener("visibilitychange",()=>{ if(!document.hidden) load(); }); if(isAdmin()) { admCount(); setInterval(admCount,30000); } }
function gateSave(a){ ACCESS=a; try{ localStorage.setItem("kol_access",JSON.stringify(a)); }catch(e){} }
let gatePoll=null;
function gateWait(name,phone){ gateShow("gate-wait"); $("#g-who").textContent=`👤 ${name} · ${phone}`; clearInterval(gatePoll); let n=0;
  const check=()=>api("accessStatus",[{vid:VID}]).then(r=>{ n++; $("#g-st").textContent=`ตรวจสถานะอัตโนมัติทุก 10 วินาที · ตรวจแล้ว ${n} ครั้ง`; if(r&&r.status==="approved"){ clearInterval(gatePoll); gateSave({vid:VID,name:r.name||name,phone,admin:!!r.admin,at:Date.now()}); gateOpen(); } else if(r&&r.status==="denied"){ clearInterval(gatePoll); gateShow("gate-denied"); } }).catch(()=>{});
  gatePoll=setInterval(check,10000); }
$("#g-send").onclick=()=>{ const name=$("#g-name").value.trim(), phone=$("#g-phone").value.trim(); const err=t=>{ $("#g-err").textContent=t; $("#g-err").hidden=false; };
  if(name.length<2){ err("กรุณาใส่ชื่อ"); $("#g-name").focus(); return; } if(phone.replace(/\D/g,"").length<9){ err("กรุณาใส่เบอร์โทรให้ครบ"); $("#g-phone").focus(); return; }
  $("#g-err").hidden=true; $("#g-send").disabled=true; $("#g-send").textContent="กำลังส่ง…";
  api("requestAccess",[{vid:VID,name,phone,ua:navigator.userAgent.slice(0,120)}]).then(r=>{ $("#g-send").disabled=false; $("#g-send").textContent="ขอเข้าดูบอร์ด"; try{ localStorage.setItem("kol_gate_req",JSON.stringify({name,phone})); }catch(e){}
    if(r&&r.status==="approved"){ gateSave({vid:VID,name,phone,admin:!!r.admin,at:Date.now()}); gateOpen(); } else if(r&&r.status==="denied"){ gateShow("gate-denied"); } else gateWait(name,phone); })
  .catch(e=>{ $("#g-send").disabled=false; $("#g-send").textContent="ขอเข้าดูบอร์ด"; err("ส่งคำขอไม่สำเร็จ: "+(e&&e.message||e)); }); };
["#g-name","#g-phone"].forEach(sel=>$(sel).addEventListener("keydown",e=>{ if(e.key==="Enter") $("#g-send").click(); }));
$("#g-staff-link").onclick=e=>{ e.preventDefault(); gateShow("gate-staff"); $("#g-sname").value=reviewer||""; setTimeout(()=>$("#g-code").focus(),50); };
$("#g-back").onclick=e=>{ e.preventDefault(); gateShow("gate-form"); };
$("#g-staff-ok").onclick=()=>{ const code=$("#g-code").value.trim(), name=$("#g-sname").value.trim(); const err=t=>{ $("#g-serr").textContent=t; $("#g-serr").hidden=false; }; if(!/^\d{4,12}$/.test(code)){ err("ใส่รหัสทีมงาน (ตัวเลข 4–12 หลัก)"); return; } if(!name){ err("กรุณาใส่ชื่อ"); return; }
  $("#g-staff-ok").disabled=true; api("staffLogin",[{vid:VID,code,name}]).then(r=>{ $("#g-staff-ok").disabled=false; if(!r||!r.ok){ err((r&&r.msg)||"รหัสไม่ถูกต้อง"); return; } gateSave({vid:VID,name,phone:"",admin:true,at:Date.now()}); reviewer=name; try{localStorage.setItem("kol_reviewer",name);}catch(e){} showName(); gateOpen(); }).catch(e=>{ $("#g-staff-ok").disabled=false; err("ตรวจรหัสไม่สำเร็จ: "+(e&&e.message||e)); }); };
["#g-code","#g-sname"].forEach(sel=>$(sel).addEventListener("keydown",e=>{ if(e.key==="Enter") $("#g-staff-ok").click(); }));
$("#g-retry").onclick=()=>gateShow("gate-form");
/* admin: คำขอเข้าดู */
function admCount(){ api("listAccess",[{vid:VID}]).then(list=>{ const n=(list||[]).filter(x=>x.status==="pending").length; $("#adm-n").textContent=n; $("#adm-btn").classList.toggle("hot",n>0); }).catch(()=>{}); }
$("#adm-btn").onclick=()=>{ $("#amodal").hidden=false; $("#alist").textContent="กำลังโหลด…"; api("listAccess",[{vid:VID}]).then(list=>{ list=list||[]; const pend=list.filter(x=>x.status==="pending"), rest=list.filter(x=>x.status!=="pending").slice(0,20);
    const row=x=>`<div class="req${x.status!=="pending"?" done":""}"><div class="avc">${esc(String(x.name||"?").trim().slice(0,1))}</div><div><div class="nm">${esc(x.name)}${x.role==="admin"?" · ทีมงาน":""}</div><div class="ph">${esc(x.phone||"")}${x.phone?" · ":""}ขอเมื่อ ${new Date(x.at).toLocaleString("th-TH",{dateStyle:"short",timeStyle:"short"})}${x.ua?" · "+esc(x.ua):""}</div></div>${x.status==="pending"?`<div class="acts"><button class="btn primary" data-v="${esc(x.vid)}" data-s="approved">อนุมัติ</button><button class="btn" data-v="${esc(x.vid)}" data-s="denied">ปฏิเสธ</button></div>`:`<div class="tag${x.status==="approved"?"":" no"}">${x.status==="approved"?"✓ อนุมัติ":"✗ ปฏิเสธ"}${x.by?" โดย "+esc(x.by):""}${x.decidedAt?" "+new Date(x.decidedAt).toLocaleTimeString("th-TH",{hour:"2-digit",minute:"2-digit"}):""}</div>`}</div>`;
    $("#alist").innerHTML=(pend.length?`<div class="gh">รออนุมัติ ${pend.length}</div>`+pend.map(row).join(""):`<div class="empty">ไม่มีคำขอค้าง</div>`)+(rest.length?`<div class="gh">ล่าสุด</div>`+rest.map(row).join(""):"");
    $("#alist").querySelectorAll("button[data-v]").forEach(b=>b.onclick=()=>{ b.disabled=true; api("setAccess",[{vid:VID,target:b.dataset.v,status:b.dataset.s,by:reviewer||ACCESS.name}]).then(()=>{ toast(b.dataset.s==="approved"?"อนุมัติแล้ว — หน้าของเขาจะเปิดเอง":"ปฏิเสธแล้ว"); logEv("access",b.dataset.s+" "+b.dataset.v); $("#adm-btn").click(); admCount(); }).catch(err=>{ b.disabled=false; toast("ไม่สำเร็จ: "+(err&&err.message||err)); }); }); }).catch(err=>{ $("#alist").textContent="โหลดไม่สำเร็จ: "+(err&&err.message||err); }); };
$("#a-close").onclick=()=>{ $("#amodal").hidden=true; }; $("#amodal").addEventListener("click",e=>{ if(e.target.id==="amodal") $("#amodal").hidden=true; });
/* ลิงก์อนุมัติจาก LINE: ?acc=<vid>&s=a|d&t=<sig> */
(function(){ let u; try{ u=new URLSearchParams(location.search); }catch(e){ return; } const vid=u.get("acc"); if(!vid) return; const status=u.get("s")==="d"?"denied":"approved";
  try{ history.replaceState(null,"",location.pathname); }catch(e){}
  const ov=document.createElement("div"); ov.className="modal lnk-ov"; ov.innerHTML=`<div class="card lnk"><div class="lnk-i">⏳</div><h3>กำลังบันทึก…</h3><p class="sub"></p><button type="button" class="btn primary">ตกลง</button></div>`; document.body.appendChild(ov);
  const set=(i,h,p)=>{ ov.querySelector(".lnk-i").textContent=i; ov.querySelector("h3").textContent=h; ov.querySelector(".sub").textContent=p||""; };
  ov.querySelector("button").onclick=()=>ov.remove();
  api("approveByLink",[{vid,status,t:u.get("t")||""}]).then(r=>{ if(!r||!r.ok){ set("⚠️",(r&&r.msg)||"ลิงก์ไม่ถูกต้อง"); return; }
    if(r.already) set("ℹ️",`${r.name} ${r.status==="approved"?"ได้รับอนุมัติ":r.status==="denied"?"ถูกปฏิเสธ":"มีสถานะ "+r.status} อยู่แล้ว`,"ไม่ได้เปลี่ยนอะไรค่ะ");
    else set(r.status==="approved"?"✅":"❌",`${r.status==="approved"?"อนุมัติ":"ปฏิเสธ"} ${r.name} แล้ว`,r.status==="approved"?"หน้าบอร์ดของเขาจะเปิดเองภายใน 10 วินาทีค่ะ":"เขาจะเห็นข้อความว่าคำขอถูกปฏิเสธค่ะ"); })
  .catch(err=>set("⚠️","บันทึกไม่สำเร็จ",String(err&&err.message||err))); })();
/* ดาวน์โหลด Excel: อ่านอย่างเดียว ไม่เขียนอะไรลงชีต */
function exportRows(){ const sorted=[...data].sort((a,b)=>(b.f||0)-(a.f||0)||a.idx-b.idx); const T=Object.fromEntries(TIERS.map(t=>[t.k,t.n+" "+t.d]));
  return sorted.map((d,i)=>{ const rv=rvOf(d), R=reviews[rid(d)]||{}, c=condOf(d), z=zoomRec(d);
    return {"ลำดับ":i+1,"ชื่อ KOL":d.name,"ระดับ":T[d.tier]||"","ผู้ติดตาม":d.f||"","หมวด":d.cat||"","ผู้แนะนำ (Code)":codeSoft(d.code)?AGENCY+" แนะนำ":codeLabel(d.code),
      "ผลพิจารณา":rv==="pass"?"ผ่าน":rv==="fail"?"ตัดออก":"ยังไม่ได้ดู","ตัดสินโดย":rv?(R.by||""):"","เหตุผล (ถ้าตัดออก)":rv==="fail"?(R.reason||""):"",
      "เงื่อนไขรับงาน":c?(c.t||[]).concat(c.x?[c.x]:[]).join(", "):"",
      "ระยะ / งาน":phasesOf(d).map(n=>(phOf(n)||{}).short||n).join(", "),"วันโพสต์":datesOf(d).map(lbl).join(", "),"ลิงก์":d.link||"","เพิ่มใหม่โดย":d.sug?(d.by||"ลูกค้า"):""}; }); }
function xlsxLib(){ if(window.XLSX) return Promise.resolve(window.XLSX); return new Promise((ok,no)=>{ const sc=document.createElement("script"); sc.src="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js"; sc.onload=()=>window.XLSX?ok(window.XLSX):no(new Error("xlsx")); sc.onerror=()=>no(new Error("xlsx")); document.head.appendChild(sc); }); }
function downloadExcel(){ if(!data.length){ toast("ยังโหลดข้อมูลไม่เสร็จ"); return; } const rows=exportRows(), stamp=new Date().toLocaleString("sv-SE",{timeZone:"Asia/Bangkok"}).slice(0,16).replace(/[: ]/g,"-"), fn=`KOL-Board-${(CFG.FILE_TAG||"5Sense")}-${stamp}`; logEv("export","xlsx "+rows.length);
  const np=rows.filter(r=>r["ผลพิจารณา"]==="ผ่าน").length, nf=rows.filter(r=>r["ผลพิจารณา"]==="ตัดออก").length;
  const sum=[["KOL Approval Board · "+(CFG.BRAND||"")],["ดึงข้อมูลเมื่อ",new Date().toLocaleString("th-TH",{timeZone:"Asia/Bangkok"})],["KOL ทั้งหมด",rows.length],["ผ่าน",np],["ตัดออก",nf],["ยังไม่ได้ดู",rows.length-np-nf]];
  xlsxLib().then(X=>{ const wb=X.utils.book_new(); const ws=X.utils.json_to_sheet(rows); ws["!cols"]=Object.keys(rows[0]).map(k=>({wch:Math.min(40,Math.max(k.length+2,...rows.map(r=>String(r[k]).length+2)))})); ws["!autofilter"]={ref:ws["!ref"]};
      X.utils.book_append_sheet(wb,ws,"รายชื่อ KOL"); const s2=X.utils.aoa_to_sheet(sum); s2["!cols"]=[{wch:22},{wch:28}]; X.utils.book_append_sheet(wb,s2,"สรุป"); X.writeFile(wb,fn+".xlsx"); toast("ดาวน์โหลด Excel แล้ว"); })
    .catch(()=>{ const keys=Object.keys(rows[0]); const q=v=>`"${String(v).replace(/"/g,'""')}"`; const csv="\ufeff"+[keys.map(q).join(",")].concat(rows.map(r=>keys.map(k=>q(r[k])).join(","))).join("\r\n");
      const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"})); a.download=fn+".csv"; document.body.appendChild(a); a.click(); a.remove(); toast("ดาวน์โหลดเป็นไฟล์ CSV (เปิดด้วย Excel ได้)"); }); }
$("#xls").onclick=downloadExcel;
/* เริ่มต้น */
if(ACCESS&&ACCESS.vid===VID){ gateOpen(); } else { gateShow("gate-form"); try{ const q=JSON.parse(localStorage.getItem("kol_gate_req")||"null"); if(q){ $("#g-name").value=q.name||""; $("#g-phone").value=q.phone||""; api("accessStatus",[{vid:VID}]).then(r=>{ if(r&&r.status==="approved"){ gateSave({vid:VID,name:r.name||q.name,phone:q.phone,admin:!!r.admin,at:Date.now()}); gateOpen(); } else if(r&&r.status==="pending") gateWait(q.name,q.phone); }).catch(()=>{}); } }catch(e){} }
window.KOL={$,esc,setTab,logEv,flushLog,api,toast,render,posts:()=>POSTS,reviewer:()=>reviewer,tab:()=>TAB}; // ให้ planmedia.js ใช้
})();
