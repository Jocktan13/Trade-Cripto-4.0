var BASE=['BTCUSDT','ETHUSDT','SOLUSDT','BNBUSDT','XRPUSDT','DOGEUSDT','ADAUSDT','AVAXUSDT','LINKUSDT','SUIUSDT','PAXGUSDT','NEARUSDT'];
var sel=JSON.parse(localStorage.getItem('f2_sel')||'null')||(function(){var o={};BASE.forEach(function(s){o[s]=1});return o})();
var timer=null,rodando=false,ultAlerta={};
var IDS=['banca','risco','smin','rr','fee','slip','dias','maxb','stopdia','modo','ntfy'];
IDS.forEach(function(i){var v=localStorage.getItem('f2_'+i);if(v!==null)document.getElementById(i).value=v;
 document.getElementById(i).onchange=function(){localStorage.setItem('f2_'+i,this.value)}});
function cfg(){return{banca:+banca.value||100,risco:+risco.value||0.5,smin:+smin.value||5,rr:+rr.value||3,
 custo:2*((+fee.value||0)+(+slip.value||0))/100,dias:Math.min(30,+dias.value||14),maxb:+maxb.value||72,stopdia:+stopdia.value||3,modo:modo.value}}
function draw(){coins.innerHTML=BASE.map(function(s){return '<div class="c'+(sel[s]?' on':'')+'" onclick="tg(\''+s+'\')">'+s.replace('USDT','')+'</div>'}).join('')}
function tg(s){sel[s]=sel[s]?0:1;localStorage.setItem('f2_sel',JSON.stringify(sel));draw()}
async function kl(s,iv,lim,st,et){
 try{var u='https://data-api.binance.vision/api/v3/klines?symbol='+s+'&interval='+iv+'&limit='+lim+(st?'&startTime='+st:'')+(et?'&endTime='+et:'');
 var r=await fetch(u);if(!r.ok)return null;var j=await r.json();
 return j.map(function(v){return{t:v[0],o:+v[1],h:+v[2],l:+v[3],c:+v[4],v:+v[5]}})}catch(e){return null}}
async function kl5(s,dias){
 var fim=Date.now(),ini=fim-dias*864e5,out=[],st=ini;
 while(st<fim){var p=await kl(s,'5m',1000,st);if(!p||!p.length)break;out=out.concat(p);st=p[p.length-1].t+3e5;if(p.length<1000)break}
 return out}
function ema(arr,per){var k=2/(per+1),e=arr[0],o=[e];for(var i=1;i<arr.length;i++){e=arr[i]*k+e*(1-k);o.push(e)}return o}
function htf(v5,min){var ms=min*6e4,b={},ks=[];
 v5.forEach(function(x){var k=Math.floor(x.t/ms);if(!b[k]){b[k]={n:0};ks.push(k)}b[k].n++;b[k].c=x.c});
 var cs=[],ts=[];ks.forEach(function(k){if(b[k].n===ms/3e5){cs.push(b[k].c);ts.push((k+1)*ms)}});
 var e=ema(cs,21),tr=cs.map(function(c,i){return c>=e[i]?1:-1});return{ts:ts,tr:tr}}
function trAt(h,t){var lo=0,hi=h.ts.length-1,r=-1;while(lo<=hi){var m=(lo+hi)>>1;if(h.ts[m]<=t){r=m;lo=m+1}else hi=m-1}return r<0?0:h.tr[r]}
function prep(v5){var n=v5.length,e9=ema(v5.map(function(x){return x.c}),9),e21=ema(v5.map(function(x){return x.c}),21);
 var vw=[],pv=0,vv=0,dia=-1;
 for(var i=0;i<n;i++){var d=Math.floor(v5[i].t/864e5);if(d!==dia){dia=d;pv=0;vv=0}
  pv+=(v5[i].h+v5[i].l+v5[i].c)/3*v5[i].v;vv+=v5[i].v;vw.push(vv>0?pv/vv:v5[i].c)}
 return{e9:e9,e21:e21,vw:vw,h15:htf(v5,15),h1:htf(v5,60)}}
