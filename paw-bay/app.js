const $=id=>document.getElementById(id),app=$('app'),key='paw-bay-v1';
let state={m:[],e:[],mw:[],ew:[],sound:true},ctx;
try{Object.assign(state,JSON.parse(localStorage.getItem(key)||'{}'))}catch{}
function add(k,id){if(!state[k].includes(id))state[k].push(id)}
function remove(k,id){state[k]=state[k].filter(v=>v!==id)}
function save(){try{localStorage.setItem(key,JSON.stringify(state))}catch{}$('points').textContent='★ '+(state.m.length+state.e.length)*2+' 分';$('sound').textContent='音效'+(state.sound?'开':'关')}
function ding(ok){if(!state.sound)return;try{ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();ctx.resume();let o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime;o.frequency.setValueAtTime(ok?392:294,t);o.frequency.exponentialRampToValueAtTime(ok?493:220,t+.14);g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.085,t+.018);g.gain.exponentialRampToValueAtTime(.001,t+.33);o.connect(g);g.connect(ctx.destination);o.start();o.stop(t+.34)}catch{}}
function toggleSound(){state.sound=!state.sound;save();ding(true)}
function shuffle(list){const a=list.slice();for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function btn(action,label,cls='',extra=''){return `<button class="${cls}" onclick="${action}" ${extra}>${label}</button>`}
function render(title,content,back='home()',caption='回小镇',classes=''){app.innerHTML=`<div class="panel ${classes}"><div class="top"><h2>${title}</h2>${btn(back,caption,'bare')}</div>${content}</div>`;window.scrollTo(0,0)}
function home(){save();app.innerHTML=`<div class="home"><div class="hero" role="img" aria-label="小猫和兔兔拿着地图来到海湾小镇"><i style="top:20%;left:32%">✦</i><i style="top:65%;left:82%;animation-delay:1s">✧</i><i style="top:42%;left:12%;animation-delay:1.5s">✦</i></div><div class="welcome"><div><h1>今天去哪儿玩？</h1><p class="minor">和小猫、兔兔一起完成小镇任务。</p></div>${btn('mathMenu()',tile(18)+'<div><b>生活数学</b><small>12 个故事 · 已完成 '+state.m.length+'/48 题</small></div>','portal')}${btn('english(0,0)',tile(30)+'<div><b>英语图词配对</b><small>6 组插画 · 已配对 '+state.e.length+'/36 词</small></div>','portal en')}<small>每题首次答对加 2 分，答错可以再试。进度保存在本机浏览器。</small></div></div>`;window.scrollTo(0,0)}
function mini(i){
const drawings={3:'<path d="M7 44H65L52 58H20Z" fill="#41ae94"/><path d="M35 10V40H60Z" fill="#f59387"/><path d="M30 18V40H12Z" fill="#ffcf68"/><path d="M8 62Q15 66 22 62T36 62T50 62T64 62" fill="none" stroke="#88ccdc" stroke-width="3"/>',6:'<path fill="#99cd8a" d="M5 57L22 23H50L67 57Z"/>'+[19,36,53].map((x,j)=>'<g transform="translate('+x+' '+(j===1?13:26)+')"><path d="M0 0V20" stroke="#398a55" stroke-width="3"/><path d="M0 16q-11 0 -9 -7q8 0 9 7" fill="#31814c"/><circle r="9" fill="#ff9486"/><circle r="4" fill="#ffe69f"/></g>').join(''),7:'<path d="M15 62V8" stroke="#956f47" stroke-width="4" stroke-linecap="round"/><path d="M18 10L66 26L18 43Z" fill="#f48771"/><circle cx="31" cy="26" r="7" fill="#ffed9a"/>'};
return '<svg class="tile miniature" viewBox="0 0 72 72" aria-hidden="true">'+drawings[i]+'</svg>'}
function mathMenu(only=false){
let cards=lessons.map((l,i)=>{let k=state.m.filter(v=>Math.floor(v/4)===i).length,w=state.mw.filter(v=>Math.floor(v/4)===i).length;if(only&&!w)return '';return btn('startMath('+i+','+(only?state.mw.find(v=>Math.floor(v/4)===i)%4:0)+')',([3,6,7].includes(i)?mini(i):tile(i===10?35:l[2]))+'<div><b>'+l[0]+'</b><small>'+l[1]+'</small>'+(w?'<em>再练 '+w+' 题</em>':'<small>'+(k===4?'✓ 已完成':k+' / 4 题')+'</small>')+'</div>','lesson '+(k===4?'done':''))}).join('');
render('生活数学','<div class="line"><span class="minor">每站先跟着图想，再独立试一题。</span>'+btn('mathMenu('+!only+')',only?'全部故事':'错题 '+state.mw.length)+'</div>'+(cards?'<div class="lessons">'+cards+'</div>':'<p class="empty center">这次没有需要再练的题。</p>'))
}
let mi,ms,morder,mhit,mfail;
function startMath(i,s=0){mi=i;ms=s;mhit=false;mfail=false;const l=lessons[i],q=l[4+s];morder=shuffle(q[1].split('|'));
render(l[0],`<div class="${s<3?'math':'result'}"><div>${s<3?'<div class="story">'+l[3]+'</div><div id="motion">'+diagram(i,s)+'</div><div class="center">'+btn('replay()','再看动画','bare minor')+'</div>':''}</div><div><div class="ribbon">${['找条件','理关系','算一算','自己试一题'][s]}　${s+1} / 4</div><h3>${q[0]}</h3><div class="answers">${morder.map((a,k)=>btn('mathPick('+k+',this)','<span>'+('ABC'[k])+'</span>'+a)).join('')}</div><div id="help">${btn('hint()','给我一点提示','bare')}</div><div class="tip" id="msg" role="status"></div><div id="continue"></div></div></div>`,'mathMenu()','选故事')}
function replay(){if(ms<3)$('motion').innerHTML=diagram(mi,ms+(mhit?1:0))}
function hint(){if(!mhit)$('msg').textContent=lessons[mi][ms+4][2]}
function mathPick(k,b){
if(mhit||b.disabled)return;
let q=lessons[mi][ms+4],ok=morder[k]===q[1].split('|')[0],id=mi*4+ms;
ding(ok);b.classList.add(ok?'correct':'wrong');b.disabled=true;
if(!ok){mfail=true;add('mw',id);$('msg').textContent='再想一想。'+q[2];save();return}
mhit=true;let delta=state.m.includes(id)?'':'　＋2 分';add('m',id);if(!mfail)remove('mw',id);save();
app.querySelectorAll('.answers button').forEach(e=>e.disabled=true);$('help').innerHTML='';$('msg').classList.add('good');$('msg').textContent='答对啦！'+q[3]+delta;replay();
$('continue').innerHTML=ms<3?btn('startMath(mi,ms+1)',ms===2?'自己试一题':'下一步','primary full'):'<div class="row">'+btn('mathMenu()','选故事')+(mi<11?btn('startMath(mi+1)','下一站 · '+lessons[mi+1][0],'primary'):btn('home()','回小镇','primary'))+'</div>'
}
let mode,group,ids,words,fills,picked,errors,finished,pos,choices,locked,round,reviewIds;
const all=vocab.map((_,i)=>i);
function english(m,g){
mode=m;group=g;finished=false;locked=false;round=0;pos=0;errors=[];picked=null;fills={};
let pool=g===7?state.ew.slice():g===6?all:all.slice(g*6,g*6+6);
ids=shuffle(pool).slice(0,mode===2?5:6);words=shuffle(ids);if(ids.length>1&&ids.every((v,i)=>v===words[i]))words.push(words.shift());
if(mode===1&&ids.length)setChoices();
drawEnglish();window.scrollTo(0,0)
}
function controls(){return `<nav>${['图词配对','看图选词','模拟小测'].map((s,k)=>btn('english('+k+',group)',s,mode===k?'active':'','aria-pressed="'+(mode===k)+'"')).join('')}</nav><div class="ehead"><select aria-label="选择主题" onchange="english(mode,Number(this.value))">${groups.concat(['六组混合','错词再练（'+state.ew.length+'）']).map((n,i)=>'<option value="'+i+'" '+(group===i?'selected':'')+'>'+n+'</option>').join('')}</select>${btn('english(mode,group)','换一组')}</div>`}
function drawEnglish(){
let top=controls();
if(!ids.length){render('英语图词配对',top+'<div class="empty center">错词本是空的，来挑战一组混合题吧！</div><div class="center">'+btn('english(mode,6)','六组混合','primary')+'</div>');return}
let body=mode===1?'<div id="single"></div>':`<p class="minor">${mode===0?'点一张图，再点对应的单词。配对成功就会显示中文。':'选图后点单词，交卷前可以改。再次点击选中的图片可清空答案。'}</p><div id="pairs"></div>`;
render('英语图词配对',top+body+'<div id="notice" role="status" class="tip"></div><div class="foot" id="foot"></div>','home()','回小镇','stage');if(mode===1)drawSingle();else drawPairs()
}
function drawPairs(){
let count=Object.keys(fills).length;
$('pairs').innerHTML='<div class="match" style="--cols:'+Math.min(6,ids.length)+'">'+ids.map((id,j)=>{
let w=fills[id],yes=w!==undefined,txt=yes?vocab[w][0]:'____';
return btn('choosePic('+id+')','<i>'+(j+1)+'</i>'+tile(id)+'<b>'+txt+'</b>'+(yes&&mode===0?'<small>'+vocab[id][1]+'</small>':''),'pic '+(picked===id?'picked ':'')+(yes&&mode===0?'correct':''),'aria-label="图片 '+(j+1)+' '+txt+'" aria-pressed="'+(picked===id)+'" '+(yes&&mode===0?'disabled':''))
}).join('')+'</div><div class="words">'+words.map((w,j)=>{let use=ids.find(i=>fills[i]===w);return btn('chooseWord('+w+')',vocab[w][0]+(use!==undefined?(mode===0?' ✓':' · '+(ids.indexOf(use)+1)):''),use!==undefined?'used':'',use!==undefined&&mode===0?'disabled':'')}).join('')+'</div>';
$('foot').innerHTML='<small>已配对 '+count+' / '+ids.length+'</small>'+(mode===2?btn('grade()', '交卷','primary',count===ids.length?'':'disabled'):count===ids.length?btn('grade()','查看结果','primary'):'')
}
function choosePic(id){if(mode===0&&fills[id]!==undefined)return;if(picked===id){if(mode===2)delete fills[id];picked=null}else picked=id;$('notice').textContent='';drawPairs()}
function error(id){if(!errors.includes(id))errors.push(id);add('ew',id);save()}
function award(id){add('e',id);if(!errors.includes(id))remove('ew',id);save()}
function chooseWord(w){
let id=picked;if(id===null){$('notice').className='tip';$('notice').textContent='先点上面的一张图片。';return}
if(mode===0){
if(id!==w){ding(false);error(id);$('notice').className='tip';$('notice').textContent=vocab[w][0]+' 是“'+vocab[w][1]+'”。再看看选中的那张图。';return}
ding(true);let won=!state.e.includes(id);award(id);$('notice').className='tip good throb';$('notice').textContent=vocab[w].join(' · ')+(won?'　＋2 分':'　✓')
}else{let prev=ids.find(k=>fills[k]===w);if(prev!==undefined)delete fills[prev];$('notice').textContent=''}
fills[id]=w;picked=null;drawPairs()
}
function setChoices(){let id=ids[pos];choices=shuffle([id,...shuffle(all.filter(v=>v!==id&&!(v===27&&id===18))).slice(0,3)])}
function drawSingle(){locked=false;$('notice').textContent='';$('foot').innerHTML='';$('single').innerHTML='<div class="ribbon">选出与图片相符的单词　'+(pos+1)+' / '+ids.length+'</div><div class="single"><div role="img" aria-label="第'+(pos+1)+'题图片">'+tile(ids[pos])+'</div><div class="answers">'+choices.map((w,j)=>btn('one('+w+',this)','<span>'+('ABCD'[j])+'</span>'+vocab[w][0])).join('')+'</div></div>'}
function one(w,b){if(locked||b.disabled)return;let id=ids[pos],ok=w===id;ding(ok);b.classList.add(ok?'correct':'wrong');b.disabled=true;
if(!ok){error(id);$('notice').className='tip';$('notice').textContent=vocab[w].join(' · ')+'，再试试别的词。';return}
locked=true;fills[id]=id;let won=!state.e.includes(id);award(id);$('notice').className='tip good';$('notice').textContent=vocab[w].join(' · ')+(won?'　＋2 分':'　✓');$('foot').innerHTML=pos===ids.length-1?btn('grade()','查看结果','primary'):btn('pos++;setChoices();drawSingle()','下一张','primary')
}
function grade(){if(finished||ids.some(id=>fills[id]===undefined))return;finished=true;
if(mode===2){ids.forEach(id=>{if(fills[id]===id)award(id);else error(id)});ding(!errors.length)}
let title=mode===2?'小测结果':'本轮首次答对';
render(title+'　'+(ids.length-errors.length)+' / '+ids.length,'<div class="result">'+ids.map(id=>'<div class="recap">'+tile(id)+'<span><b>'+vocab[id][0]+'</b>　'+vocab[id][1]+(fills[id]!==id?'<br><small>你选了 '+vocab[fills[id]][0]+'</small>':'')+'</span><span>'+(errors.includes(id)?'再练':'✓')+'</span></div>').join('')+'<div class="foot">'+(errors.length?btn('english(1,7)','错词再练','primary'):'')+btn('english(mode,group)','重新打乱')+btn('english(mode,group<5?group+1:6)',group<5?'下一主题':'六组混合','primary')+'</div></div>','english(mode,group)','选模式')
}
home()
