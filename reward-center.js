/* Star Island reward center v2 – all monetary changes use an idempotent local ledger. */
const REWARD_VERSION=2, STAR_RATE=20;
const REWARD_MILESTONES=[10,20,35,60,100];
const LEGACY_EXTRA_GOALS={'berry-shortcake':{metric:'reading',goal:20,label:'英语阅读答对 20 道不同题'},'coral-seahorse':{metric:'english',goal:70,label:'英语累计答对 70 道不同题'}};
let rewardRevision=0,rewardConflict=false,rewardDialog=null,teacherUntil=0,teacherFailed=0,teacherLockedUntil=0,teacherTarget='reward-manager';
function rewardToday(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())}
function rewardId(){return typeof crypto!=='undefined'&&typeof crypto.randomUUID==='function'?crypto.randomUUID():Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)}
function goodInt(x){return Number.isSafeInteger(x)&&x>=0}
function safeCount(x){return goodInt(x)?x:0}
function isRecord(o){return !!o&&typeof o==='object'&&!Array.isArray(o)}
function migrateRewards(v){
 if(v.rewardVersion===REWARD_VERSION)return v;
 v.points=safeCount(v.points);v.gems=safeCount(v.gems);v.earned=Math.max(v.points,safeCount(v.earned));
 v.rewardVersion=REWARD_VERSION;v.walletId=rewardId();v.rev=safeCount(v.rev);v.rewardBaseline={points:v.points,gems:v.gems,earned:v.earned};
 v.rewardEvents=[];v.studyDays={};v.subjectStreaks={math:0,english:0};
 v.redemptions=(Array.isArray(v.redemptions)?v.redemptions:[]).filter(x=>x?.name&&goodInt(x.cost)).map((x,i)=>({...x,id:'historic-'+i,kind:'historic',status:'historic'}));
 return v
}
function readRewardRevision(){try{return safeCount(JSON.parse(localStorage.getItem(KEY)||'null')?.rev)}catch(_){return 0}}
function rewardCheck(){
 if(rewardConflict||readRewardRevision()!==rewardRevision){
 rewardConflict=true;showDialog('<h2>另一窗口更新了学习进度</h2><p>请刷新后继续，避免旧窗口覆盖积分、错题和兑换记录。</p><div class="quiz-actions"><button class="primary" data-action="reward-reload">刷新并同步</button></div>');return false
 }return true
}
function saveRewardState(){
 if(!rewardCheck())return false;
 const old=state.rev;state.rev=rewardRevision+1;
 try{localStorage.setItem(KEY,JSON.stringify(state));rewardRevision=state.rev;updateStats();return true}
 catch(_){state.rev=old;toast('本设备无法保存进度，请及时导出学习记录。');updateStats();return false}
}
function walletChange(id,type,label,stars=0,gems=0){
 if(!Number.isSafeInteger(stars)||!Number.isSafeInteger(gems)||state.rewardEvents.some(e=>e.id===id))return false;
 let p=state.points+stars,g=state.gems+gems,earned=state.earned+Math.max(stars,0);
 if(!goodInt(p)||!goodInt(g)||!goodInt(earned))return false;
 state.points=p;state.gems=g;state.earned=earned;
 state.rewardEvents.push({id,type,label,stars,gems,at:new Date().toISOString(),points:p,diamonds:g,earned});
 return true
}
function rewardCommit(work){
 if(!rewardCheck())return false;
 const before=JSON.stringify(state);
 try{
 if(!work()){state=JSON.parse(before);return false}
 if(!persist()){state=JSON.parse(before);updateStats();return false}
 return true
 }catch(_){state=JSON.parse(before);updateStats();toast('操作未保存，请稍后再试');return false}
}
function todayStudy(){
 return state.studyDays[rewardToday()]||{math:[],english:[],corrections:[],review:[]}
}
function noteStudy(sub,id,kind){
 const date=rewardToday();const d=state.studyDays[date]||(state.studyDays[date]={math:[],english:[],corrections:[],review:[]});
 let arr=d[kind==='first'?sub:kind==='correction'?'corrections':'review'];
 if(!arr.includes(id))arr.push(id);
 let bonus=0;
 for(const [key,goal,n,label] of [['math',10,3,'数学新题挑战'],['english',10,3,'英语新题挑战'],['corrections',3,2,'错题修复挑战']]){
 if(d[key].length>=goal&&walletChange('daily:'+date+':'+key,'challenge',label,n,0))bonus+=n
 }
 return bonus
}
function signedToday(){return !!state.signed[rewardToday()]}
function eligibleSign(){let d=todayStudy();return d.math.length+d.english.length+d.corrections.length+d.review.length>0}
function rewardSign(){
 let date=rewardToday();
 if(signedToday()){toast('今天已经签到啦！');return}
 if(!eligibleSign()){toast('先完成一道新题或订正，再领取签到星星');return}
 if(rewardCommit(()=>{if(!walletChange('sign:'+date,'sign','学习签到',2,0))return false;state.signed[date]=true;award('first-sign','初次登岛');return true})){
 render();toast('签到成功，获得 2 星星！')
 }
}
function rewardAnswer(q,s,status,answer,extra={}){
 let prev=state.log[s.id],credited=rankCredited(s.id),newCorrect=status==='correct'&&!credited;
 let first=newCorrect&&!prev,stars=newCorrect?(first?2:1):0;
 let record={status,answer,at:new Date().toISOString(),attempts:(prev?.attempts||0)+1,rewarded:!!credited||newCorrect,firstTry:prev?prev.firstTry:first,...extra,rewardStars:0,rewardBonus:0};
 state.log[s.id]=record;
 if(status==='correct'){
   if(newCorrect&&walletChange('answer:'+s.id,'answer',rankName(q.sub)+(first?'首答正确':'错题订正')+' · '+s.id,stars,0)){
     record.rewardStars=stars;record.rewardBonus=noteStudy(q.sub,s.id,first?'first':'correction')
   }else if(credited&&RANK_STEPS[q.sub].every(rankCredited)){noteStudy(q.sub,s.id,'review')}
   if(state.errors[s.id]){state.errors[s.id].active=false;state.errors[s.id].resolved=record.at}
   if(first){
     let n=++state.subjectStreaks[q.sub];state.streak=n;state.bestStreak=Math.max(state.bestStreak||0,n);
     if(n===5&&award('streak5','五星连胜',1))toast('五星连胜！获得 1 钻石');
     if(n===10&&award('streak10','十连胜',1))toast('十连胜！获得 1 钻石')
   }
 }
 if(status==='wrong'||status==='skipped'){
   if(!credited){state.subjectStreaks[q.sub]=0;state.streak=0}
   let err=state.errors[s.id]||{count:0};state.errors[s.id]={...err,active:true,count:(err.count||0)+1,lastAnswer:answer,at:record.at}
 }
 const earnedRank=status==='correct'&&RANK_STEP_SETS[q.sub]?.has(s.id)?grantCatRanks(q.sub):[];
 const newSpace=status==='correct'?syncSpaceBadges():[],newLegacy=status==='correct'?syncLegacyRewards():[];
 persist();
 if(earnedRank.length)celebrateCatRank(q.sub,earnedRank);else if(newSpace.length+newLegacy.length)toast('新徽章：'+[...newSpace,...newLegacy].slice(0,3).join('、'));else if(record.rewardBonus)toast('挑战完成！额外获得 '+record.rewardBonus+' 星星');
 return record
}
function legacyCounts(){
 let math=0,english=0,reading=0,vocab=0;const cats={math:{},english:{}};
 for(const sub of ['math','english'])for(const id of RANK_STEPS[sub])if(rankCredited(id)){
 let c=stepMap[id].q.cat;cats[sub][c]=(cats[sub][c]||0)+1;
 if(sub==='math')math++;else{english++;if(c===5)reading++;if(c===0)vocab++}
 }
 return {math,english,reading,vocab,both:Math.min(math,english),cats}
}
function catRankTotal(sub,cat){return RANK_STEPS[sub].filter(id=>stepMap[id].q.cat===cat).length}
function legacyExtraKey(id){return 'legacy-badge-v2-'+id}
function syncLegacyRewards(){
 let got=[],c=legacyCounts();
 for(const sub of ['math','english'])for(let cat=0;cat<(sub==='math'?M:E).length;cat++){
 const total=catRankTotal(sub,cat);
 if(total&&c.cats[sub][cat]===total&&award('level-'+sub+'-'+cat,(sub==='math'?M:E)[cat]+'徽章',1))got.push((sub==='math'?M:E)[cat]+'徽章')
 }
 for(let i=0;i<REWARD_MILESTONES.length;i++)if(c.both>=REWARD_MILESTONES[i]&&award('day'+i,'双科探索 · 各 '+REWARD_MILESTONES[i]+' 题',1))got.push('双科探索 '+REWARD_MILESTONES[i]);
 if(c.vocab>=5&&award('match5','词汇配对高手',1))got.push('词汇配对高手');
 for(const [id,g] of Object.entries(LEGACY_EXTRA_GOALS))if(c[g.metric]>=g.goal&&award(legacyExtraKey(id),LEGACY_BADGES.badges.find(b=>b.id===id).name))got.push(LEGACY_BADGES.badges.find(b=>b.id===id).name);
 return got
}
function legacyBadgeKey(id){
 return Object.keys(LEGACY_AWARDS).find(k=>LEGACY_AWARDS[k]===id)||legacyExtraKey(id)
}
function legacyOwned(id){return !!state.awards[legacyBadgeKey(id)]}
function legacyOffer(b,c){
 const key=legacyBadgeKey(b.id);if(legacyOwned(b.id))return {label:'已收藏',owned:true};
 if(/^day[0-4]$/.test(key)){let goal=REWARD_MILESTONES[+key.slice(3)];return {label:'双科各答对 '+goal+' 道不同题',progress:[Math.min(c.both,goal),goal]}}
 if(key==='first-sign')return {label:'完成一次学习签到'}
 if(key==='streak5'||key==='streak10')return {label:'同一学科新题 '+key.slice(6)+' 连胜'}
 if(key==='match5')return {label:'英语词义答对 5 道不同题',progress:[Math.min(c.vocab,5),5]}
 if(key.startsWith('level-')){
 let [,sub,cat]=key.split('-'),total=catRankTotal(sub,+cat),n=c.cats[sub][cat]||0;
 return {label:(sub==='math'?M:E)[cat]+' · 全部答对',progress:[n,total]}
 }
 let g=LEGACY_EXTRA_GOALS[b.id];if(g)return {label:g.label,progress:[Math.min(c[g.metric],g.goal),g.goal]};
 if(goodInt(b.cost)&&b.cost>0)return {label:'限定徽章',cost:b.cost};
 return {label:'原版收藏'}
}
function fullLegacyAlbum(){
 let c=legacyCounts();
 return LEGACY_BADGES.series.map(g=>{
 let bs=LEGACY_BADGES.badges.filter(b=>b.series===g.id);
 return '<section class="legacy-album-group" data-series="'+esc(g.id)+'"><div class="space-album-head"><h3>'+esc(g.name)+'</h3><span class="space-collection-count">'+bs.filter(b=>legacyOwned(b.id)).length+' / '+bs.length+'</span></div><div class="badges">'+bs.map(b=>{
 const o=legacyOffer(b,c),p=o.progress;
 const action=o.owned?'<span class="reward-owned">已收藏</span>':o.cost?'<button class="secondary badge-buy" data-action="legacy-buy" data-id="'+esc(b.id)+'" '+(state.gems<o.cost?'disabled':'')+'>'+o.cost+' 钻石兑换</button>':p?'<div class="reward-mini-track"><i style="width:'+Math.min(100,p[1]?p[0]/p[1]*100:0)+'%"></i></div><span class="tiny">'+p[0]+' / '+p[1]+'</span>':'<span class="tiny">待解锁</span>';
 return '<article class="badge-card reward-legacy-card '+(o.owned?'collected':'')+'">'+legacyMedal(b.id,false)+'<strong>'+esc(b.name)+'</strong><span class="tiny reward-badge-label">'+esc(o.label)+'</span>'+action+'</article>'
 }).join('')+'</div></section>'
 }).join('')
}
function prepRewardDialog(kind,id,cost){
 rewardDialog={kind,id,cost,token:rewardId()};return rewardDialog.token
}
function takeRewardDialog(kind,id,token){
 const d=rewardDialog;if(!d||d.kind!==kind||d.id!==id||d.token!==token)return null;
 rewardDialog=null;return d
}
function askLegacyBadge(id){
 const b=LEGACY_BADGES.badges.find(x=>x.id===id),o=b&&legacyOffer(b,legacyCounts());if(!o?.cost||legacyOwned(id)||state.gems<o.cost)return;
 const t=prepRewardDialog('legacy',id,o.cost);
 showDialog('<h2>收藏 '+esc(b.name)+'？</h2><div class="space-dialog-art">'+legacyMedal(id,false)+'</div><p>消耗 '+o.cost+' 钻石，永久收入徽章图鉴。</p><div class="quiz-actions"><button class="plain" data-action="close">取消</button><button class="primary" data-action="legacy-buy-confirm" data-id="'+esc(id)+'" data-token="'+t+'">确认兑换</button></div>')
}
function buyLegacyBadge(id,token){
 const d=takeRewardDialog('legacy',id,token),b=LEGACY_BADGES.badges.find(x=>x.id===id),o=b&&legacyOffer(b,legacyCounts());if(!d||!o?.cost||o.cost!==d.cost||legacyOwned(id))return;
 if(rewardCommit(()=>walletChange('badge:'+legacyExtraKey(id),'badge','收藏 '+b.name,0,-o.cost)&&award(legacyExtraKey(id),b.name)&&addRedemption(id,b.name,o.cost,'badge','claimed'))){closeDialog();render();toast('已收藏：'+b.name)}
}
function askSpaceBadge(id){
 const b=SPACE_BADGES.find(x=>x.id===id&&x.cost);if(!b||spaceOwned(b)||state.gems<b.cost)return;
 const t=prepRewardDialog('space',id,b.cost);
 showDialog('<h2>收藏 '+esc(b.name)+'？</h2><div class="space-dialog-art"><span class="space-art" data-space-art="'+b.art+'" aria-hidden="true"></span></div><p>消耗 '+b.cost+' 钻石，永久收入徽章图鉴。</p><div class="quiz-actions"><button class="plain" data-action="close">取消</button><button class="primary" data-action="space-redeem-confirm" data-id="'+b.id+'" data-token="'+t+'">确认兑换</button></div>')
}
function buySpaceBadge(id,token){
 const d=takeRewardDialog('space',id,token),b=SPACE_BADGES.find(x=>x.id===id&&x.cost);
 if(!d||!b||d.cost!==b.cost||spaceOwned(b))return;
 if(rewardCommit(()=>walletChange('badge:'+spaceKey(b),'badge','收藏 '+b.name,0,-b.cost)&&award(spaceKey(b),b.name)&&addRedemption(id,b.name,b.cost,'badge','claimed'))){closeDialog();render();toast('已收藏：'+b.name)}
}
function askExchange(){
 let max=Math.floor(state.points/STAR_RATE);if(max<1)return;
 const t=prepRewardDialog('exchange','diamonds',STAR_RATE);
 showDialog('<h2>星星兑换钻石</h2><p>20 星星兑换 1 钻石，最多可兑换 '+max+' 颗。</p><div class="field spaced"><label for="gemAmount">兑换数量</label><input type="number" id="gemAmount" min="1" max="'+max+'" value="1"></div><div class="quiz-actions"><button class="plain" data-action="close">取消</button><button class="primary" data-action="exchange-confirm" data-token="'+t+'">确认兑换</button></div>')
}
function exchangeReward(token){
 const n=Number($('#gemAmount')?.value),d=rewardDialog;
 if(!Number.isSafeInteger(n)||n<1||n>Math.floor(state.points/STAR_RATE)){toast('请输入有效的兑换数量');return}
 if(!d||!takeRewardDialog('exchange','diamonds',token))return;
 if(rewardCommit(()=>walletChange('exchange:'+token,'exchange','星星兑换 '+n+' 颗钻石',-n*STAR_RATE,n))){closeDialog();render();toast('兑换成功，获得 '+n+' 钻石！')}
}
function addRedemption(rewardIdValue,name,cost,kind,status,id=rewardId()){
 state.redemptions.push({id,rewardId:rewardIdValue,name,cost,kind,status,at:new Date().toISOString()});return true
}
function pendingRequest(id){return state.redemptions.some(x=>x.kind==='real'&&x.status==='pending'&&x.rewardId===id)}
function askRealReward(id){
 const r=state.rewardList.find(x=>x.id===id&&!x.archived);if(!r||pendingRequest(id)||state.gems<r.cost)return;
 const t=prepRewardDialog('real',id,r.cost);
 showDialog('<h2>申请兑换小奖励</h2><p>'+esc(r.name)+' · '+r.cost+' 钻石</p><p class="muted">提交后暂扣钻石，等老师确认领取；若老师取消申请，钻石会原数退回。</p><div class="quiz-actions"><button class="plain" data-action="close">取消</button><button class="primary" data-action="real-confirm" data-id="'+esc(id)+'" data-token="'+t+'">提交申请</button></div>')
}
function requestRealReward(id,token){
 const d=takeRewardDialog('real',id,token),r=state.rewardList.find(x=>x.id===id&&!x.archived);if(!d||!r||r.cost!==d.cost||pendingRequest(id))return;
 if(rewardCommit(()=>walletChange('request:'+token,'request','申请 '+r.name,0,-r.cost)&&addRedemption(r.id,r.name,r.cost,'real','pending',token))){closeDialog();render();toast('已提交，等待老师确认领取')}
}
function settleRealReward(id,approve){
 if(!teacherAccess())return;
 const r=state.redemptions.find(x=>x.id===id&&x.kind==='real'&&x.status==='pending');if(!r)return;
 if(rewardCommit(()=>{
 if(!approve&&!walletChange('refund:'+r.id,'refund','退回 '+r.name,0,r.cost))return false;
 r.status=approve?'claimed':'rejected';r.settledAt=new Date().toISOString();return true
 })){closeDialog();render();toast(approve?'已确认领取':'已取消，钻石已退回')}
}
function teacherStore(){try{return JSON.parse(localStorage.getItem(KEY+':teacher-v2')||'null')}catch(_){return null}}
function teacherAccess(destination='reward-manager'){if(teacherUntil>Date.now())return true;teacherUntil=0;openTeacherGate(destination);return false}
async function teacherDigest(pin,salt){
 const bytes=new TextEncoder().encode(salt+':'+pin),hash=await crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
}
function openTeacherGate(destination='reward-manager'){
 teacherTarget=destination==='teacher'?'teacher':'reward-manager';
 if(teacherUntil>Date.now()){screen=teacherTarget;render();window.scrollTo(0,0);return}
 const saved=teacherStore(),setup=!saved;
 showDialog('<h2>'+ (setup?'老师设置管理口令':(teacherTarget==='teacher'?'老师复核':'老师奖励管理'))+'</h2><p class="muted">'+(setup?'首次请老师本人设置 6 位数字口令。仅在本浏览器保护奖励管理，不要告诉学生。':'输入老师设置的 6 位数字口令。')+'</p><div class="field spaced"><label for="rewardPin">管理口令</label><input id="rewardPin" type="password" inputmode="numeric" maxlength="6" autocomplete="off"></div>'+(setup?'<div class="field"><label for="rewardPinCheck">再次输入口令</label><input id="rewardPinCheck" type="password" inputmode="numeric" maxlength="6" autocomplete="off"></div>':'')+'<div class="quiz-actions"><button class="plain" data-action="close">取消</button><button class="primary" data-action="teacher-unlock">'+(setup?'设置并进入':'进入管理')+'</button></div>')
}
async function unlockRewardTeacher(){
 if(teacherLockedUntil>Date.now()){toast('口令尝试次数过多，请稍后重试');return}
 const old=teacherStore(),pin=$('#rewardPin')?.value||'';
 if(!/^\d{6}$/.test(pin)){toast('请输入 6 位数字口令');return}
 if(!old&&pin!==$('#rewardPinCheck')?.value){toast('两次口令不一致');return}
 const b=document.querySelector('[data-action="teacher-unlock"]');if(b)b.disabled=true;
 try{
 if(!crypto.subtle)throw Error();
 const salt=old?.salt||rewardId(),hash=await teacherDigest(pin,salt);
 if(old&&old.hash!==hash){teacherFailed++;if(teacherFailed>=5){teacherLockedUntil=Date.now()+60000;teacherFailed=0;toast('口令错误次数过多，1 分钟后再试')}else toast('口令不正确');return}teacherFailed=0;teacherLockedUntil=0;
 if(!old){if(teacherStore()){toast('口令已在其他窗口设置，请重新进入');return}localStorage.setItem(KEY+':teacher-v2',JSON.stringify({salt,hash}))}
 if(!rewardCheck())return;
 teacherUntil=Date.now()+10*60*1000;closeDialog();screen=teacherTarget;render();window.scrollTo(0,0)
 }catch(_){toast('无法设置口令，请使用支持 HTTPS 的浏览器')}finally{if(b)b.disabled=false}
}
function rewardManager(){
 if(teacherUntil<=Date.now()){screen='treasure';render();openTeacherGate();return}
 const pending=state.redemptions.filter(x=>x.kind==='real'&&x.status==='pending');
 A.innerHTML='<div class="section-title"><button class="back" data-action="teacher-lock">‹ 宝箱</button><h2>老师奖励管理</h2></div><div class="panel"><div class="flexline"><h3>待领取审核 '+pending.length+'</h3><span class="tiny">确认实际发放后再标记领取</span></div>'+ (pending.length?pending.map(x=>'<div class="reward-admin-row"><div><strong>'+esc(x.name)+'</strong><p class="tiny">'+x.cost+' 钻石 · '+rewardTime(x.at)+'</p></div><div class="reward-admin-actions"><button class="secondary" data-action="real-settle" data-id="'+esc(x.id)+'" data-value="reject">取消并退回</button><button class="primary" data-action="real-settle" data-id="'+esc(x.id)+'" data-value="claim">确认已领取</button></div></div>').join(''):'<p class="tiny spaced">目前没有待领取申请。</p>')+'</div><div class="heading"><h2>小奖励菜单</h2><button class="primary" data-action="reward-edit">+ 添加奖励</button></div><div class="panel">'+state.rewardList.map(r=>'<div class="reward-admin-row"><div><strong>'+esc(r.name)+'</strong><p class="tiny">'+r.cost+' 钻石'+(r.archived?' · 已下架':'')+'</p></div><div class="reward-admin-actions"><button class="secondary" data-action="reward-edit" data-id="'+esc(r.id)+'">编辑</button><button class="plain" data-action="reward-archive" data-id="'+esc(r.id)+'">'+(r.archived?'重新上架':'下架')+'</button></div></div>').join('')+'</div><p class="tiny spaced">调整价格不影响已提交的领取申请。新增普通小奖励可从 8 钻石起设置，具体由老师决定。</p>'+redemptionPanel(true)
}
function editReward(id){
 if(!teacherAccess())return;
 const r=state.rewardList.find(x=>x.id===id);
 showDialog('<h2>'+ (r?'编辑':'添加')+'小奖励</h2><div class="field spaced"><label for="rewardName">奖励名称</label><input id="rewardName" maxlength="40" value="'+esc(r?.name||'')+'" placeholder="例如：选择一次亲子活动"></div><div class="field spaced"><label for="rewardCost">所需钻石</label><input id="rewardCost" type="number" min="1" max="100" value="'+(r?.cost||8)+'"></div><div class="quiz-actions"><button class="plain" data-action="close">取消</button><button class="primary" data-action="reward-save" data-id="'+esc(r?.id||'')+'">保存奖励</button></div>')
}
function saveEditedReward(id){
 if(!teacherAccess())return;
 const n=$('#rewardName')?.value.trim(),cost=Number($('#rewardCost')?.value);
 if(!n||n.length>40||!Number.isSafeInteger(cost)||cost<1||cost>100){toast('请输入名称和 1–100 的整数钻石');return}
 if(state.rewardList.some(x=>x.id!==id&&!x.archived&&x.name===n)){toast('同名奖励已经存在');return}
 if(rewardCommit(()=>{let r=state.rewardList.find(x=>x.id===id);if(r){r.name=n;r.cost=cost}else state.rewardList.push({id:'r-'+rewardId(),name:n,cost});return true})){closeDialog();render();toast('已保存')}
}
function archiveReward(id){
 if(!teacherAccess())return;let r=state.rewardList.find(x=>x.id===id);if(!r)return;
 if(rewardCommit(()=>{r.archived=!r.archived;return true})){render();toast(r.archived?'已下架':'已重新上架')}
}
function askSettle(id,approve){
 if(!teacherAccess())return;
 const r=state.redemptions.find(x=>x.id===id&&x.kind==='real'&&x.status==='pending');if(!r)return;
 showDialog('<h2>'+ (approve?'确认已实际发放？':'取消这次兑换？')+'</h2><p>'+esc(r.name)+' · '+r.cost+' 钻石</p><p class="muted">'+(approve?'只有实际领取后才确认。':'取消会退回全部钻石。')+'</p><div class="quiz-actions"><button class="plain" data-action="close">返回</button><button class="primary" data-action="real-settle-confirm" data-id="'+esc(id)+'" data-value="'+(approve?'claim':'reject')+'">确认</button></div>')
}
function rewardTime(at){try{return new Date(at).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false})}catch(_){return ''}}
function redemptionPanel(admin=false){
 const all=[...state.redemptions].reverse(), status={pending:'待老师确认',claimed:'已领取 / 收藏',rejected:'已取消 · 已退款',historic:'历史兑换'};
 return '<details class="reward-ledger panel" '+(admin?'open':'')+'><summary>兑换记录 <span>'+all.length+' 条</span></summary>'+ (all.length?'<div class="reward-history">'+all.map(x=>'<div class="reward-history-row"><div><strong>'+esc(x.name)+'</strong><p class="tiny">'+rewardTime(x.at)+' · '+x.cost+' 钻石</p></div><span class="reward-status '+esc(x.status||'historic')+'">'+esc(x.status==='claimed'?(x.kind==='badge'?'已收藏':'已领取'):(status[x.status]||'历史兑换'))+'</span></div>').join('')+'</div>':'<p class="tiny spaced">还没有兑换记录。</p>')+'</details>'
}
function rewardLedger(){
 const e=[...state.rewardEvents].reverse(),fmt=(n,unit)=>n?(n>0?'+':'')+n+' '+unit:'';
 return '<details class="reward-ledger panel"><summary>星星与钻石流水 <span>'+e.length+' 条</span></summary><p class="tiny">升级前余额原样保留；从本次升级开始记录每笔变化。</p>'+(e.length?'<div class="reward-history">'+e.map(x=>'<div class="reward-history-row"><div><strong>'+esc(x.label)+'</strong><p class="tiny">'+rewardTime(x.at)+'</p></div><div class="reward-ledger-delta '+(x.stars+x.gems<0?'minus':'')+'">'+[fmt(x.stars,'星星'),fmt(x.gems,'钻石')].filter(Boolean).join(' / ')+'</div></div>').join('')+'</div>':'<p class="tiny spaced">暂无新增流水。</p>')+'</details>'
}
function rewardTop(){
 let d=todayStudy(),collected=LEGACY_BADGES.badges.filter(b=>legacyOwned(b.id)).length+SPACE_BADGES.filter(spaceOwned).length,pending=state.redemptions.filter(x=>x.kind==='real'&&x.status==='pending').length;
 const tasks=[['数学新题',d.math.length,10,3,'math'],['英语新题',d.english.length,10,3,'english'],['错题修复',d.corrections.length,3,2,'fix']];
 return '<section class="reward-vault"><div class="reward-vault-head"><div class="art-heading">'+islandArt(7,'art-title')+'<h2>我的星光宝箱</h2></div><button class="secondary" data-action="sign" '+(signedToday()||!eligibleSign()?'disabled':'')+'>'+ (signedToday()?'今日已签到':eligibleSign()?'领取签到星星 +2':'新题答对后签到')+'</button></div><div class="reward-balance-grid"><div class="reward-balance stars">'+islandArt(9,'art-inline')+'<strong>'+state.points+'</strong><span>可用星星</span></div><div class="reward-balance gems">'+islandArt(10,'art-inline')+'<strong>'+state.gems+'</strong><span>可用钻石</span></div><div class="reward-balance collection">'+islandArt(7,'art-inline')+'<strong>'+collected+' / 43</strong><span>徽章收藏</span></div></div><div class="reward-vault-foot"><span>累计获得 '+state.earned+' 星星'+(pending?' · '+pending+' 项待领取':'')+'</span><button class="primary" data-action="gem-exchange" '+(state.points<STAR_RATE?'disabled':'')+'>20 星星换 1 钻石</button></div></section><div class="heading"><h2>今日学习挑战</h2><p>完成自动领取，每日各限一次</p></div><section class="reward-task-grid">'+tasks.map(([name,n,goal,stars,type])=>'<article class="reward-task '+type+'"><div class="reward-task-head"><strong>'+name+'</strong><span class="reward-task-prize">'+(n>=goal?'已达成':'+'+stars+' 星星')+'</span></div><div class="reward-task-value">'+Math.min(n,goal)+' <span>/ '+goal+' 题</span></div><div class="reward-mini-track"><i style="width:'+Math.min(n/goal*100,100)+'%"></i></div></article>').join('')+'</section><details class="reward-rules"><summary>怎样获得奖励？</summary><div><p>新题一次答对 +2 星星；错题或跳过后首次订正 +1；已经答对的题反复练习不再得星。错题不倒扣星星，数学、英语连胜分别记录。</p><p>段位按答对过的不同题累计，重复作答、消费星星或钻石不会改变已获得的段位。徽章只能收藏一次。</p></div></details>'
}
function realRewardShop(){
 const active=state.rewardList.filter(x=>!x.archived);
 return '<div class="heading"><h2>兑换小奖励</h2><button class="secondary" data-action="reward-manage">老师管理</button></div><p class="tiny reward-shop-intro">申请后暂扣钻石，老师确认实际领取；取消会原数退回。</p><div class="results">'+ (active.length?active.map(r=>'<article class="reward reward-shop-item"><div><h3>'+esc(r.name)+'</h3><p>'+islandArt(10,'art-inline')+' '+r.cost+' 钻石</p></div><button class="secondary" data-action="real-request" data-id="'+esc(r.id)+'" '+(pendingRequest(r.id)||state.gems<r.cost?'disabled':'')+'>'+ (pendingRequest(r.id)?'待领取':'申请兑换')+'</button></article>').join(''):'<div class="empty">老师暂未设置小奖励。</div>')+'</div>'+redemptionPanel()+rewardLedger()
}
function rewardFeedback(r){
 if(r.status!=='correct')return r.status==='wrong'||r.status==='skipped'?'<span class="reward-answer-note muted">'+(r.rewarded?'不扣星星 · 继续巩固':'不扣星星 · 首次订正 +1 星星')+'</span>':'';
 const stars=safeCount(r.rewardStars),bonus=safeCount(r.rewardBonus);
 return '<span class="reward-answer-note">'+(stars?'+'+stars+' 星星'+(bonus?' · 挑战额外 +'+bonus:''):'已掌握 · 本题不重复得星')+'</span>'
}
function validRewardBackup(v){
 if(!isRecord(v)||v.v!==1||!isRecord(v.log)||!isRecord(v.errors)||!isRecord(v.awards)||!isRecord(v.signed)||!Array.isArray(v.rewardList)||!Array.isArray(v.redemptions)||!goodInt(v.points)||!goodInt(v.gems)||!goodInt(v.earned)||v.earned<v.points)return false;
 if(v.rewardList.some(x=>!isRecord(x)||typeof x.id!=='string'||typeof x.name!=='string'||!x.name.trim()||!goodInt(x.cost)||x.cost<1||x.cost>100)||new Set(v.rewardList.map(x=>x.id)).size!==v.rewardList.length)return false;
 if(Object.entries(v.log).some(([id,r])=>!isRecord(r)||!['correct','wrong','skipped','pending'].includes(r.status)||typeof r.at!=='string')||Object.values(v.errors).some(x=>!isRecord(x)))return false;
 if(v.redemptions.some(x=>!isRecord(x)||typeof x.name!=='string'||!goodInt(x.cost)||x.cost<1||typeof x.at!=='string'))return false;
 if(!v.rewardVersion)return true;
 if(v.rewardVersion!==REWARD_VERSION||typeof v.walletId!=='string'||!v.walletId||!goodInt(v.rev)||!isRecord(v.rewardBaseline)||!Array.isArray(v.rewardEvents)||!isRecord(v.studyDays)||!isRecord(v.subjectStreaks)||!goodInt(v.subjectStreaks.math)||!goodInt(v.subjectStreaks.english))return false;
 if(Object.values(v.studyDays).some(d=>!isRecord(d)||['math','english','corrections','review'].some(k=>!Array.isArray(d[k])||d[k].some(id=>typeof id!=='string')||new Set(d[k]).size!==d[k].length)))return false;
 let p=v.rewardBaseline.points,g=v.rewardBaseline.gems,e=v.rewardBaseline.earned;
 if(!goodInt(p)||!goodInt(g)||!goodInt(e)||e<p)return false;
 const ids=new Set();
 for(const x of v.rewardEvents){if(!isRecord(x)||typeof x.id!=='string'||ids.has(x.id)||typeof x.type!=='string'||typeof x.label!=='string'||typeof x.at!=='string'||!Number.isSafeInteger(x.stars)||!Number.isSafeInteger(x.gems))return false;ids.add(x.id);p+=x.stars;g+=x.gems;e+=Math.max(0,x.stars);if(!goodInt(p)||!goodInt(g)||!goodInt(e)||p!==x.points||g!==x.diamonds||e!==x.earned)return false}
 if(p!==v.points||g!==v.gems||e!==v.earned)return false;
 if(v.redemptions.some(x=>typeof x.id!=='string'||!['historic','badge','real'].includes(x.kind)||!['historic','pending','claimed','rejected'].includes(x.status)||x.kind==='real'&&(!['pending','claimed','rejected'].includes(x.status)||!ids.has('request:'+x.id)||x.status==='rejected'&&!ids.has('refund:'+x.id)))||new Set(v.redemptions.map(x=>x.id)).size!==v.redemptions.length)return false;
 return true
}
function canRestoreBackup(v){
 const blank=Object.keys(state.log).length===0&&Object.keys(state.awards).length===0&&state.points===0&&state.gems===0&&state.rewardEvents.length===0&&state.redemptions.length===0&&state.rewardList.length===2;
 if(blank)return true;
 if(v.rewardVersion!==REWARD_VERSION||v.walletId!==state.walletId||JSON.stringify(v.rewardBaseline)!==JSON.stringify(state.rewardBaseline)||v.rewardEvents.length<state.rewardEvents.length)return false;
 if(!state.rewardEvents.every((e,i)=>JSON.stringify(e)===JSON.stringify(v.rewardEvents[i])))return false;
 // Existing claimed/declined vouchers cannot be reverted to pending.
 if(state.redemptions.some(old=>!v.redemptions.some(x=>x.id===old.id&&(old.status==='pending'||old.status===x.status))))return false;
 if(Object.keys(state.awards).some(k=>!v.awards[k]))return false;
 if(Object.entries(state.log).some(([id,r])=>(r.rewarded===true||r.status==='correct')&&!(v.log[id]?.rewarded===true||v.log[id]?.status==='correct')))return false;
 if(Object.keys(state.signed).some(k=>!v.signed[k]))return false;
 return v.rewardEvents.length>state.rewardEvents.length||v.rev>=state.rev
}
async function importRewardBackup(){
 const file=$('#importfile')?.files?.[0];if(!file){toast('请选择 JSON 文件');return}
 if(file.size>20*1024*1024){toast('学习记录文件过大');return}
 const b=document.querySelector('[data-action="import-confirm"]');if(b)b.disabled=true;
 try{
 const v=JSON.parse(await file.text());
 if(!validRewardBackup(v)){toast('备份格式错误或奖励流水不一致');return}
 if(!rewardCheck())return;
 if(!canRestoreBackup(v)){toast('备份较旧或来自不同进度，不能覆盖现有奖励。请导入较新的同一份记录，或在空白浏览器查看。');return}
 const before=state;
 state=migrateRewards({...defaultState(),...v});state.rev=rewardRevision;state.resume=null;state.directResume=state.directResume||{};session=null;
 syncCatRanks();syncSpaceBadges();syncLegacyRewards();
 if(!persist()){state=before;updateStats();return}
 closeDialog();go('report');toast('学习记录和奖励已恢复')
 }catch(_){toast('无法导入：文件不是有效的本网页学习记录')}finally{if(b)b.disabled=false}
}
function rewardBoot(){
 rewardRevision=safeCount(state.rev);const changed=state.rewardVersion!==REWARD_VERSION;state=migrateRewards(state);
 if(!state.rewardEvents||!state.studyDays||!state.subjectStreaks){toast('奖励数据异常，请使用原备份恢复');return}
 const rank=syncCatRanks(),space=syncSpaceBadges(),legacy=syncLegacyRewards();
 if(changed||rank||space.length||legacy.length)persist();
 window.addEventListener('storage',e=>{if(e.key===KEY&&readRewardRevision()!==rewardRevision){rewardConflict=true;rewardCheck()}})
}
