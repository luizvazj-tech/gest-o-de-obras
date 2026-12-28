// Teste de BDI, tributos e retenções, contratos de empreiteiros e confirmação do orçamento, com dados fictícios.
// Uso: node tests/financeiro.test.js   (requer o pacote playwright; PLAYWRIGHT=caminho, se não estiver no projeto)
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
const http=require('http'),fs=require('fs'),path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'));
let ok=0,fail=0;const t=(n,c,x)=>{c?ok++:fail++;console.log((c?'  ok   ':' FALHA ')+n+(c?'':' → '+JSON.stringify(x)))};
const perto=(a,b)=>Math.abs(a-b)<.006;
(async()=>{
 const srv=http.createServer((q,r)=>{if(q.url==='/')r.end(html);else{r.statusCode=404;r.end()}});await new Promise(r=>srv.listen(0,r));
 const b=await chromium.launch(),p=await b.newPage(),erros=[];p.on('pageerror',e=>erros.push(e.message));p.setDefaultTimeout(5000);
 const url=`http://localhost:${srv.address().port}/`,abre=async()=>{await p.goto(url,{waitUntil:'domcontentloaded'});await p.waitForFunction('window.PRONTO')};await abre();
 const ev=(f,a)=>p.evaluate(f,a),toast=()=>p.innerText('#toast'),espera=()=>p.waitForTimeout(150);
 const envia=async f=>{await p.click(`form[data-form=${f}] button.btn:not([type=button])`);await espera()};
 const enche=async(f,o)=>{for(const[k,v]of Object.entries(o)){const s=`form[data-form=${f}] [name=${k}]`;const tag=await p.$eval(s,e=>e.tagName+e.type);if(tag==='INPUTcheckbox')await p.setChecked(s,v);else if(tag.startsWith('SELECT'))await p.selectOption(s,v);else await p.fill(s,v)}};
 const tela=(v,a)=>ev(([v,a])=>{VIEW=v;if(a)TAB=a;EDP=null;render()},[v,a]);
 await ev(async()=>{const o={...blank(),id:'t1',nome:'Obra teste',valorTotal:240000,grupos:[{n:1,nome:'G1'}],...vazios(),itens:[{c:'1.1',d:'S1',g:1,v:200000,r:0}]};await saveMeta(o);await saveItens(o);S.obras=[o];S.sel='t1';S.ref='2026-12-28'});

 // números
 t('num: ponto de milhar sem vírgula',await ev(()=>num('150.000')===150000&&num('1.234.567')===1234567&&num('12.5')===12.5&&num('1.234,56')===1234.56));

 // orçamento
 await tela('obra','servicos');await p.fill('form[data-form=orc] textarea','9;x;1;G;100');await envia('orc');
 t('substituir orçamento pede confirmação',await ev(()=>S.obras[0].itens[0].c==='1.1')&&/Substituir os 1 serviços/.test(await toast()));
 await p.fill('form[data-form=orc] textarea','9;x;1;G;150.000');await envia('orc');
 t('texto alterado pede nova confirmação',await ev(()=>S.obras[0].itens[0].c==='1.1'));
 await envia('orc');t('segunda confirmação substitui',await ev(()=>S.obras[0].itens[0].c==='9'&&S.obras[0].itens[0].v===150000));

 // BDI
 const f=(1+.04+.008+.0127)*1.0123*1.074;
 t('BDI até 28/02/2027 com PIS e Cofins',await ev(()=>{S.ref='2027-02-28';return[regBDI(),calcBDI(BV)]}).then(([r,x])=>r==='pis'&&perto(x,(f/(1-.0665)-1)*100)));
 const c=await ev(()=>{S.ref='2027-03-01';return[regBDI(),calcBDI(BV),ibsCbs(BV)]});
 t('BDI desde 01/03/2027 com IBS e CBS por fora',c[0]==='cbs'&&perto(c[1],(f/.97-1)*100)&&perto(c[2],f/.97*.97*.0525*100),c);
 t('créditos reduzem o custo',perto(await ev(()=>calcBDI({...BV,cred:4})),(f*.96/.97-1)*100));
 await tela('bdi');t('tela do BDI de 2027',/5,25%/.test(await p.innerText('#bdiRes'))&&!(await p.innerText('#app')).includes('undefined'));
 await p.selectOption('[name=breg]','pis');t('regime pode ser escolhido',/posterior ao início da CBS/.test(await p.innerText('#bdiRes')));
 await ev(()=>{BREG='auto';S.ref='2026-12-28'});

 // financeiro
 await tela('obra','financeiro');await enche('lan',{nat:'Tributo próprio',desc:'RET outubro',valor:'1.000',venc:'2026-11-20'});await envia('lan');
 t('tributo exige espécie e competência',await ev(()=>S.obras[0].lanc.length===0));
 await enche('lan',{trib:'RET (Lei 10.931/2004)',comp:'2026-10'});await envia('lan');
 await enche('lan',{desc:'Energia',valor:'300',venc:'2026-11-20'});await envia('lan');
 let x=await ev(()=>fluxo(S.obras[0]).find(m=>m.m==='2026-11'));t('fluxo separa tributos',x.dp===1300&&x.tp===1000,x);
 t('alertas separam tributo vencido',await ev(()=>alertas(S.obras[0],S.ref).filter(a=>/vencid/.test(a.t)).length===2));

 // empreiteiros
 await tela('obra','empreiteiros');await p.click('[data-act=empNovo]');
 await p.selectOption('form[data-form=empC] [name=regime]','Optante da CPRB');t('CPRB sugere 3,5%',await p.inputValue('form[data-form=empC] [name=pInss]')==='3,5');
 await enche('empC',{num:'01/2026',forn:'Empreiteira <b>X</b>',objeto:'Alvenaria',grupo:'1',valor:'100.000',fim:'2027-06-30',regime:'Regime geral',baseInss:'prev',pIss:'3',issDia:'10',pGar:'5'});await envia('empC');
 t('contrato gravado',await ev(()=>S.obras[0].empreitas[0]?.valor===100000&&S.obras[0].empreitas[0].pInss===11),await toast());
 t('nome do contratado é escapado',await ev(()=>!document.querySelector('#app td b'))&&(await p.innerText('#app')).includes('<b>X</b>'));
 await enche('empM',{nf:'123',data:'2026-10-15',vencPag:'2026-10-30',bruto:'40.000',ded:'25.000'});
 t('cálculo aparece ao digitar',(await p.innerText('#calcMed')).includes('34.600,00'),await p.innerText('#calcMed'));
 await envia('empM');const k=await ev(()=>calcMed(S.obras[0].medemp[0].par,S.obras[0].medemp[0]));
 t('retenções: piso de 50% na base do INSS',k.baseInss===20000&&k.inss===2200&&k.iss===1200&&k.gar===2000&&k.liq===34600,k);
 await p.click('[data-act=empAprova]');await espera();t('aprovação exige documentos ou justificativa',await ev(()=>S.obras[0].medemp[0].status==='Em elaboração')&&/Faltam documentos/.test(await toast()));
 await p.click('[data-act=empEdM]');await enche('empM',{d_nf:true,d_folha:true,d_fgts:true,d_dctf:true});await envia('empM');await p.click('[data-act=empAprova]');await espera();
 const L=await ev(()=>S.obras[0].lanc.filter(l=>l.medId).map(l=>[l.nat,l.valor,l.venc,l.comp||'']));
 t('contas geradas somam o bruto',L.reduce((s,l)=>s+l[1],0)===40000&&L.length===4,L);
 t('INSS vence no dia 20, antecipado no feriado',L.some(l=>l[1]===2200&&l[2]==='2026-11-19'&&l[3]==='2026-10'),L);
 t('ISS no dia do contrato e garantia no término',L.some(l=>l[1]===1200&&l[2]==='2026-11-10')&&L.some(l=>l[1]===2000&&l[2]==='2027-06-30'),L);
 t('custo realizado e comprometido',await ev(()=>custoReal(S.obras[0],'2026-12-28')===40000&&comprometido(S.obras[0],'2026-12-28')===60000&&custoReal(S.obras[0],'2026-10-01')===0));
 await enche('empM',{nf:'124',data:'2026-11-15',vencPag:'2026-11-30',bruto:'60.000,01'});await envia('empM');t('medição acima do contrato é recusada',await ev(()=>S.obras[0].medemp.length===1));
 await enche('empA',{data:'2026-11-01',desc:'Acréscimo',valor:'10.000',fim:'2027-08-31'});await envia('empA');t('aditivo altera valor e prazo',await ev(()=>valAtual(S.obras[0].empreitas[0])===110000&&fimAtual(S.obras[0].empreitas[0])==='2027-08-31'));
 await enche('empD',{tipo:'CNDT (Justiça do Trabalho)',vence:'2026-12-01'});await envia('empD');t('documento vencido gera alerta',await ev(()=>alertas(S.obras[0],S.ref).some(a=>/CNDT.*vencido/.test(a.t))));
 await ev(async()=>{const o=S.obras[0],l=o.lanc.find(l=>l.valor===2200);const{id,...d}=l;await saveSub(o,'lanc',id,{...d,pago:'2026-11-19'});render()});
 await p.click('[data-act=empEstorna]');await espera();t('estorno bloqueado com retenção recolhida',await ev(()=>S.obras[0].medemp[0].status==='Aprovada')&&/já paga/.test(await toast()));

 // relatórios e regravação
 const rel=async r=>{await ev(r=>{VIEW='relatorios';RT=r;RM='2026-10';RO='*';render()},r);return p.innerText('#rel')};
 const a=await rel('trib');t('relatório de tributos e retenções',a.includes('INSS retido')&&a.includes('RET (Lei')&&a.includes('2.200,00')&&!/NaN|undefined/.test(a));
 const e=await rel('emp');t('relatório de empreiteiros',e.includes('34.600,00')&&!/NaN|undefined/.test(e),e);
 await abre();t('dados persistem ao reabrir',await ev(()=>S.obras[0].empreitas.length===1&&S.obras[0].medemp.length===1&&S.obras[0].lanc.length===6));
 // obras de exemplo e obra sem as coleções novas
 const m=await ev(async()=>{await carregaExemplos();const r=[];for(const o of S.obras){S.sel=o.id;CTR=null;VIEW='obra';for(const[k]of TABS){TAB=k;render();if(/NaN|undefined|Infinity/.test($('#app').innerText))r.push(o.id+k)}VIEW='relatorios';RO=o.id;for(const[k]of RELS){RT=k;render();if(/NaN|undefined|Infinity/.test($('#rel').innerText))r.push(o.id+k)}}return r});
 t('todas as telas e relatórios abrem',!m.length,m);t('sem erros de página',!erros.length,erros);
 await b.close();srv.close();console.log(`\n${ok} ok, ${fail} falha(s)`);process.exit(fail?1:0)})().catch(e=>{console.error(e);process.exit(1)});
