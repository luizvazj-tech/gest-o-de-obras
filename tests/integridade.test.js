// Teste da importação da PLS, do Excel dos relatórios, das validações e da restauração de backup, com dados fictícios.
// Uso: node tests/integridade.test.js   (requer o pacote playwright; PLAYWRIGHT=caminho, se não estiver no projeto)
// A biblioteca de planilhas é simulada: o teste cobre o tratamento dos dados, não a leitura do arquivo .xlsx.
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
const http=require('http'),fs=require('fs'),path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'));
let ok=0,fail=0;const t=(n,c,x)=>{c?ok++:fail++;console.log((c?'  ok   ':' FALHA ')+n+(c?'':' → '+JSON.stringify(x)))};
(async()=>{
 const srv=http.createServer((q,r)=>{if(q.url==='/')r.end(html);else{r.statusCode=404;r.end()}});await new Promise(r=>srv.listen(0,r));
 const b=await chromium.launch(),p=await b.newPage(),erros=[];p.on('pageerror',e=>erros.push(e.message));p.setDefaultTimeout(5000);
 await p.route('**/xlsx.full.min.js',r=>r.abort());
 await p.goto(`http://localhost:${srv.address().port}/`,{waitUntil:'domcontentloaded'});await p.waitForFunction('window.PRONTO');
 const ev=(f,a)=>p.evaluate(f,a),espera=(n=150)=>p.waitForTimeout(n),toast=()=>p.innerText('#toast'),app=()=>p.innerText('#app'),clica=async s=>{await p.click(s);await espera()};
 const vai=(v,tab)=>ev(([v,tab])=>{VIEW=v;if(tab)TAB=tab;EDP=null;render();if(location.hash!=='#'+v)history.replaceState(null,'','#'+v)},[v,tab]);
 const arq=(sel,nome,txt)=>p.setInputFiles(sel,{name:nome,mimeType:'application/octet-stream',buffer:Buffer.from(txt)});

 // ---------- importação da PLS
 await ev(()=>{window.XLSX={read:()=>({})};window.parsePLS=()=>structuredClone(window.PLS);
  window.mkPLS=(itens,vt)=>({nome:'Obra A',municipio:'',construtora:'',rt:'',itens,grupos:[{n:1,nome:'G1'},{n:2,nome:'G2'}],custoMensal:{},valorTotal:vt,bdi:20,auditoria:[],aba:'PLS',direto:itens.reduce((s,i)=>s+i.v,0),realizado:0});
  window.PLS=mkPLS([{c:'1.1',d:'Estaca',g:1,v:1000,r:0},{c:'1.10',d:'Bloco',g:1,v:2000,r:0},{c:'2.1.1',d:'Laje',g:2,v:7000,r:0}],12000)});
 await vai('importar');await arq('#fpls','a.xlsx','x');await espera();
 t('obra nova: botão diz o que fará',/Criar nova obra/.test(await p.innerText('[data-act=confirma]')));await clica('[data-act=confirma]');await espera();
 const id=await ev(()=>O().id);t('obra criada',await ev(()=>S.obras.length===1&&O().itens.length===3));
 await ev(async()=>{await saveSub(O(),'semanas','2026-S50',{inicio:'2026-12-07',fim:'2026-12-13',fis:{'1.1':100,'2.1.1':50},consumo:{}});S.ref='2026-12-28';window.PLS=mkPLS([{c:'1.1',d:'Estaca',g:1,v:1500,r:0}],1800)});
 await vai('importar');await arq('#fpls','b.xlsx','x');await espera();t('nome repetido em obra nova é avisado',/Já existe obra com este nome/.test(await app()));await clica('[data-act=cancPLS]');
 await p.selectOption('[name=dest]',id);await arq('#fpls','b.xlsx','x');await espera();
 t('destino escolhido é mantido após ler o arquivo',await p.inputValue('[name=dest]')===id&&/Atualizar Obra A/.test(await p.innerText('[data-act=confirma]')));
 const q=await app();t('comparação mostra retirados, alterados e físico perdido',/2 retirado\(s\) e 1 com custo alterado/.test(q)&&/1 serviço\(s\) com avanço físico medido/.test(q)&&/45,00%/.test(q)&&/100,00%/.test(q),q);
 await clica('[data-act=confirma]');t('primeiro clique não grava',await ev(()=>O().itens.length===3)&&/novamente para confirmar/.test(await toast()));
 await ev(()=>{window._s=Store.set;let n=0;Store.set=function(...a){return ++n===2?Promise.reject(new Error('rede')):window._s.apply(Store,a)}});
 await clica('[data-act=confirma]');await espera();t('falha no meio repõe o orçamento',await ev(async()=>{Store.set=window._s;return O().itens.length===3&&O().valorTotal===12000&&(await Store.get(`obras/${O().id}/dados/itens`)).itens.length===3}),await toast());
 await clica('[data-act=confirma]');await clica('[data-act=confirma]');await espera();t('atualiza sem duplicar a obra',await ev(()=>S.obras.length===1&&O().itens.length===1&&O().valorTotal===1800),await toast());

 // ---------- Excel dos relatórios
 await ev(async()=>{const o=O();o.itens=[{c:'1.1',d:'Estaca',g:1,v:1000,r:0},{c:'1.10',d:'Bloco',g:1,v:2000,r:0},{c:'2.1.1',d:'Laje',g:2,v:7000,r:0},{c:'10.100',d:'Piso',g:2,v:1234567.89,r:0}];o.custoMensal={'2026-11':100,'2026-12':200};await saveItens(o);await saveMeta(o);window.xlsx=(n,s)=>{window.XL=s}});
 await ev(()=>{RT='abc';RO=O().id});await vai('relatorios');await p.click('[data-act=xlsRel]');
 let x=await ev(()=>XL[1][1]);t('códigos preservados como texto',['10.100','2.1.1','1.10','1.1'].every((c,i)=>x[i+2][2]===c),x);t('valores e percentuais continuam numéricos',x[2][4]===1234567.89&&x[2][5].t==='n'&&x[2][0]===1,x[2]);
 await ev(()=>{RT='mensal'});await vai('relatorios');await p.click('[data-act=xlsRel]');x=await ev(()=>XL.map(s=>s[1]).find(r=>/^m[êe]s$/i.test(r[1]?.[0]||'')));t('quadro da curva sai preenchido',!!x&&x.length>2,x);
 t('quadro volta a ficar fechado',await ev(()=>!document.querySelector('#rel details').open));

 // ---------- validações
 const recusa=async(nome,tab,form,campos,re,obter)=>{await vai('obra',tab);const antes=await ev(obter);for(const[k,v]of Object.entries(campos)){const s=`form[data-form=${form}] [name=${k}]`;await ev(s=>document.querySelector(s).tagName,s)==='SELECT'?await p.selectOption(s,v):await p.fill(s,v)}await clica(`form[data-form=${form}] button.btn:not([type=button])`);const m=await toast(),dep=await ev(obter);t(nome,re.test(m)&&JSON.stringify(antes)===JSON.stringify(dep),[m,antes,dep])};
 const meta=()=>[O().retencao,O().financiamento,O().inicio,O().fim,O().vendidas,O().unidades];
 await recusa('retenção negativa','cadastro','cad',{retencao:'-20'},/não pode ser negativo/,meta);
 await recusa('retenção acima de 100%','cadastro','cad',{retencao:'120'},/não podem superar 100/,meta);
 await recusa('texto em campo de valor','cadastro','cad',{financiamento:'abc'},/não é um número válido/,meta);
 await recusa('número em formato ambíguo','cadastro','cad',{financiamento:'1,234.56'},/não é um número válido/,meta);
 await recusa('término anterior ao início','cadastro','cad',{inicio:'2027-05-01',fim:'2026-01-01'},/anterior ao início/,meta);
 await recusa('vendidas acima do total','cadastro','cad',{unidades:'10',vendidas:'11'},/superam o total/,meta);
 const peds=()=>O().pedidos.length;
 await recusa('pedido com quantidade negativa','compras','ped',{desc:'x',qtd:'-5',unit:'100'},/não pode ser negativo/,peds);
 await recusa('pedido com quantidade zero','compras','ped',{desc:'x',qtd:'0',unit:'100'},/maior que zero/,peds);
 await recusa('recebimento anterior ao pedido','compras','ped',{desc:'x',qtd:'1',unit:'100',data:'2026-12-10',status:'Recebido',recebido:'2026-12-01'},/anterior à data do pedido/,peds);
 await recusa('ano absurdo','compras','ped',{desc:'x',qtd:'1',unit:'100',data:'0206-12-10'},/confira o ano/,peds);
 const meds=()=>O().medicoes.length;
 await recusa('atestado acima de 100%','medicao','med',{atestado:'250'},/não pode superar 100/,meds);
 await recusa('liberação negativa','medicao','med',{liberado:'-10'},/não pode ser negativo/,meds);
 await recusa('vencimento anterior à análise','controle','venc',{tipo:'DJU',ultima:'2026-05-01',vence:'2026-01-01'},/anterior à última análise/,()=>O().vencimentos.length);
 await vai('obra','controle');await p.fill('form[data-form=ctr] [name=pnv]','-1,5');await clica('form[data-form=ctr] .btn');t('defasagem negativa continua aceita',await ev(()=>O().pnvDefasagem===-1.5),await toast());
 await vai('obra','cadastro');await p.fill('[name=financiamento]','R$ 1.500.000,50');await p.fill('[name=unidades]','10');await p.fill('[name=vendidas]','4');await clica('form[data-form=cad] .btn');t('cadastro válido é gravado',await ev(()=>O().financiamento===1500000.5&&O().vendidas===4),await toast());

 // ---------- restauração de backup
 await ev(async()=>{const o=O();await saveSub(o,'diario','2026-12-10',{clima:'Bom',atividades:'original',ocorr:''});await Store.set(`obras/${o.id}/fotos/f1`,{data:'2026-12-10',legenda:'a',img:''});await Store.set('sero/s1',{nome:'Sim 1',obraId:o.id});await SERO.carrega();window.baixar=async(n,d)=>{window.BK=d}});
 await vai('importar');await clica('[data-act=backup]');const bk=await ev(()=>BK),base=await ev(()=>JSON.stringify(Store.mem));
 await ev(async()=>{const o=O();await saveSub(o,'diario','2026-12-20',{clima:'Bom',atividades:'posterior',ocorr:''});await saveSub(o,'diario','2026-12-10',{clima:'Bom',atividades:'mudado',ocorr:''});await Store.set(`obras/${o.id}/fotos/f2`,{data:'2026-12-20',legenda:'b',img:''});delete FOTOS[o.id];await Store.set('sero/s2',{nome:'Sim 2',obraId:o.id});await SERO.carrega();o.nome='ALTERADA';await saveMeta(o);const z={...blank(),id:'outra',nome:'Outra obra',itens:[],...vazios()};await saveMeta(z);await saveItens(z);await loadAll()});
 const alterado=await ev(()=>JSON.stringify(Store.mem)),igualA=async r=>await ev(()=>JSON.stringify(Object.entries(Store.mem).sort()))===JSON.stringify(Object.entries(JSON.parse(r)).sort());
 const ruim=async(nome,f)=>{const j=JSON.parse(bk);f(j);await arq('#fbk','r.json',JSON.stringify(j));await espera();t(nome,/Backup recusado/.test(await toast())&&await igualA(alterado)&&!(await p.$('#rest')),await toast())};
 await vai('importar');
 await ruim('segunda obra inválida: nada é gravado',j=>j.obras.push({id:'x y!',nome:'z',itens:[]}));await ruim('orçamento inválido',j=>{j.obras[0].itens[0].v='<img src=x onerror=alert(1)>'});await ruim('registro com identificador repetido',j=>j.obras[0].diario.push(j.obras[0].diario[0]));await ruim('campo de tipo trocado',j=>{j.obras[0].grupos={}});await ruim('arquivo sem obras',j=>{j.obras=[]});
 await arq('#fbk','r.json','{quebrado');await espera();t('arquivo ilegível',/não é um backup válido/.test(await toast()),await toast());
 await arq('#fbk','r.json',bk);await espera(300);const r=await p.innerText('#rest');t('escolher o arquivo não grava',await igualA(alterado));t('quadro mostra o que será apagado e o que fica',/1 dias de diário; 1 fotos/.test(r)&&/1 simulação/.test(r)&&/Não serão alteradas: Outra obra/.test(r),r);
 await clica('[data-act=okRest]');t('exige segundo clique',await igualA(alterado));
 await ev(()=>{let n=0;Store.set=function(...a){return ++n===2?Promise.reject(new Error('rede')):window._s.apply(Store,a)}});await clica('[data-act=okRest]');await espera(400);
 t('interrupção repõe os dados anteriores',/foram repostos/.test(await toast())&&await igualA(alterado),await toast());await ev(()=>{Store.set=window._s});
 await arq('#fbk','r.json',bk);await espera(300);await clica('[data-act=okRest]');await clica('[data-act=okRest]');await espera(500);
 const fim=await ev(()=>Object.fromEntries(Object.entries(Store.mem).filter(([k])=>!k.startsWith('obras/outra'))));const norm=o=>JSON.stringify(Object.entries(o).sort());const canon=v=>Array.isArray(v)?v.map(canon):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canon(v[k])])):v;
 const esp=JSON.parse(base),dif=[...new Set([...Object.keys(esp),...Object.keys(fim)])].filter(k=>JSON.stringify(canon(esp[k]))!==JSON.stringify(canon(fim[k])));
 t('restauração integral: banco igual ao do backup',dif.length===0,dif);t('outra obra intacta',await ev(()=>S.obras.some(o=>o.id==='outra')));t('tela mostra o restaurado',await ev(()=>S.obras.some(o=>o.nome==='Obra A'&&o.diario.length===1&&o.diario[0].atividades==='original')&&SERO.sims.length===1),await toast());
 t('valor em texto não vira marcação na tela',await ev(()=>!money('<b>1</b>').includes('<')&&!qt('<b>').includes('<')&&!pct('<b>').includes('<')));
 t('sem erros de página',erros.length===0,erros);
 console.log(`\n${ok} ok, ${fail} falha(s)`);await b.close();srv.close();process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