function gatilho(v5,P,i,modo){
 if(i<60)return null;var u=v5[i],sr=0,sv=0,mn=1e99,mx=-1e99;
 for(var j=i-12;j<i;j++){sr+=v5[j].h-v5[j].l;sv+=v5[j].v;if(v5[j].l<mn)mn=v5[j].l;if(v5[j].h>mx)mx=v5[j].h}
 var mr=sr/12,mv=sv/12;if(!(mr>0))return null;
 var t=u.t+3e5,t1=trAt(P.h1,t),t15=trAt(P.h15,t);
 var up=modo==='1h'?t1===1:(t1===1&&t15===1),dn=modo==='1h'?t1===-1:(t1===-1&&t15===-1);
 var rg=Math.max(u.h-u.l,1e-9),corpo=Math.abs(u.c-u.o)/rg,pi=(Math.min(u.o,u.c)-u.l)/rg,ps=(u.h-Math.max(u.o,u.c))/rg,e9=P.e9[i],e21=P.e21[i],vw=P.vw[i];
 if(up&&u.c>=vw){
  if(u.c>u.o&&rg>=mr*1.15&&corpo>=.65&&u.v>=mv*1.25&&u.c>mx)return{lado:1,setup:'Rompimento',mr:mr};
  if(u.l<=e21+mr*.25&&u.c>e9&&pi>=.45&&u.c>u.o)return{lado:1,setup:'Pullback EMA21',mr:mr};
  if(u.l<mn&&u.c>mn&&pi>=.5)return{lado:1,setup:'Sweep fundo',mr:mr}}
 if(dn&&u.c<=vw){
  if(u.c<u.o&&rg>=mr*1.15&&corpo>=.65&&u.v>=mv*1.25&&u.c<mn)return{lado:-1,setup:'Rompimento',mr:mr};
  if(u.h>=e21-mr*.25&&u.c<e9&&ps>=.45&&u.c<u.o)return{lado:-1,setup:'Pullback EMA21',mr:mr};
  if(u.h>mx&&u.c<mx&&ps>=.5)return{lado:-1,setup:'Sweep topo',mr:mr}}
 return null}
function plano(v5,i,g,C){var ent=v5[i+1]?v5[i+1].o:v5[i].c,d=g.mr*C.smin;
 return{ent:ent,stop:ent-g.lado*d,alvo:ent+g.lado*d*C.rr,d:d}}
function simula(v5,i,g,C){var p=plano(v5,i,g,C),res=null;
 for(var f=1;f<=C.maxb;f++){var x=v5[i+f];if(!x)return null;
  var s=g.lado===1?x.l<=p.stop:x.h>=p.stop,a=g.lado===1?x.h>=p.alvo:x.l<=p.alvo;
  if(s){res=-1;break}if(a){res=C.rr;break}}
 if(res===null){var x2=v5[i+C.maxb];if(!x2)return null;res=g.lado*(x2.c-p.ent)/p.d}
 return res-C.custo*p.ent/p.d}
async function rodarBacktest(){
 var C=cfg(),out=[],tr=[];bt.innerHTML='Baixando dados... (pode levar um pouco)';
 var lista=BASE.filter(function(s){return sel[s]});
 for(var k=0;k<lista.length;k++){var s=lista[k];bt.innerHTML='Processando '+s+' ('+(k+1)+'/'+lista.length+')';
  var v5=await kl5(s,C.dias+2);if(!v5||v5.length<400)continue;var P=prep(v5),ult=-99,diaR={};
  for(var i=60;i<v5.length-C.maxb-2;i++){if(i-ult<12)continue;var g=gatilho(v5,P,i,C.modo);if(!g)continue;
   var dk=Math.floor(v5[i].t/864e5);if((diaR[dk]||0)<=-C.stopdia)continue;
   var r=simula(v5,i,g,C);if(r===null)continue;ult=i;diaR[dk]=(diaR[dk]||0)+r;tr.push({s:s,t:v5[i].t,r:r,setup:g.setup,lado:g.lado})}}
 render(tr,C)}
