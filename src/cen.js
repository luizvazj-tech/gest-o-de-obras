/* ===== cenários do BDI: regime tributário, divisão do custo e RET =====
   LC 123/2006, art. 18, § 5º-C, e Anexo IV (redação da LC 214/2025 desde 2027); Lei 10.833/2003, arts. 10, XX, e 15, V;
   Lei 10.931/2004, arts. 4º e 8º; LC 214/2025, arts. 41, § 3º, 47, 255, § 5º, e 485. */
const REGC={lp:'Lucro presumido',lr:'Lucro real',sn:'Simples Nacional (Anexo IV)',snr:'Simples, com IBS e CBS no regime regular'};
const RETC={nao:'Sem RET',ret:'RET geral (4%)',rets:'RET de interesse social (1%)'};
/* divisões do custo direto: hipóteses de trabalho, não dados da empresa. mo é a diferença até 100% */
const DIVC={eq:['Equilibrada',45,15,5],mat:['Mais materiais',55,10,5],mo:['Mais mão de obra própria',35,10,5],sub:['Mais serviços contratados',35,45,5],per:['Personalizada']};
const cen0=(reg,ret='nao')=>({reg,ret,div:'eq',mat:45,serv:15,eqp:5,forn:100,rbt:1800000,cont:'sim'});
const CEN_PAD=()=>[cen0('lp'),cen0('lr'),cen0('sn'),cen0('lp','ret')];
const moC=k=>100-(k.mat||0)-(k.serv||0)-(k.eqp||0);
/* Anexo IV: alíquota efetiva, parcela do ISS e parcela de PIS/Cofins ou de CBS/IBS. IRPJ e CSLL ficam fora do BDI (Acórdão 2622/2013, item 9.3) */
const SN4=[[180000,4.5,0,66,44.5],[360000,9,8100,65,40],[720000,10.2,12420,64,40],[1800000,14,39780,63,40],[3600000,22,183780,62,40],[4800000,33,828000,25,0]];
const SN5={2029:[4.5,.4063],2030:[4,.4411],2031:[3.5,.4723],2032:[3,.5]};
function simplesIV(rbt,y){if(!(rbt>0)||rbt>4800000)return null;const i=SN4.findIndex(f=>rbt<=f[0]);let[,al,ded,tot,pi]=SN4[i];if(i===5&&(y===2027||y===2028)){al=32.9;tot=24.7}
 const ef=(rbt*al/100-ded)/rbt*100,fi=fIss(y);if(i===4&&ef>12.5&&y<2033){const[fx,q]=SN5[y]||[5,.3667];return{faixa:5,ef,iss:fx,resto:(ef-fx)*q}}
 const iss=ef*pi/100*fi;return{faixa:i+1,ef,iss,resto:ef*tot/100-iss}}
/* tributos e créditos do cenário k no ano y; v traz os percentuais comuns, já com o ISS e as alíquotas do ano */
function cenV(v,k,y,reg){const cbs=reg==='cbs',r={...v,din:0,cred:0},p=x=>(x||0)/100,erro=t=>({...r,erro:t}),sn=k.reg==='sn'||k.reg==='snr';
 if([k.mat,k.serv,k.eqp,k.forn].some(x=>(x||0)<0)||moC(k)<-1e-9||k.forn>100)return erro('A divisão do custo deve somar 100%, sem parcela negativa.');
 if(sn&&k.ret!=='nao')return erro('A empresa dedicada à incorporação não pode optar pelo Simples Nacional (LC 123/2006, art. 17, XIV). O RET exige outro regime.');
 if(k.ret!=='nao'){const[a,b]=k.ret==='ret'?[.37,1.71]:[.09,.44];if(cbs)Object.assign(r,{din:a+b,cbs:0,ibs:0});else Object.assign(r,{pis:a,cofins:b});return r}
 if(sn){const s=simplesIV(k.rbt,y);if(!s)return erro('A receita de 12 meses deve ser maior que zero e de até R$ 4.800.000,00 para o Simples Nacional.');
  if(s.faixa<6)r.iss=s.iss;r.sn=s;if(!cbs)return Object.assign(r,{pis:0,cofins:s.resto});if(k.reg==='sn')return Object.assign(r,{din:s.resto,cbs:0,ibs:s.faixa===6?v.ibs:0})}
 else if(!cbs)return Object.assign(r,{pis:.65,cofins:3});
 /* créditos: parcela de IBS e CBS contida no preço pago ao fornecedor; serviços de construção com a redução de alíquota */
 const t=p(v.cbs)+p(v.ibs),q=x=>x/(1+x),f=p(k.forn),cs=(p(k.serv)*q(t*(1-p(v.red)))+p(k.eqp)*q(t))*f;let cm=p(k.mat)*q(t)*f;
 if(k.cont==='nao'){const K=(1+p(r.ac)+p(r.sg)+p(r.r))*(1+p(r.df))*(1+p(r.l))/(1-p(r.iss)-p(r.cprb))*(1-p(r.iss))*t*(1-p(v.red)),lim=(1-cs)*K/(1+K);if(cm>lim){cm=lim;r.lim=true}}
 r.cred=(cm+cs)*100;return r}
