const ix=[0,211,410,617,827,1034,1254],iy=[0,231,449,668,873,1079,1254];
function crop(i){let a=i%6,b=Math.floor(i/6),x=ix[a],y=iy[b],w=ix[a+1]-x,h=iy[b+1]-y;return [x,y,w,h]}
function tile(i){let [x,y,w,h]=crop(i);return '<span class="tile" style="aspect-ratio:'+w+'/'+h+';background-size:'+125400/w+'% '+125400/h+'%;background-position:'+100*x/(1254-w)+'% '+100*y/(1254-h)+'%"></span>'}
function diagram(i,n){
const mint='#42ab92',peach='#f6a563',ink='#34505a',aqua='#9bdded',pink='#ef8a8e',cream='#ffe4a3',paper='#fffef4';
const many=(k,fn)=>Array.from({length:k},(_,j)=>fn(j)).join('');
const box=(x,y,w,h,c,r=6)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" rx="${r}"/>`;
const t=(x,y,z,s=14,c=ink)=>`<text x="${x}" y="${y}" text-anchor="middle" font-weight="700" font-size="${s}" fill="${c}">${z}</text>`;
const path=(d,c=ink,w=2,fill='none',more='')=>`<path d="${d}" fill="${fill}" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${more}/>`;
const dot=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const add=(s,j=0)=>`<g class="appear" style="animation-delay:${j*.085}s">${s}</g>`;
const picture=(k,x,y,s)=>{let v=crop(k);return `<svg x="${x}" y="${y}" width="${s}" height="${s}" viewBox="${v.join(" ")}" overflow="hidden" style="mix-blend-mode:multiply"><use href="#photo" xlink:href="#photo"/></svg>`};
const stroke=(d)=>path(d,'#9d623c',6,'none','class="draw" pathLength="1"');
const label=(z)=>t(180,167,z,14);
let f='';
if(i===0){
f=box(72,30,216,126,'#c7e6a3')+many(12,j=>box(72+j*18,20,17,10,'#cd956e',2))+t(180,15,'靠墙 12米')+t(42,93,'7米')+t(319,93,'7米')+many(21,j=>{let x=92+j%7*29,y=51+Math.floor(j/7)*38;return dot(x-4,y,6,'#75be79')+dot(x+4,y,6,'#4c9e6c')+dot(x,y+6,5,j%3?cream:pink)});
if(n)f+=stroke('M72 31V156H169 M191 156H288V31')+(n===1?stroke('M169 156H191'):path('M169 156H191',peach,5,'none','class="gate"'));
if(n===3)f+=add(box(94,63,172,37,paper)+t(180,87,'5 卷共 25 米'));f+=t(180,176,n>=2?'入口 1.2米':'长 12米',13);
}
if(i===1){
f=t(180,26,'果汁共 3.2 升 · 每瓶 0.5 升')+many(7,j=>{let x=14+j*48,y=121;return box(x+8,50,23,13,'#9ed3cf')+box(x+10,42,19,10,mint,3)+box(x,60,39,70,'#acdcd6',10)+box(x+3,63,33,64,paper,8)+(n?add(box(x+4,j===6?101:66,31,j===6?25:60,'#ffbb50',6)+dot(x+14,y-9,1.7,ink)+dot(x+25,y-9,1.7,ink)+path('M'+(x+17)+' 115q3 4 6 0',ink,1.5),j):'')});
f+=label(['先找每瓶能装多少','只数装满的瓶子','最后 0.2 升也要带走','6 瓶装满，还有 1 瓶没满'][n]);
}
if(i===2||i===3){
let taxi=i===2,cut=taxi?154:180,end=n===0?cut:n===1?cut:326;
f=t((26+cut)/2,23,taxi?'前3千米 · 8元':'前20分钟 · 12元')+t((cut+334)/2,23,taxi?'每千米 2.5元':'每分钟 0.6元')+box(26,99,cut-26,18,mint,4)+box(cut,99,334-cut,18,n?peach:'#d6dfdf',4)+many(taxi?8:3,j=>box(taxi?25+44*j:[25,179,333][j],96,2,26,ink,1))+t(26,139,'起点',12)+t(cut,139,'分界',12)+t(329,139,'终点',12);
let vehicle=taxi?box(-24,-25,48,17,'#ffba39')+box(-14,-38,29,18,'#ffba39')+box(-10,-35,20,10,paper,3)+dot(-14,-7,6,ink)+dot(14,-7,6,ink)+dot(18,-17,3,paper):path('M-25 -16H25L16 -3H-16Z',mint,2,mint)+path('M-3 -17V-49L18 -21H-3',pink,2,pink)+path('M-8 -21H-22L-8 -42Z',peach,2,peach);
f+='<g class="ride" style="--start:'+ (n===0?26:n===1?cut:n===2?cut:26)+'px;--end:'+end+'px">'+vehicle+'</g>'+label(taxi?['全程 7 千米','哪些路要另付钱？','起步价 ＋ 超出部分的车费','8 ＋ 4 × 2.5 ＝ 18（元）'][n]:['一共付了 21 元','多付了 9 元','起步时间 ＋ 多坐的时间','20 ＋ 15 ＝ 35（分钟）'][n]);
}
if(i===4||i===5){
let buns=i===4;
f=picture(buns?3:12,8,13,60)+t(195,42,buns?'比小猫的 3 倍还多 4 个':'前 4 天每天借 b 本',16);
if(buns){
f+=t(35,85,'小猫')+box(70,65,64,29,mint)+t(102,85,'x',16,paper)+t(35,128,'小兔');
if(n)f+=many(3,j=>add(box(70+j*67,108,64,29,'#98d5c1')+t(102+j*67,128,'x'),j))+add(box(271,108,48,29,peach)+t(295,128,'4'),4);
else f+=t(160,128,'？');
f+=label(['先画出一份','3 份一样长，另外多 4 个','别忘了小猫的那一份','一共 4x ＋ 4 个'][n])
}else{
f+=many(5,j=>add(box(14+67*j,69,61,63,j===4?cream:'#b4e4da')+t(44+j*67,91,'第'+(j+1)+'天',12)+t(44+j*67,120,j===4?'6 本':'b 本',16),j));
f+=label(['第 5 天和前面一样吗？','前 4 天合计 4b 本','原有 72 本，借走 4b ＋ 6 本','还剩 66 － 4b 本'][n])
}}
if(i===6){
f=path('M59 131L101 26H185L227 131Z',mint,2,'#9dd8ad')+t(143,19,'4米')+t(142,151,'8米')+path('M101 26V131h10v-10h-10',ink,1.5,'none','stroke-dasharray="4 3"')+t(121,86,'5米');
if(n)f+=add(path('M185 26H353L311 131H227Z',peach,2,'#ffdda1')+t(266,62,'一样大'));
if(n>=2)f+=add(t(167,103,'30 m²'));if(n===3)f+=add(t(268,91,'375 元'),3);
}
if(i===7){
if(n<3)f=t(180,21,'1.2 米')+t(43,94,'0.8 米')+path('M91 30H271V150Z',mint,2,'#8dd5bc')+'<g class="'+(n?'split':'')+'">'+path('M91 30V150H271Z',peach,2,'#ffcf8b')+'</g>'+path('M91 30L271 150',ink,1.6,'none','stroke-dasharray="6 5"')+(n===2?t(210,65,'0.48 m²'):'');
else f=many(10,j=>add('<g transform="translate('+(17+66*(j%5))+' '+(24+62*Math.floor(j/5))+')">'+path('M0 0H57V38Z',j%2?mint:peach,2,j%2?'#8dd5bc':'#ffcf8b')+'</g>',j))+label('10 面共 4.8 平方米')
}
if(i===8){
f=t(180,19,'3 米')+t(54,96,'2 米')+box(84,27,192,128,'#d9e7e5',2)+many(n===0?1:n===1?6:24,j=>add(box(85+j%6*32,28+Math.floor(j/6)*32,30,30,(j+Math.floor(j/6))%2?peach:mint,3),j*.48))+t(316,49,'0.5米',13);
}
if(i===9){
let count=n>=2?3:1;
f=many(count,k=>{let x=(count===1?123:5+118*k);return add(box(x,37,113,89,n?'#e9b278':'#f0debd')+box(x+4,41,105,81,paper)+many(6,j=>picture(30,x+6+j%3*34,47+Math.floor(j/3)*35,33)),k*2)})+label(['每个月饼重 0.12 千克','再加一个空盒重 0.08 千克','每一盒都重 0.8 千克','3 盒共 2.4 千克'][n])
}
if(i===10){
f=add(picture(35,10,9,79))+t(213,48,'苹果每千克 6.4 元',16)+box(27,91,112,35,mint)+t(83,114,'1 千克',15,paper)+box(142,91,56,35,'#a9dccc')+t(170,114,'0.5',15);
if(n)f+=many(2,j=>add(box(213+64*j,91,57,35,'#ffc0ae')+t(241+j*64,113,'3.2元',14),j));
if(n>=2)f+=add(t(308,76,n===2?'20元':'找回4元',14),2);f+=label(['1 千克 ＋ 半千克','苹果 9.6 元，再加两盒草莓','付出 20 元，花了 16 元','找回 4 元'][n])
}
if(i===11){
f=box(20,13,320,29,'#f9ce91')+t(179,33,'7.2 千克，其中 1.2 千克留给小鹿')+many(4,j=>add(picture(18,25+80*j,48,64)+(n?box(24+80*j,115,66,15,peach):'')+(n>=2?many(2,k=>box(45+80*j+k*22,115,2,15,paper,0)):''),j))+label(['先留出小鹿的那份','6 千克分给 4 只兔子','每只分到 1.5 千克，再分 3 天','每只每天 0.5 千克'][n])
}
return `<svg class="chart" role="img" aria-label="${lessons[i][0]}数量关系演示" viewBox="0 0 360 179" xmlns:xlink="http://www.w3.org/1999/xlink"><defs><image id="photo" width="1254" height="1254" xlink:href="vocab.webp"/></defs>${f}</svg>`
}