function render(tr,C){
 if(!tr.length){bt.innerHTML='Nenhum sinal.';return}
 tr.sort(function(a,b){return a.t-b.t});
 var soma=0,w=0,pk=0,dd=0,eq=0,bySet={};
 tr.forEach(function(x){soma+=x.r;if(x.r>0)w++;eq+=x.r;if(eq>pk)pk=eq;if(pk-eq>dd)dd=pk-eq;
  var b=bySet[x.setup]=bySet[x.setup]||{n:0,s:0};b.n++;b.s+=x.r});
 var exp=soma/tr.length,rp=C.risco/100;
 var banca=C.banca;tr.forEach(function(x){banca+=banca*rp*x.r});
 var cl=exp>0?'pos':'neg';
 var h='<table><tr><td>Operações</td><td>'+tr.length+'</td></tr><tr><td>Acerto</td><td>'+(w/tr.length*100).toFixed(1)+'%</td></tr>'+
 '<tr><td>Expectativa por trade (R, já com custos)</td><td class="'+cl+'">'+exp.toFixed(3)+'</td></tr>'+
 '<tr><td>Total (R)</td><td class="'+cl+'">'+soma.toFixed(1)+'</td></tr><tr><td>Drawdown máx. (R)</td><td class="neg">-'+dd.toFixed(1)+'</td></tr>'+
 '<tr><td>Banca final simulada (risco '+C.risco+'%)</td><td class="'+cl+'">US$ '+banca.toFixed(2)+'</td></tr></table><br><table><tr><th>Setup</th><th>N</th><th>Exp. R</th></tr>';
 Object.keys(bySet).forEach(function(k){var b=bySet[k],e=b.s/b.n;h+='<tr><td>'+k+'</td><td>'+b.n+'</td><td class="'+(e>0?'pos':'neg')+'">'+e.toFixed(3)+'</td></tr>'});
 h+='</table><div class="info">'+(exp>0?'Expectativa positiva neste período, mas valide em outro período antes de usar dinheiro real.':'⚠️ Expectativa NEGATIVA: com estes parâmetros, o sistema perde dinheiro depois das taxas. Não opere ao vivo.')+
 ' Entrada na abertura da vela seguinte, tendência HTF só de velas já fechadas, VWAP diário, stop antes do alvo se caírem na mesma vela.</div>';
 bt.innerHTML=h}
function push(t,m,tag){var tp=ntfy.value.trim();if(!tp)return;fetch('https://ntfy.sh/'+encodeURIComponent(tp),{method:'POST',headers:{'Title':t,'Tags':tag||'dart','Priority':'high'},body:m}).catch(function(){})}
function beep(){try{var A=window.AudioContext||window.webkitAudioContext,c=new A(),o=c.createOscillator();o.connect(c.destination);o.frequency.value=880;o.start();o.stop(c.currentTime+.3)}catch(e){}}
function fmt(v){return v>=100?v.toFixed(2):v>=1?v.toFixed(4):v.toPrecision(5)}
function hh(ms){return new Date(ms).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}
function sessaoPar(v5,P,C,ini){
 var h=[],ult=-99;
 for(var i=60;i<v5.length;i++){
  if(i-ult<12)continue;var g=gatilho(v5,P,i,C.modo);if(!g)continue;ult=i;if(v5[i].t<ini)continue;
  var p=plano(v5,i,g,C),st='ABERTO',cores=[],fav=0;
  for(var f=1;f<=C.maxb;f++){var x=v5[i+f];if(!x)break;
   if(f<=5){var verde=x.c>=x.o,af=(g.lado===1)===verde;cores.push({v:verde,a:af});if(af)fav++}
   if(st==='ABERTO'){
    var s1=g.lado===1?x.l<=p.stop:x.h>=p.stop,a1=g.lado===1?x.h>=p.alvo:x.l<=p.alvo;
    if(s1)st='STOP';else if(a1)st='ALVO'}
   if(f>=5&&st!=='ABERTO')break}
  if(st==='ABERTO'&&v5[i+C.maxb])st='TEMPO';
  h.push({t:v5[i].t,lado:g.lado,setup:g.setup,st:st,cores:cores,fav:fav})}
 return h}
