// Teste da semana que cruza o mês, do conflito entre semanas, da conta vinculada ao pedido, da operação desfeita em falha
// de gravação, das dispensas de retenção, dos avisos de CND e CBS e da biblioteca de planilhas, com dados fictícios.
// Uso: node tests/vinculos.test.js   (requer o pacote playwright; PLAYWRIGHT=caminho, se não estiver no projeto)
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
const http=require('http'),fs=require('fs'),path=require('path'),raiz=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(raiz,'index.html')),lib=fs.readFileSync(path.join(raiz,'vendor','xlsx.full.min.js'));
let ok=0,fail=0;const t=(n,c,x)=>{c?ok++:fail++;console.log((c?'  ok   ':' FALHA ')+n+(c?'':' → '+JSON.stringify(x)))};
const perto=(a,b)=>Math.abs(a-b)<.006;
(async()=>{
 const srv=http.createServer((q,r)=>{if(q.url==='/')r.end(html);else if(q.url==='/vendor/xlsx.full.min.js')r.end(lib);else{r.statusCode=404;r.end()}});await new Promise(r=>srv.listen(0,r));
 const b=await chromium.launch(),p=await b.newPage(),erros=[];p.on('pageerror',e=>erros.push(e.message));p.setDefaultTimeout(5000);
 const url=`http://localhost:${srv.address().port}/`,abre=async()=>{await p.goto(url);await p.waitForFunction('window.PRONTO')};await abre();
 const ev=(f,a)=>p.evaluate(f,a),toast=()=>p.innerText('#toast'),app=()=>p.innerText('#app'),espera=()=>p.waitForTimeout(150),clica=async s=>{await p.click(s);await espera()};
 const envia=f=>clica(`form[data-form=${f}] button.btn:not([type=button])`);
 const enche=async(f,o)=>{for(const[k,v]of Object.entries(o)){const s=`form[data-form=${f}] [name=${k}]`;(await p.$eval(s,e=>e.tagName))==='SELECT'?await p.selectOption(s,v):await p.fill(s,v)}};
 const tela=(v,a)=>ev(([v,a])=>{VIEW=v;if(a)TAB=a;EDP=null;render()},[v,a]);
 await ev(async()=>{const o={...blank(),id:'t1',nome:'Obra teste',municipio:'Curitiba/PR',financiamento:100000,grupos:[{n:1,nome:'G1'}],...vazios(),itens:[{c:'1.1',d:'S1',g:1,v:1000,r:0},{c:'1.2',d:'S2',g:1,v:1000,r:0}]};await saveMeta(o);await saveItens(o);S.obras=[o];S.sel='t1';S.ref='2026-12-28'});
 const semana=async(dia,v,extra={})=>{await ev(d=>{WK=weekOf(d);VIEW='obra';TAB='semana';render()},dia);for(const[c,x]of Object.entries(v))await p.fill(`input.p[data-c="${c}"]`,x);if(Object.keys(extra).length)await enche('sem',extra);await envia('sem')};

 // ---------- semana que cruza o mês
 await semana('2026-11-24',{'1.1':'20'});t('semana que não cruza o mês não pede a parcela',!await p.$('[name=corte]'));
 await semana('2026-12-01',{'1.1':'70'});
 t('tela avisa a semana que cruza o mês',/Esta semana cruza o mês/.test(await app()));
 let m=await ev(()=>[medicao(O(),'2026-11').acum,medicao(O(),'2026-12').ant,medicao(O(),'2026-12').delta,fisItens(O(),'2026-11-30').m['1.1']]);
 t('avanço dividido pelos dias de segunda a sexta',m[3]===30&&perto(m[0],15)&&perto(m[1],15)&&perto(m[2],20),m);
 t('soma dos meses é o avanço total',perto(m[0]+m[2],35),m);
 t('fora do fechamento do mês vale a semana inteira',await ev(()=>fisItens(O(),'2026-12-01').m['1.1']===70&&fisItens(O(),'2026-12-31').m['1.1']===70));
 await semana('2026-12-01',{},{corte:'50'});t('parcela informada prevalece',await ev(()=>fisItens(O(),'2026-11-30').m['1.1']===45));
 await semana('2026-12-01',{},{corte:'0'});t('parcela zero é respeitada',await ev(()=>fisItens(O(),'2026-11-30').m['1.1']===20));
 await semana('2026-12-01',{},{corte:'120'});t('parcela acima de 100% é recusada',await ev(()=>O().semanas.at(-1).corte===0)&&/entre 0 e 100/.test(await toast()));
 await semana('2026-12-01',{},{corte:''});t('parcela apagada volta à regra dos dias',await ev(()=>!('corte'in O().semanas.at(-1))&&fisItens(O(),'2026-11-30').m['1.1']===30));
 await ev(()=>{MES='2026-12';TAB='medicao';render()});t('medição mostra a divisão da semana',/20% do avanço em 11\/2026 e 80% em 12\/2026/.test(await app()),await app());
 t('mês que termina no fim de semana fica com a semana inteira',await ev(()=>corteAuto({inicio:'2026-10-26'})===100&&corteAuto({inicio:'2027-01-25'})===100&&corteAuto({inicio:'2026-12-28'})===80));

 // ---------- conflito com semana posterior
 await semana('2026-11-24',{'1.1':'90'});t('percentual acima da semana posterior pede confirmação',await ev(()=>O().semanas[0].fis['1.1']===20)&&/2026-S49/.test(await p.innerText('#conflito')));
 await p.fill('input.p[data-c="1.1"]','95');await envia('sem');t('valor alterado pede nova confirmação',await ev(()=>O().semanas[0].fis['1.1']===20)&&/95,00%/.test(await p.innerText('#conflito')));
 await envia('sem');t('confirmado, é gravado',await ev(()=>O().semanas[0].fis['1.1']===95));
 await ev(async()=>{const s=O().semanas[0];await saveSub(O(),'semanas',s.id,{...semId(s),fis:{'1.1':20}});for(const k in RASC)delete RASC[k]});
 await semana('2026-11-24',{'1.1':'40'});t('percentual inferior ao da semana posterior não gera aviso',await ev(()=>O().semanas[0].fis['1.1']===40));

 // ---------- conta vinculada ao pedido
 const pedido=async(id,d)=>{await ev(id=>{VIEW='obra';TAB='compras';EDP=id;render()},id);await enche('ped',d);await envia('ped')},lanc=()=>ev(()=>O().lanc.map(l=>({...l})));
 await pedido(null,{data:'2026-12-01',desc:'Cimento',forn:'Forn',qtd:'10',unit:'50',status:'Recebido',recebido:'2026-12-05',nf:'1'});const pid=await ev(()=>O().pedidos[0].id);
 await tela('obra','financeiro');await clica('[data-act=pedLanc]');t('conta gerada do pedido',(await lanc())[0].valor===500);
 await pedido(pid,{unit:'80',nf:'2',recebido:'2026-12-06'});let l=(await lanc())[0];t('conta acompanha valor, nota e data',l.valor===800&&l.doc==='2'&&l.venc==='2026-12-06',l);
 await ev(async()=>{const l=O().lanc[0];await saveSub(O(),'lanc',l.id,{...semId(l),venc:'2027-01-10'})});await pedido(pid,{recebido:'2026-12-07'});t('vencimento ajustado à mão é mantido',(await lanc())[0].venc==='2027-01-10');
 await ev(()=>{TAB='financeiro';EDP=O().lanc[0].id;render()});await enche('lan',{valor:'300'});await envia('lan');
 t('valor ajustado aponta divergência',/contas de R\$\s300,00, pedido de R\$\s800,00/.test(await app())&&await ev(()=>alertas(O(),S.ref).some(a=>/diverge do pedido/.test(a.t))));
 await enche('lan',{desc:'Cimento, 2ª parcela',valor:'500',venc:'2027-02-10',pedidoId:pid});await envia('lan');t('parcela vinculada fecha a diferença',await ev(id=>divPed(O(),id)===null&&contasPed(O(),id).length===2,pid));
 await enche('lan',{nat:'Tributo próprio',trib:'FGTS',comp:'2026-12',desc:'x',valor:'1',pedidoId:pid});await envia('lan');t('tributo não se vincula a pedido',(await lanc()).length===2);
 await ev(async()=>{await delSub(O(),'lanc',O().lanc.find(l=>/parcela/.test(l.desc)).id);render()});await clica('[data-act=ajustaPed]');t('ajuste ao pedido em um clique',(await lanc())[0].valor===800);
 await clica('[data-act=baixaLanc]');await pedido(pid,{unit:'90'});l=(await lanc())[0];t('conta paga não muda e a divergência é avisada',l.valor===800&&/divergente/.test(await toast()),await toast());
 await ev(id=>{EDP=null;TAB='compras';render()});await clica('[data-delp]');t('pedido com conta paga não é excluído',await ev(()=>O().pedidos.length===1)&&/já paga/.test(await toast()));
 await pedido(pid,{status:'Cancelado'});t('nem muda de situação',await ev(()=>O().pedidos[0].status==='Recebido'));
 await ev(async()=>{const l=O().lanc[0];await saveSub(O(),'lanc',l.id,{...semId(l),pago:''})});
 await pedido(pid,{status:'Pedido emitido'});t('mudança de situação pede confirmação',(await lanc()).length===1&&await ev(()=>O().pedidos[0].status==='Recebido'));
 await envia('ped');t('confirmada, a conta em aberto é excluída',(await lanc()).length===0&&await ev(()=>O().pedidos[0].status==='Pedido emitido'));
 await pedido(pid,{status:'Recebido'});await tela('obra','financeiro');await clica('[data-act=pedLanc]');await tela('obra','compras');await clica('[data-delp]');t('exclusão informa as contas',/1 conta\(s\)/.test(await toast())&&(await lanc()).length===1);
 await clica('[data-delp]');t('pedido e conta excluídos juntos',await ev(()=>!O().lanc.length&&!O().pedidos.length));
 await ev(()=>saveSub(O(),'lanc','orf',{tipo:'Despesa',desc:'Antiga',cat:'',valor:10,venc:'2027-01-01',pago:'',doc:'',pedidoId:'nao-existe'}));t('conta órfã é apontada',await ev(()=>alertas(O(),S.ref).some(a=>/pedido excluído/.test(a.t))));

 // ---------- falha de gravação
 await ev(()=>{window.cai=n=>{const g=Store.grava;let k=0;Store.grava=async function(...a){if(++k>=n&&(!window.so||k===n)){this.falhou=true;throw new Error('sem conexão')}return g.apply(this,a)};window.volta=()=>{Store.grava=g}}});
 await ev(()=>{window.ord=v=>Array.isArray(v)?v.map(ord):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,ord(v[k])])):v});
 const banco=()=>ev(async()=>{const o=await loadObra('t1',await Store.get('obras/t1'));return JSON.stringify(window.ord([o.pendencias,o.lanc,o.pedidos]))}),mem=()=>ev(()=>JSON.stringify(window.ord([O().pendencias,O().lanc,O().pedidos])));
 await tela('obra','controle');await ev(()=>cai(1));await enche('pend',{desc:'Fantasma'});await envia('pend');
 t('registro não gravado não fica na memória',await ev(()=>!O().pendencias.length)&&/Nada foi salvo/.test(await toast()),await toast());
 t('o que foi digitado permanece',await p.inputValue('form[data-form=pend] [name=desc]')==='Fantasma');
 await ev(()=>volta());await envia('pend');t('repetida, a operação grava uma vez',await ev(()=>O().pendencias.length===1));
 const id=await ev(()=>O().pendencias[0].id);await ev(id=>{EDP=id;render();cai(1)},id);await enche('pend',{desc:'Editada'});await envia('pend');await ev(()=>volta());await envia('pend');
 t('edição que falhou não vira registro novo',await ev(()=>O().pendencias.length===1&&O().pendencias[0].desc==='Editada'));
 await ev(async()=>{for(const i of[1,2,3])await saveSub(O(),'pedidos','p'+i,{data:'2026-12-01',tipo:'Material',desc:'P'+i,forn:'',grupo:0,insumo:'',qtd:1,unit:10,status:'Recebido',recebido:'2026-12-02',nf:''});TAB='financeiro';EDP=null;render();window.so=true;cai(3)});
 const a0=await mem();await clica('[data-act=pedLanc]');await espera();t('falha no meio desfaz o que já fora gravado',await mem()===a0&&await banco()===a0&&/Nada foi salvo/.test(await toast()),await toast());
 t('botão volta a funcionar',await ev(()=>!$('[data-act=pedLanc]').disabled));
 await ev(()=>{volta();window.so=false;cai(3)});await clica('[data-act=pedLanc]');await espera();t('sem conexão para desfazer, o aviso é outro',/Parte da operação/.test(await toast()),await toast());
 await ev(()=>volta());await abre();await ev(()=>{S.ref='2026-12-28'});
 await ev(async()=>{const m=Store.persist;Store.persist=()=>Promise.reject(new Error('espaço'));try{await Store.set('obras/t1/diario/2026-12-01',{clima:'Bom'})}catch(e){}Store.persist=m});t('recusa do navegador não deixa registro na leitura',await ev(async()=>await Store.get('obras/t1/diario/2026-12-01')===null));

 // ---------- dispensa de retenção
 const x=await ev(()=>{const c={forn:'E',pInss:11,baseInss:'bruto',pIrrf:1,pCsll:4.65},k=(b,c2=c,m={})=>calcMed(c2,{bruto:b,data:'2026-12-01',...m});return{a:k(200),b:k(215.05),c:k(215.06),d:k(1000),e:k(1000.5),f:k(200,c,{status:'Aprovada'}),g:k(200,{...c,disp10:true},{status:'Aprovada'})}});
 t('CSLL, PIS e Cofins de até R$ 10,00 dispensados',x.a.csll===0&&x.a.csllDisp&&x.b.csll===0,x);
 t('acima de R$ 10,00 há retenção',perto(x.c.csll,10)||x.c.csll>10||x.c.csllDisp,x.c);t('IRRF de exatos R$ 10,00 dispensado',x.d.irrf===0&&x.d.irrfDisp&&x.e.irrf===10.01,x);
 t('líquido inclui o valor dispensado',perto(x.a.liq,200-22),x.a);t('medição aprovada antes da regra é preservada',x.f.csll===9.3&&x.f.irrf===2&&x.g.csll===0,x);

 // ---------- CND no Paraná e CBS de 2028
 const cnd=uf=>ev(uf=>{const o={...O(),reg:{uf}};return etapas(o,S.ref).filter(e=>/CND|Averbação/.test(e.nome)).map(e=>e.txt+e.base).join()},uf);
 t('CND no Paraná remete ao art. 652',/652/.test(await cnd('PR'))&&!/652/.test(await cnd('SC')));await tela('obra','regularizacao');t('aviso da regularização',/Provimento nº 361\/2026/.test(await app()));
 const est=(i,f)=>ev(([i,f])=>transicao(BV,BE,{...BC,ini:i,fim:f},O(),1000).est,[i,f]);t('CBS de 2028 é estimativa e a de 2027 não',await est('2027-01-01','2028-06-30')&&!await est('2026-06-01','2027-12-31'));
 await ev(()=>{S.ref='2028-02-01'});await tela('bdi');t('tela do BDI avisa em 2028',/CBS de 2028 é estimativa/.test(await p.innerText('#bdiRes')));

 // ---------- biblioteca de planilhas
 t('SheetJS 0.20.3 servido com a página',await ev(()=>XLSX.version==='0.20.3'));
 t('planilha gravada é lida sem alterar códigos',await ev(()=>{const w=XLSX.utils.book_new();XLSX.utils.book_append_sheet(w,XLSX.utils.aoa_to_sheet([['1.10',2.5]]),'A');const r=XLSX.read(XLSX.write(w,{type:'array',bookType:'xlsx'}));return r.Sheets.A.A1.v==='1.10'&&r.Sheets.A.B1.v===2.5}));
 const T2=await ev(async()=>{await carregaExemplos();const r=[];for(const o of S.obras){S.sel=o.id;CTR=null;VIEW='obra';for(const[k]of TABS){TAB=k;render();if(/NaN|undefined|Infinity/.test($('#app').innerText))r.push(o.id+k)}VIEW='relatorios';RO=o.id;for(const[k]of RELS){RT=k;render();if(/NaN|undefined|Infinity/.test($('#rel').innerText))r.push(o.id+k)}}return r});
 t('todas as telas e relatórios abrem',!T2.length,T2);t('sem erros de página',!erros.length,erros);
 await b.close();srv.close();console.log(`\n${ok} ok, ${fail} falha(s)`);process.exit(fail?1:0)})().catch(e=>{console.error(e);process.exit(1)});
