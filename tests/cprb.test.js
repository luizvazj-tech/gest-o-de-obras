// Teste da opção pela CPRB por obra, da média de empregados e da retenção a partir de 2028, com dados fictícios.
// Uso: node tests/cprb.test.js   (requer o pacote playwright; PLAYWRIGHT=caminho, se não estiver no projeto)
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
const http=require('http'),fs=require('fs'),path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'));
let ok=0,fail=0;const t=(n,c,x)=>{c?ok++:fail++;console.log((c?'  ok   ':' FALHA ')+n+(c?'':' → '+JSON.stringify(x)))};
(async()=>{
 const srv=http.createServer((q,r)=>{if(q.url==='/')r.end(html);else{r.statusCode=404;r.end()}});await new Promise(r=>srv.listen(0,r));
 const b=await chromium.launch(),p=await b.newPage(),erros=[];p.on('pageerror',e=>erros.push(e.message));p.setDefaultTimeout(5000);
 const url=`http://localhost:${srv.address().port}/`,abre=async()=>{await p.goto(url,{waitUntil:'domcontentloaded'});await p.waitForFunction('window.PRONTO')};await abre();
 const ev=(f,a)=>p.evaluate(f,a),toast=()=>p.innerText('#toast'),espera=()=>p.waitForTimeout(120);
 const envia=async f=>{await p.click(`form[data-form=${f}] button.btn:not([type=button])`);await espera()};
 const enche=async(f,o)=>{for(const[k,v]of Object.entries(o)){const s=`form[data-form=${f}] [name="${k}"]`;const tag=await p.$eval(s,e=>e.tagName);if(tag==='SELECT')await p.selectOption(s,v);else await p.fill(s,v)}};
 const obra=()=>ev(()=>{location.hash='obra';VIEW='obra';TAB='regularizacao';render()});
 const alertas_=ref=>ev(ref=>alertas(S.obras[0],ref).filter(a=>/CPRB|empregados|previdenci/.test(a.t)).map(a=>a.n+' '+a.t),ref);
 await ev(async()=>{const o={...blank(),id:'t1',nome:'Obra teste',municipio:'Colombo/PR',inicio:'2026-02-01',fim:'2028-06-30',reg:{cno:'1',cnoData:'2026-02-10',area:100},grupos:[{n:1,nome:'G1'}],...vazios(),itens:[{c:'1.1',d:'S1',g:1,v:200000,r:0}]};await saveMeta(o);await saveItens(o);S.obras=[o];S.sel='t1';S.ref='2026-12-28'});

 t('obra com CNO sem regime gera alerta',(await alertas_('2026-12-28')).some(x=>/não definido/.test(x)));
 // empresa e empregados
 await ev(()=>{location.hash='regularizacao';VIEW='regularizacao';SERO.sub='cprb';EMPSEL='nova';render()});
 const meses=(y,v)=>Object.fromEntries(v.map((x,i)=>[`h_${y}-${String(i+1).padStart(2,'0')}`,String(x)]));
 const h24=[55,56,57,54,53,58,59,60,58,57,59,61];
 await enche('cprbE',{nome:'Construtora <b>Teste</b>',raiz:'12.345.678/0001-90',...meses(2024,h24),...meses(2025,Array(12).fill(43)),...meses(2026,[43,43,43,20,20,20])});await envia('cprbE');
 const a=await ev(()=>[avaliaEmp(CPR.empresas[0],2025),avaliaEmp(CPR.empresas[0],2026),impedida(CPR.empresas[0])]);
 t('média de 2024 é 57,25 e o mínimo 42,9375',a[0].b.media===57.25&&a[0].min===42.9375,a[0]);
 t('43 empregados cumprem o mínimo',a[0].st==='v'&&a[0].certo&&a[2]===null,a[0]);
 t('projeção abaixo do mínimo indica risco',a[1].st==='a'&&a[1].proj===25.75&&a[1].min===32.25&&a[1].precisa===33,a[1]);
 t('CNPJ reduzido à raiz e nome escapado',await ev(()=>CPR.empresas[0].id==='12345678'&&!document.querySelector('#app td b')));
 await enche('cprbE',{'h_2026-07':'10,5'});await envia('cprbE');t('quantidade fracionada é recusada',/inválida em 07\/2026/.test(await toast())&&await ev(()=>CPR.empresas[0].hist['2026-07']===undefined),await toast());

 // opção por obra
 await obra();await enche('cprbO',{regime:'cprb',cnae:'421',comp:'2026-01',emp:'12345678'});await envia('cprbO');
 t('infraestrutura não opta por obra',/grupos 412/.test(await toast()));
 await enche('cprbO',{cnae:'412'});await envia('cprbO');t('competência anterior ao CNO é recusada',/anterior ao cadastro/.test(await toast()),await toast());
 await enche('cprbO',{comp:'2026-04'});await envia('cprbO');
 let L=await alertas_('2026-12-28');t('sem comprovante e fora da competência esperada',L.some(x=>/^r .*sem pagamento/.test(x))&&L.some(x=>/esperada é 02\/2026/.test(x))&&L.some(x=>/Risco/.test(x)),L);
 t('sem comprovante, a CPRB não vale',await ev(()=>!cprbVale(S.obras[0],'2026-12-28')));
 await enche('cprbO',{compRec:'2026-04',data:'2026-05-20',forma:'DCTFWeb',doc:'R-1'});await envia('cprbO');
 L=await alertas_('2026-12-28');t('primeira competência com receita é aceita',!L.some(x=>/esperada|sem pagamento/.test(x)),L);
 t('vigência da opção por obra',await ev(()=>['2026-05-19','2026-05-20','2027-12-31','2028-01-01'].map(d=>cprbVale(S.obras[0],d)).join()==='false,true,true,false'));
 t('tela mostra as alíquotas de 2026',/2,70% da receita e 10% da folha/.test(await p.innerText('#app')));
 t('fim do regime é alertado',(await alertas_('2027-10-01')).some(x=>/termina em 31\/12\/2027/.test(x))&&(await alertas_('2028-01-05')).some(x=>/encerrada/.test(x)));
 await enche('cprbO',{regime:'folha'});await envia('cprbO');t('trocar o regime exige confirmação',await ev(()=>S.obras[0].cprb.regime==='cprb')&&/irretratável/.test(await toast()));
 await obra();

 // descumprimento
 const v=await ev(()=>{const e=CPR.empresas[0],h=e.hist;e.hist={...h,...Object.fromEntries(Array.from({length:12},(_,i)=>['2026-'+String(i+1).padStart(2,'0'),30]))};const r=[avaliaEmp(e,2026).st,impedida(e),cprbVale(S.obras[0],'2026-12-28'),cprbVale(S.obras[0],'2027-01-10'),situCprb(S.obras[0],'2027-01-10').some(x=>/vedada desde 2027/.test(x[1]))];e.hist=h;return r});
 t('descumprimento em 2026 veda a CPRB em 2027',v.join()==='r,2027,true,false,true',v);

 // opção da empresa: anual
 const c=await ev(()=>{const o=S.obras[0],k=o.cprb;o.cprb={...k,via:'CNPJ',cnae:'421',comp:'2026-01',compRec:'',data:'2026-02-20'};const r=[cprbVale(o,'2026-12-28'),cprbVale(o,'2027-01-10'),situCprb(o,'2027-01-10').some(x=>/2027 não registrada/.test(x[1])),situCprb(o,'2026-12-28').some(x=>/esperada/.test(x[1]))];o.cprb=k;return r});
 t('opção da empresa vale só no ano',c.join()==='true,false,true,false',c);
 t('regime obrigatório pela data de cadastro',await ev(()=>['2013-03-31','2013-05-31','2013-10-31','2015-11-30','2015-12-01'].map(regraCEI).join()==='folha,cprb,livre,cprb,livre'));

 // simulador SERO e BDI
 const s=await ev(()=>{const o=S.obras[0];SERO.monta();const base={obraId:o.id,nome:'S',cno:'1',resp:{nome:'X',tipoPessoa:'PJ'},end:{mun:'Colombo',uf:'PR'},datas:{inicioObra:'2026-02-01',fimPeriodo:'2026-12-01',dataAfericao:'2026-12-28'},principal:{area:'100'}};SERO.api.nova({...base,opts:{desoneracao:cprbVale(o,'2026-12-28')}});return[...SERO.root.querySelectorAll('[data-p="opts.desoneracao"]')].map(x=>x.checked)});
 t('nova simulação recebe a CPRB da obra',s.length===1&&s[0]===true,s);
 await obra();await p.click('[data-act=simObra]');await espera();t('botão da obra abre o simulador',await ev(()=>SERO.sub==='sim')&&/Dados da obra carregados/.test(await toast()),await toast());
 await ev(()=>{S.ref='2026-12-28';VIEW='bdi';render()});t('BDI avisa falta da CPRB',/registrada com CPRB/.test(await p.innerText('#app')));

 // retenção do empreiteiro
 const r=await ev(()=>{const c={regime:'Optante da CPRB',pInss:3.5,baseInss:'bruto'};return[calcMed(c,{bruto:1000,data:'2027-12-31'}).inss,calcMed(c,{bruto:1000,data:'2028-01-01'}).inss,calcMed({...c,regime:'Regime geral',pInss:3.5},{bruto:1000,data:'2028-01-01'}).inss,parDe(c).regime]});
 t('retenção passa de 3,5% a 11% em 2028',r[0]===35&&r[1]===110&&r[2]===35&&r[3]==='Optante da CPRB',r);

 // regravação e telas
 await abre();t('dados persistem ao reabrir',await ev(()=>S.obras[0].cprb.doc==='R-1'&&CPR.empresas[0].hist['2024-12']===61));
 await ev(()=>{S.ref='2026-12-28';VIEW='regularizacao';SERO.sub='cprb';EMPSEL=null;render()});await p.click('[data-act=cprbDel]');await espera();t('empresa vinculada não é excluída',await ev(()=>CPR.empresas.length===1)&&/vinculada/.test(await toast()));
 // cópia de segurança
 await ev(()=>{const g=baixar;window.CAPT=null;baixar=async(n,s)=>{window.CAPT=s};VIEW='importar';render()});await p.click('[data-act=backup]');await p.waitForFunction('window.CAPT');const bk=await ev(()=>CAPT);
 t('backup inclui empresas e opção',JSON.parse(bk).cprb.empresas.length===1&&JSON.parse(bk).obras[0].cprb.doc==='R-1');
 await ev(async()=>{CPR.empresas=[];await CPR.grava()});await p.setInputFiles('#fbk',{name:'b.json',mimeType:'application/json',buffer:Buffer.from(bk)});await p.click('[data-act=okRest]');await p.click('[data-act=okRest]');await p.waitForFunction('CPR.empresas.length===1');
 t('restauração recupera os empregados',await ev(()=>CPR.empresas[0].hist['2024-01']===55));
 await p.setViewportSize({width:390,height:800});const w=await ev(()=>[document.documentElement.scrollWidth,innerWidth]);t('sem rolagem lateral no celular',w[0]<=w[1],w);
 const m=await ev(()=>{const r=[];for(const ref of['2024-12-31','2025-06-30','2026-12-28','2027-12-31','2028-02-01']){S.ref=ref;VIEW='regularizacao';render();if(/NaN|undefined|Infinity/.test($('#app').innerText))r.push(ref);VIEW='obra';TAB='regularizacao';render();if(/NaN|undefined|Infinity/.test($('#app').innerText))r.push('o'+ref)}return r});
 t('telas sem valores inválidos',!m.length,m);t('sem erros de página',!erros.length,erros);
 if(process.env.FOTO){await p.setViewportSize({width:1200,height:900});await ev(()=>{S.ref='2026-12-28';VIEW='regularizacao';SERO.sub='cprb';render()});await p.screenshot({path:process.env.FOTO+'1.png',fullPage:true});await ev(()=>{VIEW='obra';TAB='regularizacao';render()});await (await p.$('form[data-form=cprbO]')).evaluateHandle(f=>f.closest('section')).then(h=>h.asElement().screenshot({path:process.env.FOTO+'2.png'}))}
 await b.close();srv.close();console.log(`\n${ok} ok, ${fail} falha(s)`);process.exit(fail?1:0)})().catch(e=>{console.error(e);process.exit(1)});