const efV=(v,c,y,reg)=>c.cen?cenV(v,c.cen,y,reg):v;
const cenTxt=k=>`${REGC[k.reg]}, ${k.ret==='nao'?'sem RET':RETC[k.ret]}${k.reg.startsWith('sn')?`, receita de 12 meses de ${money(k.rbt)}`:''}; ${k.div==='per'?'custo informado':'hipótese de custo'}: materiais ${pct(k.mat||0,0)}, serviços ${pct(k.serv||0,0)}, equipamentos ${pct(k.eqp||0,0)} e mão de obra ${pct(moC(k),0)}; compras com crédito: ${pct(k.forn||0,0)}; contratante ${k.cont==='nao'?'sem direito a crédito':'com direito a crédito'}`;
/* comparação na data de referência e na média do prazo */
function calcCens(d,o,reg,ref,T){const y=+ref.slice(0,4),b0=y>=2029&&reg==='cbs'?{...d.v,iss:(d.v.iss||0)*fIss(y),cbs:estCbs(d.c,y),ibs:estIbs(d.c,y)}:d.v,cs=d.c.cens||CEN_PAD();
 return cs.map(k=>{const v=cenV(b0,k,y,reg);if(v.erro)return{k,erro:v.erro};const m=mixBDI(v,d.e,T,reg);if(!m)return{k,erro:'Percentuais inválidos.'};
  const tr=transicao(d.v,d.e,{...d.c,cen:k},o,T),preco=1+m.b/100,tot=preco+m.x/100;
  /* crédito do contratante contribuinte: o IBS e a CBS destacados ou os pagos por dentro no Simples; o RET não gera crédito (art. 485, § 4º) */
  const cc=reg!=='cbs'||k.cont==='nao'||k.ret!=='nao'?0:m.x/100+preco*(v.din||0)/100;return{k,v,m,tr,tot,cc,liq:tot-cc}})}