function renderSessao(porPar,C,ini){
 var tot=0,L=0,S=0,W=0,X=0,O=0,somaFav=0,nFav=0,todos=[],linhas='';
 Object.keys(porPar).forEach(function(s){
  var h=porPar[s],l=0,sh=0,w=0,x=0,o=0;
  h.forEach(function(e){e.par=s;todos.push(e);if(e.lado===1)l++;else sh++;
   if(e.st==='ALVO')w++;else if(e.st==='STOP')x++;else o++;
   if(e.cores.length){somaFav+=e.fav/e.cores.length*100;nFav++}});
  tot+=h.length;L+=l;S+=sh;W+=w;X+=x;O+=o;
  var fe=w+x;
  linhas+='<tr><td>'+s.replace('USDT','')+'</td><td>'+h.length+'</td><td><span class="pos">'+l+'▲</span> <span class="neg">'+sh+'▼</span></td><td class="pos">'+w+'</td><td class="neg">'+x+'</td><td>'+o+'</td><td>'+(fe?Math.round(w/fe*100)+'%':'--')+'</td></tr>'});
 var fe=W+X,html='<div class="trade-box"><div class="tbox"><div class="tlbl">SINAIS</div><div class="tval" style="color:#f0b90b">'+tot+'</div><div class="tlbl"><span class="pos">'+L+' alta</span> / <span class="neg">'+S+' baixa</span></div></div>'+
  '<div class="tbox"><div class="tlbl">DERAM CERTO</div><div class="tval pos">'+W+(fe?' ('+Math.round(W/fe*100)+'%)':'')+'</div><div class="tlbl">'+X+' stops • '+O+' em curso</div></div>'+
  '<div class="tbox"><div class="tlbl">5 VELAS A FAVOR</div><div class="tval" style="color:#38bdf8">'+(nFav?Math.round(somaFav/nFav):0)+'%</div><div class="tlbl">média pós-sinal</div></div></div>'+
  '<table style="margin-top:10px"><tr><th>Par</th><th>Sinais</th><th>Lado</th><th>Alvo</th><th>Stop</th><th>Aberto</th><th>Acerto</th></tr>'+linhas+'</table>';
 todos.sort(function(a,b){return b.t-a.t});
 html+='<div class="info" style="margin-top:10px">Entradas da sessão (mais recentes primeiro). Quadrados = as 5 velas seguintes: cor real da vela, ✓ a favor, ✗ contra.</div><div class="hist-list">';
 if(!todos.length)html+='<div class="info">Nenhum sinal desde o início da sessão.</div>';
 todos.slice(0,80).forEach(function(e){
  var long=e.lado===1,badge=e.st==='ALVO'?'<b class="pos">✅ ALVO</b>':e.st==='STOP'?'<b class="neg">❌ STOP</b>':e.st==='TEMPO'?'<b style="color:#848e9c">⏱ TEMPO</b>':'<b style="color:#f0b90b">⏳ EM CURSO</b>',q='';
  for(var k=0;k<5;k++){var c=e.cores[k];q+=c?'<span class="q '+(c.v?'q-g':'q-r')+'">'+(c.a?'✓':'✗')+'</span>':'<span class="q q-n">·</span>'}
  html+='<div class="hitem '+(long?'h-long':'h-short')+'"><div class="h-top"><span><b>'+hh(e.t+3e5)+'</b> • '+e.par.replace('USDT','')+' <b class="'+(long?'pos':'neg')+'">'+(long?'🟢 LONG (alta)':'🔴 SHORT (baixa)')+'</b></span>'+badge+'</div>'+
   '<div class="h-bot"><span>'+e.setup+'</span><span>'+q+' ('+e.fav+'/'+e.cores.length+')</span></div></div>'});
 html+='</div><div class="info">Sessão = desde 00:00 UTC ('+hh(ini)+' no seu horário). ALVO/STOP simulados com os parâmetros acima, entrada na abertura da vela seguinte, custos não descontados aqui.</div>';
 document.getElementById('sessao').innerHTML=html}
