// Teste da composição do BDI por obra, do memorial, do BDI reduzido e da transição de 2027 a 2033, com dados fictícios.
// Uso: node tests/bdi.test.js   (requer o pacote playwright; PLAYWRIGHT=caminho, se não estiver no projeto)
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
const http=require('http'),fs=require('fs'),path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'));
let ok=0,fail=0;const t=(n,c,x)=>{c?ok++:fail++;console.log((c?'  ok   ':' FALHA ')+n+(c?'':' → '+JSON.stringify(x)))},perto=(a,b,e=1e-6)=>Math.abs(a-b)<e;
(async()=>{
 const srv=http.createServer((q,r)=>{if(q.url==='/')r.end(html);else{r.statusCode=404;r.end()}});await new Promise(r=>srv.listen(0,r));
 const b=await chromium.launch(),p=await b.newPage(),erros=[];p.on('pageerror',e=>erros.push(e.message));p.setDefaultTimeout(5000);
 const abre=async()=>{await p.goto(`http://localhost:${srv.address().port}/`,{waitUntil:'domcontentloaded'});await p.waitForFunction('window.PRONTO')};await abre();
 const ev=(f,a)=>p.evaluate(f,a),espera=()=>p.waitForTimeout(120),campo=(k,v)=>p.fill(`[data-bdi="${k}"]`,v),clica=async s=>{await p.click(s);await espera()};
 const abreBDI=ref=>ev(ref=>{if(ref)S.ref=ref;VIEW='bdi';render();document.querySelectorAll('#app details').forEach(d=>d.open=true)},ref),res=()=>p.innerText('#bdiRes');
 await ev(async()=>{const f=(id,nome,extra)=>({...blank(),id,nome,grupos:[{n:1,nome:'G'}],...vazios(),itens:[{c:'1.1',d:'S',g:1,v:1000000,r:0}],...extra});
  const l=[f('a','Obra A <b>x</b>',{inicio:'2026-07-01',fim:'2033-12-31',bdi:22}),f('b','Obra B',{inicio:'2027-01-01',fim:'2027-12-31',baseline:{'2027-01':10,'2027-02':20,'2027-12':100}}),f('c','Obra C',{bdiComp:{ac:5,sg:.8,r:1.27,df:1.23,l:7.4,pis:.65,cofins:3,iss:2,cprb:0,cbs:10.4,ibs:.1,red:50,cred:0,regime:'pis',data:'2026-12-01'}})];
  for(const o of l){await saveMeta(o);await saveItens(o)}S.obras=l;S.sel='a'});
 await abreBDI('2026-12-28');

 // tipo de obra e análise das parcelas
 const s=1+.04+.008+.0127,bPis=(s*1.0123*1.074/(1-.0665)-1)*100;
 t('custo direto vem do orçamento',/R\$\s1\.000\.000,00/.test(await res())&&(await res()).includes(bPis.toFixed(2).replace('.',',')+'%'),await res());
 t('sem parcelas fora da faixa',!/Fora da faixa de ref/.test(await res()));
 await campo('l','12');t('parcela fora da faixa pede justificativa',/Fora da faixa de referência: lucro\. Registre/.test(await res())&&/acima do 3º quartil/.test(await res()));
 await campo('c.just','Risco <i>local</i>');t('justificativa retira o aviso',!/Registre a justificativa/.test(await res()));
 await p.selectOption('[name=btipo]','port');t('faixas seguem o tipo',/7,14%/.test(await res())&&/30,95%/.test(await res()));
 await clica('[data-act=bdiMed]');t('valores médios do tipo',await ev(()=>BV.ac===5.52&&BV.l===8.4&&BV.iss===3));
 await p.selectOption('[name=btipo]','edif');await clica('[data-act=bdiMed]');

 // BDI reduzido
 await ev(()=>document.querySelectorAll('#app details').forEach(d=>d.open=true));await campo('e.base','200.000');
 const be=((1+.0345+.0048+.0085)*1.0085*1.0511/(1-.0365)-1)*100,m=bPis*.8+be*.2;
 let x=await ev(()=>mixBDI(BV,BE,1e6,'pis'));t('BDI reduzido e ponderado',perto(x.be,be)&&perto(x.b,m),[x,be,m]);
 await campo('e.base','2.000.000');t('equipamento acima do custo é recusado',/superior ao custo direto/.test(await res()));await campo('e.base','200.000');

 // transição
 const T=await ev(()=>transicao(BV,BE,BC,O(),1e6)),per=y=>T.L.find(r=>r.y===y);
 t('períodos cobrem o prazo, com 2027 dividido',T.L.length===9&&T.L[1].f==='2027-02-28'&&T.L[2].i==='2027-03-01'&&perto(T.L.reduce((a,r)=>a+r.peso,0),1),T.L.map(r=>[r.i,r.f]));
 t('ISS cai de 2029 a 2032 e acaba em 2033',[2028,2029,2030,2031,2032,2033].every((y,i)=>perto(per(y).v.iss,[3,2.7,2.4,2.1,1.8,0][i])),T.L.map(r=>r.v.iss));
 t('IBS estimado cresce por frações',[2028,2029,2030,2031,2032,2033].every((y,i)=>perto(per(y).v.ibs,[.1,1.6,3.2,4.8,6.4,16][i]))&&per(2028).v.cbs===10.4&&per(2029).v.cbs===10.5,T.L.map(r=>r.v.ibs));
 const b33=(s*1.0123*1.074-1)*100,e33=(1.0478*1.0085*1.0511-1)*100;t('BDI de 2033 sem ISS',perto(per(2033).m.b,b33*.8+e33*.2)&&perto(per(2033).m.x,((100+b33)*.8+(100+e33)*.2)*.265*.5),per(2033).m);
 t('estimativa é identificada',/CBS de 2028 em diante e o IBS de 2029 em diante são estimativas/.test(await res())&&/falta de cronograma/.test(await res()));
 await campo('c.ibs2029','2');t('alíquota fixada prevalece',await ev(()=>transicao(BV,BE,BC,O(),1e6).L.find(r=>r.y===2029).v.ibs===2));await campo('c.ibs2029','');
 t('campo vazio volta à estimativa',await ev(()=>Math.abs(transicao(BV,BE,BC,O(),1e6).L.find(r=>r.y===2029).v.ibs-1.6)<1e-9));
 t('CPRB acaba em 2028',await ev(()=>{const r=transicao({...BV,cprb:2.7},BE,BC,O(),1e6).L;return r[0].v.cprb===2.7&&r[1].v.cprb===1.8&&r[2].v.cprb===1.8&&r[3].v.cprb===0}));

 // gravação
 await clica('[data-act=bdiGrava][data-id=nada]');t('gravar composição não muda o BDI',await ev(()=>S.obras[0].bdi===22&&S.obras[0].bdiComp.e.base===200000),await p.innerText('#toast'));
 await clica('[data-act=bdiMemo]');let r=await p.innerText('#rel');
 t('memorial demonstra o cálculo',r.includes('(1 + 0,0400 + 0,0080 + 0,0127) × (1 + 0,0123) × (1 + 0,0740) ÷ (1 − 0,0665)')&&r.includes('Ponderado')&&/Súmula nº 253/.test(r)&&r.includes('Risco <i>local</i>'),r.slice(0,900));
 t('memorial aponta diferença do cadastro',/BDI do cadastro da obra \(22,00%\) difere/.test(r));t('nome escapado',await ev(()=>!document.querySelector('#rel .id b b')));
 await abreBDI();await clica('[data-act=bdiGrava][data-id=ref]');t('aplicar grava o BDI ponderado',await ev(()=>S.obras[0].bdi)===Math.round(m*100)/100);
 await ev(()=>{S.ref='2027-06-30'});await abreBDI();t('regime IBS/CBS sem comparação do total',/BDI, sem IBS e CBS/i.test(await res())&&!/BDI total\t/i.test(await res()));
 await clica('[data-act=bdiGrava][data-id=medio]');t('aplicar o médio do prazo',await ev(()=>S.obras[0].bdi)===Math.round(T.b*100)/100);
 await ev(()=>{RT='bdi';RO='a';VIEW='relatorios';render()});r=await p.innerText('#rel');t('memorial do médio confere com o cadastro',/Aplicada à obra a média do prazo/.test(r)&&!/difere/.test(r));
 await ev(()=>{S.obras[0].itens[0].v=1100000;render()});t('memorial avisa mudança do orçamento',/orçamento mudou/.test(await p.innerText('#rel')));

 // obras distintas
 await ev(()=>{S.sel='b';S.ref='2026-12-28'});await abreBDI();t('outra obra não herda valores',await ev(()=>BE.base===0&&!BC.just&&BV.ac===4));
 const Tb=await ev(()=>transicao(BV,BE,BC,O(),1e6));t('cronograma define o peso',Tb.crono&&Tb.L.length===2&&perto(Tb.L[0].peso,.2)&&perto(Tb.L[1].peso,.8),Tb.L);
 await ev(()=>{S.sel='c'});await abreBDI();t('composição antiga é lida',await ev(()=>BV.ac===5&&BV.iss===2&&BE.base===0));
 t('sem prazo, pede as datas',/Informe início e término/.test(await res()));
 await ev(()=>{RT='bdi';RO='*';VIEW='relatorios';render()});r=await p.innerText('#rel');t('memorial das obras sem erro',/não tem composição/.test(r)&&!/NaN|undefined|Infinity/.test(r));
 await abre();await ev(()=>{S.sel='a'});await abreBDI('2026-12-28');t('composição persiste ao reabrir',await ev(()=>BE.base===200000&&BC.just==='Risco <i>local</i>'&&BC.fim==='2033-12-31'));
 // ISS por município
 t('município reconhecido por nome e UF',await ev(()=>issMun('Joinville/SC')?.a===2&&issMun('SAO PAULO - SP')?.a===5&&issMun('Porto Alegre')?.a===2.5&&issMun('florianópolis (SC)')?.a===3&&issMun('Curitiba-PR')?.a===5&&issMun('Campo Grande/AL')===null&&issMun('')===null&&issMun('Pinhais/PR')===null));
 await ev(async()=>{const o={...blank(),id:'d',nome:'Obra D',municipio:'Joinville/SC',grupos:[{n:1,nome:'G'}],...vazios(),itens:[{c:'1',d:'S',g:1,v:1000,r:0}]};await saveMeta(o);await saveItens(o);S.obras.push(o);S.sel='d'});
 await abreBDI();t('nova composição parte do ISS do município',await ev(()=>BV.iss===2)&&!/difere do calculado/.test(await res()));
 await campo('c.dedIss','25');t('dedução gera aviso até ser aplicada',/difere do calculado para Joinville\/SC \(1,50%\)/.test(await res()));await clica('[data-act=issUsa]');t('ISS efetivo aplicado',await ev(()=>BV.iss===1.5));
 await p.selectOption('[name=issmun]','Curitiba/PR');await clica('[data-act=issUsa]');t('troca de município',await ev(()=>BV.iss===5&&!BC.dedIss));
 await clica('[data-act=bdiGrava][data-id=nada]');await clica('[data-act=bdiMemo]');r=await p.innerText('#rel');t('memorial traz o ISS municipal',/Curitiba\/PR: alíquota de 5,00%/.test(r)&&/Decreto nº 1\.705\/2024/.test(r));
 await ev(()=>{S.sel='c'});await abreBDI();t('composição gravada não muda pelo município',await ev(()=>BV.iss===2));
 await ev(()=>{S.sel='d';VIEW='obra';TAB='empreiteiros';render()});await clica('[data-act=empNovo]');t('contrato orienta sem preencher a retenção',/ISS em Joinville\/SC: 2,00%/.test(await p.innerText('#app'))&&await p.inputValue('form[data-form=empC] [name=pIss]')==='0');
 // cenários
 const sn=await ev(()=>[simplesIV(180000,2026),simplesIV(1800000,2026),simplesIV(3000000,2027),simplesIV(3000000,2030),simplesIV(4000000,2027),simplesIV(3000000,2033),simplesIV(1800000,2029),simplesIV(5000000,2026)]);
 t('Anexo IV: 1ª e 4ª faixas',perto(sn[0].iss,4.5*.445)&&perto(sn[0].resto,4.5*.215)&&perto(sn[1].ef,11.79)&&perto(sn[1].iss,11.79*.4)&&perto(sn[1].resto,11.79*.23),sn);
 const e5=22-183780/3e4;t('Anexo IV: 5ª faixa acima de 12,5%',perto(sn[2].iss,5)&&perto(sn[2].resto,(e5-5)*.3667)&&sn[3].iss===4&&perto(sn[3].resto,(e5-4)*.4411)&&sn[5].iss===0&&perto(sn[5].resto,e5*.62),sn);
 t('Anexo IV: 6ª faixa, 2029 e limite',sn[4].faixa===6&&perto(sn[4].ef,32.9-20.7)&&sn[4].iss===0&&perto(sn[6].iss,11.79*.36)&&perto(sn[6].resto,11.79*.27)&&sn[7]===null,sn);
 await ev(async()=>{const o={...blank(),id:'e',nome:'Obra E',municipio:'Curitiba/PR',inicio:'2026-07-01',fim:'2029-06-30',grupos:[{n:1,nome:'G'}],...vazios(),itens:[{c:'1',d:'S',g:1,v:1000000,r:0}]};await saveMeta(o);await saveItens(o);S.obras.push(o);S.sel='e'});await abreBDI('2026-12-28');
 let cs=await ev(()=>calcCens({v:BV,e:BE,c:BC},O(),'pis',S.ref,1e6));t('presumido e real coincidem; RET reduz PIS e Cofins',cs[0].m.b===cs[1].m.b&&perto(cs[0].m.b,(s*1.0123*1.074/(1-.0865)-1)*100)&&perto(cs[3].m.b,(s*1.0123*1.074/(1-.0708)-1)*100)&&perto(cs[2].m.b,(s*1.0123*1.074/(1-.1179*.63)-1)*100),cs.map(x=>x.m?.b));
 await abreBDI('2027-06-30');cs=await ev(()=>calcCens({v:BV,e:BE,c:BC},O(),'cbs',S.ref,1e6));const cr=(.5*.105/1.105+.15*.0525/1.0525)*100,K=s*1.0123*1.074;
 t('créditos pela divisão do custo',perto(cs[0].v.cred,cr)&&perto(cs[0].m.b,(K*(1-cr/100)/.95-1)*100)&&perto(cs[0].cc,cs[0].m.x/100),[cs[0].v.cred,cr]);
 t('Simples e RET recolhem por dentro, sem crédito',perto(cs[2].v.din,11.79*.23)&&cs[2].v.cred===0&&cs[2].m.x===0&&cs[2].cc>0&&perto(cs[3].v.din,2.08)&&cs[3].v.cred===0&&cs[3].cc===0&&perto(cs[3].m.b,(K/(1-.0708)-1)*100),cs);
 const lim=await ev(()=>{const k={...cen0('lp'),mat:90,serv:0,eqp:0,cont:'nao'},v={...BV,l:0,ac:0,df:0,sg:0,r:0},r=cenV(v,k,2027,'cbs');return[r.lim,r.cred,ibsCbs(r),cenV(v,{...k,cont:'sim'},2027,'cbs').cred]});t('crédito limitado ao débito',lim[0]&&perto(lim[1],lim[2])&&lim[3]>lim[1],lim);
 t('RET com Simples é recusado',await ev(()=>/art\. 17, XIV/.test(cenV(BV,cen0('sn','ret'),2027,'cbs').erro)));
 await p.fill('[data-cen="2.rbt"]','2.400.000');t('receita do Simples com separador de milhar',await ev(()=>BC.cens[2].rbt===2400000));await p.fill('[data-cen="2.rbt"]','1.800.000');
 await p.fill('[data-cen="0.mat"]','90');t('divisão acima de 100% é recusada',/Cenário 1: A divisão do custo deve somar 100%/.test(await p.innerText('#cenRes')));
 await p.selectOption('[data-cen="0.div"]','sub');await espera();t('divisão predefinida',await ev(()=>BC.cens[0].serv===45&&moC(BC.cens[0])===15));
 await clica('[data-act=cenUsa][data-id="2"]');t('cenário aplicado à calculadora',/IBS e CBS por dentro/i.test(await res())&&await ev(()=>!document.querySelector('[data-bdi=cred]')),await res());
 const tc=await ev(()=>transicao(BV,BE,BC,O(),1e6));t('transição segue o cenário',tc.L.length===5&&perto(tc.L[0].v.cofins,11.79*.23)&&perto(tc.L[2].v.din,11.79*.23)&&perto(tc.L[4].v.iss,11.79*.36),tc.L.map(r=>r.v));
 await clica('[data-act=bdiGrava][data-id=nada]');await ev(()=>{RT="bdi";RO="e";VIEW="relatorios";render()});r=await p.innerText('#rel');t('memorial traz o cenário e a comparação',/Cenário tributário adotado/.test(r)&&/Cenários comparados/.test(r)&&/Simples Nacional \(Anexo IV\)/.test(r)&&!/NaN|undefined|Infinity/.test(r));
 await abreBDI();await clica('[data-act=cenFora]');t('volta à digitação manual',await ev(()=>!BC.cen&&!!document.querySelector('[data-bdi=cred]')));await clica('[data-act=cenUsa][data-id="0"]');
 await p.setViewportSize({width:390,height:800});const w=await ev(()=>[document.documentElement.scrollWidth,innerWidth]);t('sem rolagem lateral no celular',w[0]<=w[1],w);
 const inv=await ev(()=>{const r=[];for(const ref of['2025-01-10','2026-12-28','2027-03-01','2030-05-05','2034-01-01'])for(const id of['a','b','c','e']){S.ref=ref;S.sel=id;VIEW='bdi';render();if(/NaN|undefined|Infinity/.test($('#app').innerText))r.push(ref+id)}return r});
 t('telas sem valores inválidos',!inv.length,inv);t('sem erros de página',!erros.length,erros);
 if(process.env.FOTO){await p.setViewportSize({width:1200,height:900});await ev(()=>{S.sel='e';S.ref='2027-06-30';VIEW='bdi';render();document.querySelector('header').style.position='static'});await p.screenshot({path:process.env.FOTO+'1.png',fullPage:true});await ev(()=>{RT='bdi';RO='e';VIEW='relatorios';render()});await p.screenshot({path:process.env.FOTO+'2.png',fullPage:true})}
 await b.close();srv.close();console.log(`\n${ok} ok, ${fail} falha(s)`);process.exit(fail?1:0)})().catch(e=>{console.error(e);process.exit(1)});