function resCens(d,o,reg,ref){const T=baseDe(d.v,o),L=calcCens(d,o,reg,ref,T),cbs=reg==='cbs',ok=L.filter(x=>!x.erro),men=Math.min(...ok.map(x=>x.liq)),b0=L[0].erro?null:L[0].tot;
 const lin=(n,f)=>[n,...L.map(x=>x.erro?'—':f(x))],R=[lin('Regime',x=>`${esc(REGC[x.k.reg])}<small>${esc(RETC[x.k.ret])}</small>`),lin(cbs?'IBS e CBS pagos por dentro':'PIS e Cofins no preço',x=>pct(cbs?x.v.din:x.v.pis+x.v.cofins)),lin('ISS no preço',x=>pct(x.v.iss)),
  ...(cbs?[lin('Créditos contidos no custo',x=>pct(x.v.cred)+(x.v.lim?'<small>limitado ao débito</small>':''))]:[]),lin('BDI',x=>`<b>${pct(x.m.b)}</b>`),...(cbs?[lin('IBS e CBS destacados',x=>pct(x.m.x)),lin('Acréscimo total sobre o custo',x=>pct((x.tot-1)*100)),lin('Custo final, após crédito do contratante',x=>`${pct((x.liq-1)*100)}${x.liq-men<1e-9?'<small>● menor</small>':''}`)]:[]),
  ...(T?[lin('Preço total',x=>money(T*x.tot)),lin('Diferença para o cenário 1',x=>b0==null?'—':money(T*(x.tot-b0)))]:[]),...(ok.some(x=>x.tr)?[lin('BDI médio no prazo',x=>x.tr?pct(x.tr.b):'—'),lin('Acréscimo total médio no prazo',x=>x.tr?pct(x.tr.b+x.tr.x):'—')]:[])];
 return`${L.map((x,i)=>x.erro?`<p class="warn">Cenário ${i+1}: ${esc(x.erro)}</p>`:'').join('')}${tbl([['Em '+br(ref)],...L.map((_,i)=>['Cenário '+(i+1),'r'])],R)}
 <p class="hint">${cbs?'O acréscimo inclui o BDI e os tributos destacados. O custo final desconta o crédito do contratante, se houver.':'Antes de 01/03/2027 não há crédito de IBS e CBS no cálculo. Para comparar o regime novo, altere a data de referência ou veja as médias do prazo.'}${ok.some(x=>x.k.ret!=='nao')?' O cenário com RET mede a receita da incorporadora com as unidades; não é preço de empreitada.':''}${ok.some(x=>x.tr?.est)?' As médias usam alíquotas estimadas: CBS desde 2028 e IBS desde 2029.':''}</p>`}
const cenRes=()=>resCens({v:BV,e:BE,c:BC},O(),regBDI(),S.ref);
function secCens(){const C=BC.cens||CEN_PAD(),sel=(i,k,op)=>`<select style="width:100%;min-width:9.5em;max-width:14em" data-cen="${i}.${k}" aria-label="${k} do cenário ${i+1}">${Object.entries(op).map(([a,b])=>`<option value="${a}" ${C[i][k]===a?'selected':''}>${esc(b)}</option>`).join('')}</select>`,inp=(i,k)=>`<input data-cen="${i}.${k}" aria-label="${k} do cenário ${i+1}" inputmode="decimal" style="width:7em;text-align:right" value="${(C[i][k]||0).toLocaleString('pt-BR')}">`,lin=(n,f)=>[n,...C.map((k,i)=>f(k,i))];
 return`<section><h3>Cenários: regime, divisão do custo e RET</h3><p class="hint">Escolha as alternativas de cada cenário e compare. Os percentuais comuns, como lucro, riscos, ISS e prazo, vêm da calculadora. <b>As divisões do custo e a receita do Simples são hipóteses</b> e devem ser trocadas pelos dados da empresa, quando houver.</p>
 ${BC.cen?`<p><span class="far f-v">● Cenário aplicado à calculadora</span> ${esc(cenTxt(BC.cen))}. <button type="button" class="btn sec" data-act="cenFora">Voltar à digitação manual</button></p>`:''}
 ${tbl([['Alternativa'],...C.map((_,i)=>['Cenário '+(i+1)])],[lin('Regime da empresa',(k,i)=>sel(i,'reg',REGC)),lin('RET da incorporação',(k,i)=>sel(i,'ret',RETC)),lin('Divisão do custo',(k,i)=>sel(i,'div',Object.fromEntries(Object.entries(DIVC).map(([a,b])=>[a,b[0]])))),lin('Materiais (%)',(k,i)=>inp(i,'mat')),lin('Serviços contratados (%)',(k,i)=>inp(i,'serv')),lin('Equipamentos e outros (%)',(k,i)=>inp(i,'eqp')),lin('Mão de obra própria (%)',(k,i)=>`<span data-mo="${i}">${pct(moC(k))}</span>`),lin('Compras com direito a crédito (%)',(k,i)=>inp(i,'forn')),lin('Receita de 12 meses, se Simples (R$)',(k,i)=>k.reg.startsWith('sn')?inp(i,'rbt'):'—'),lin('Contratante tem direito a crédito',(k,i)=>sel(i,'cont',{sim:'Sim',nao:'Não'})),lin('',(k,i)=>`<button type="button" class="btn sec" data-act="cenUsa" data-id="${i}">Usar este</button>`)])}
 <div id="cenRes">${cenRes()}</div>
 <details><summary><b>Como cada alternativa é calculada</b></summary>
 <p><b>Lucro presumido e lucro real.</b> A receita de obras de construção civil fica no regime cumulativo mesmo no lucro real, com PIS e Cofins de 3,65% (Lei nº 10.833/2003, arts. 10, XX, e 15, V). Desde 01/03/2027, ambos seguem o regime regular de IBS e CBS. Por isso, o BDI coincide. A diferença está no IRPJ e na CSLL, que não integram o BDI de referência (Súmula 254/TCU).</p>
 <p><b>Simples Nacional.</b> Construção de imóveis e obras de engenharia seguem o Anexo IV, com contribuição patronal à parte (LC nº 123/2006, art. 18, § 5º-C), que deve estar nos encargos do custo. Entram no BDI só ISS, PIS e Cofins ou, desde 2027, CBS e IBS, pela alíquota efetiva. Acima de R$ 3.600.000,00, o ISS é o do município. A empresa pode recolher IBS e CBS pelo regime regular, com créditos (LC nº 214/2025, art. 41, § 3º); sem essa opção, não há crédito para ela (art. 47, § 9º). O ISS digitado não é usado até esse limite.</p>
 <p><b>RET.</b> Alcança a receita da incorporadora com a venda das unidades, em incorporação com patrimônio de afetação, e não a receita da construtora contratada. Entram no BDI PIS e Cofins de 2,08%, ou 0,53% no interesse social (Lei nº 10.931/2004, arts. 4º e 8º). Desde 01/03/2027, o cálculo supõe a opção pelo recolhimento de IBS e CBS nos mesmos percentuais, sem créditos, admitida se o RET for efetivado antes de 01/01/2029 (LC nº 214/2025, art. 485). O preço, nesse cenário, representa a parcela da receita correspondente à construção. Verificar se há ISS na construção por conta própria [VERIFICAR FONTE OFICIAL].</p>
 <p><b>Créditos.</b> Supõe-se que o custo direto seja o preço pago ao fornecedor, com IBS e CBS. O crédito é a parcela contida nesse preço: alíquota cheia em materiais e equipamentos e metade em serviços de construção (LC nº 214/2025, arts. 47 e 261). Mão de obra própria não gera crédito. Se o contratante não for contribuinte, o crédito dos materiais limita-se ao débito do serviço (art. 255, § 5º). Fornecedores do Simples ou não contribuintes devem reduzir o percentual de compras com crédito. O custo não foi ajustado pela saída de PIS, Cofins, ICMS e ISS dos fornecedores.</p></details></section>`}