async function radarCiclo(){
 if(rodando)return;rodando=true;var C=cfg(),cards='',semSinal='',nSig=0,porPar={};
 var d0=new Date(),ini=Date.UTC(d0.getUTCFullYear(),d0.getUTCMonth(),d0.getUTCDate());
 try{var lista=BASE.filter(function(s){return sel[s]});
  for(var k=0;k<lista.length;k++){var s=lista[k],nome=s.replace('USDT',''),v5=await kl(s,'5m',1000,Date.now()-3.4*864e5);if(!v5||v5.length<300){semSinal+='<div class="nosig"><b>'+nome+'</b>: sem dados</div>';continue}
   v5.pop();
   var P=prep(v5),i=v5.length-1,g=gatilho(v5,P,i,C.modo);
   porPar[s]=sessaoPar(v5,P,C,ini);
   if(g){nSig++;
    var long=g.lado===1,d=g.mr*C.smin,ent=v5[i].c,dp=d/ent,riscoUSD=C.banca*C.risco/100,pos=riscoUSD/dp,alav=Math.max(1,Math.ceil(pos/C.banca));
    var st=ent-g.lado*d,al=ent+g.lado*d*C.rr,custoR=C.custo/dp;
    cards+='<div class="sig '+(long?'sig-long':'sig-short')+'">'+
     '<div class="sig-tit">'+(long?'🟢 LONG (COMPRA / ALTA)':'🔴 SHORT (VENDA / BAIXA)')+' • '+nome+'</div>'+
     '<div>'+g.setup+' • vela fechada às '+hh(v5[i].t+3e5)+'</div>'+
     '<div class="sig-grid"><div><b>ENTRADA</b>'+fmt(ent)+'</div><div><b>STOP</b>'+fmt(st)+'</div><div><b>ALVO</b>'+fmt(al)+'</div></div>'+
     '<div>Posição: US\( '+pos.toFixed(0)+' • alavancagem ~'+alav+'x • risco US\) '+riscoUSD.toFixed(2)+'</div>'+
     '<div class="info">Custo de taxas = '+custoR.toFixed(2)+'R</div></div>';
    if(ultAlerta[s]!==v5[i].t){ultAlerta[s]=v5[i].t;beep();
     push((long?'LONG ':'SHORT ')+nome+' ('+g.setup+')',
      (long?'COMPRA (ALTA)':'VENDA (BAIXA)')+' '+nome+'\nEntrada ~'+fmt(ent)+'\nStop '+fmt(st)+'\nAlvo '+fmt(al)+'\nPosicao US\( '+pos.toFixed(0)+' (alav ~'+alav+'x)\nRisco US\) '+riscoUSD.toFixed(2),
      long?'green_circle':'red_circle')}}
   else semSinal+='<div class="nosig"><b>'+nome+'</b>: sem sinal</div>'}
  radar.innerHTML=(nSig?cards:'<div class="nosig">Nenhum sinal na última vela fechada.</div>')+semSinal+'<div class="info">Atualizado '+new Date().toLocaleTimeString()+'</div>';
  renderSessao(porPar,C,ini)}
 finally{rodando=false}}
function iniciar(){
 try{
  document.getElementById('ver').innerText='App v5 • rodando '+new Date().toLocaleTimeString();
  rodarBacktest().catch(function(e){bt.innerHTML='Erro: '+e.message});
  radarCiclo().catch(function(e){radar.innerHTML='Erro: '+e.message});
  if(!timer)timer=setInterval(function(){radarCiclo().catch(function(){})},30000);
 }catch(e){document.getElementById('ver').innerText='Erro: '+e.message}
}
draw();
iniciar();