function cenEdita(alvo){BC.cens=BC.cens||CEN_PAD();const[i,k]=alvo.dataset.cen.split('.'),c=BC.cens[i];if(alvo.tagName==='SELECT'){c[k]=alvo.value;if(k==='div'&&DIVC[c.div].length>1)[,c.mat,c.serv,c.eqp]=DIVC[c.div]}else{c[k]=num(alvo.value);if(/^(mat|serv|eqp)$/.test(k))c.div='per'}return i}
document.addEventListener('input',ev=>{const t=ev.target;if(!t.dataset?.cen||t.tagName==='SELECT')return;const i=cenEdita(t);$(`[data-mo="${i}"]`).textContent=pct(moC(BC.cens[i]));$(`[data-cen="${i}.div"]`).value=BC.cens[i].div;$('#cenRes').innerHTML=cenRes()});
document.addEventListener('change',ev=>{const t=ev.target;if(!t.dataset?.cen||t.tagName!=='SELECT')return;cenEdita(t);render()});
document.addEventListener('click',ev=>{const t=ev.target.closest?.('[data-act^=cen]');if(!t)return;
 if(t.dataset.act==='cenFora'){delete BC.cen;render()}
 if(t.dataset.act==='cenUsa'){BC.cens=BC.cens||CEN_PAD();const k=BC.cens[t.dataset.id],x=cenV(BV,k,+S.ref.slice(0,4),regBDI());if(x.erro){toast(x.erro,true);return}BC.cen={...k};render();toast('Cenário aplicado à calculadora. Grave a composição para guardá-lo na obra.')}});
