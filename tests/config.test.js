// Teste da aba Configurações: grupos e vínculos, listas, parâmetros, versões e backup, com dados fictícios.
// Uso: node tests/config.test.js   (requer o pacote playwright; PLAYWRIGHT=caminho, se não estiver no projeto)
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
const http=require('http'),fs=require('fs'),path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'));
let ok=0,fail=0;const t=(n,c,x)=>{c?ok++:fail++;console.log((c?'  ok   ':' FALHA ')+n+(c?'':' → '+JSON.stringify(x)))};
(async()=>{
 const srv=http.createServer((q,r)=>{if(q.url==='/')r.end(html);else{r.statusCode=404;r.end()}});await new Promise(r=>srv.listen(0,r));
 const b=await chromium.launch(),p=await b.newPage(),erros=[];p.on('pageerror',e=>erros.push(e.message));p.setDefaultTimeout(5000);
 await p.route('**/xlsx.full.min.js',r=>r.abort());const url=`http://localhost:${srv.address().port}/`;
 const abre=async()=>{await p.goto(url,{waitUntil:'domcontentloaded'});await p.waitForFunction('window.PRONTO')};await abre();
 const ev=(f,a)=>p.evaluate(f,a),espera=(n=150)=>p.waitForTimeout(n),toast=()=>p.innerText('#toast'),app=()=>p.innerText('#app'),clica=async s=>{await p.click(s);await espera()};
 const cfg=async s=>{await ev(s=>{VIEW='configuracoes';CTAB=s;EDP=null;render()},s)},salva=f=>clica(`form[data-form=${f}] button.btn:not([type=button])`);

 // ---------- grupos e vínculos
 await ev(async()=>{const o={...blank(),id:'a',nome:'Obra A',grupos:[{n:1,nome:'Fundações'},{n:2,nome:'Estrutura'}],itens:[{c:'1.1',d:'Estaca',g:1,v:1000,r:0},{c:'2.1',d:'Laje',g:2,v:3000,r:0}],...vazios()};await saveMeta(o);await saveItens(o);S.obras=[o];S.sel='a';
  await saveSub(o,'empreitas','c1',{num:'01',forn:'Alfa',cnpj:'',objeto:'Estacas',grupo:0,valor:500,inicio:'',fim:'2027-01-01',sit:'Ativo',regime:REGP[0][0],pInss:11,baseInss:'bruto',docs:[{id:'d1',tipo:'Seguro',vence:''}],aditivos:[]});
  await saveSub(o,'medemp','m1',{contrato:'c1',num:1,nf:'1',data:'2026-12-01',vencPag:'2026-12-10',bruto:200,status:'Aprovada',par:{}});
  await saveSub(o,'pedidos','p1',{data:'2026-12-01',tipo:'Material',desc:'Aço',forn:'F',grupo:2,insumo:'',qtd:1,unit:100,status:'Recebido',recebido:'2026-12-02',nf:''});
  await saveSub(o,'lanc','l1',{tipo:'Despesa',...contaDoPed(o.pedidos[0]),pago:'',pedidoId:'p1'})});
 await clica('header nav a[href="#configuracoes"]');t('aba aberta pelo menu',/Vínculo dos contratos/.test(await app()));t('contrato sem grupo é avisado',/1 contrato\(s\) sem grupo/.test(await app()));
 await p.selectOption('[name="empreitas:c1"]','1');await salva('cfgVinc');
 t('vínculo do contrato gravado',await ev(async()=>(await Store.get('obras/a/empreitas/c1')).grupo===1),await toast());t('custo passa ao grupo',await ev(()=>desempenho(O(),'2026-12-29')[0].ac===200));t('demais registros intactos',await ev(()=>O().pedidos[0].grupo===2&&O().empreitas[0].docs.length===1));
 await p.fill('[name="g:1"]','Infraestrutura');await salva('cfgGrupos');t('grupo renomeado, com o nome original',await ev(async()=>{const g=(await Store.get('obras/a')).grupos[0];return g.nome==='Infraestrutura'&&g.pls==='Fundações'}),await toast());
 await p.fill('[name="g:1"]',' ');await salva('cfgGrupos');t('nome vazio é recusado',/Informe o nome/.test(await toast())&&await ev(()=>O().grupos[0].nome==='Infraestrutura'));
 await cfg('grupos');t('número sugerido é 101',await p.inputValue('[name=n]')==='101');await p.fill('[name=nome]','Mobilização');await salva('cfgGrupo');t('grupo incluído',await ev(()=>O().grupos.length===3&&O().grupos[2].man),await toast());
 await p.fill('[name=nome]','mobilizacao');await salva('cfgGrupo');t('nome repetido é recusado',/Já existe grupo/.test(await toast())&&await ev(()=>O().grupos.length===3));
 await cfg('grupos');t('grupo em uso não oferece exclusão',await p.$$eval('[data-act=cfgDelG]',l=>l.map(x=>x.dataset.id).join())==='101');
 const pls=g=>ev(async g=>{try{await aplicaPLS({itens:[{c:'1.1',d:'Estaca',g:1,v:1100,r:0}],grupos:g,custoMensal:{},valorTotal:0,bdi:0,auditoria:[]},'a');return O().grupos.map(x=>x.n+x.nome).join('|')}catch(e){return'ERRO '+e.message}},g);
 let r=await pls([{n:1,nome:'Fundações'}]);t('reimportação conserva nome, grupo incluído e grupo com vínculo',r==='1Infraestrutura|2Estrutura|101Mobilização',r);
 r=await pls([{n:1,nome:'Fundações'},{n:101,nome:'Outra coisa'}]);t('coincidência de número é recusada',/^ERRO O grupo 101/.test(r)&&await ev(()=>O().grupos.length===3),r);
 r=await pls([{n:1,nome:'Serviços iniciais'}]);t('nome novo na planilha prevalece',/^1Serviços iniciais/.test(r),r);
 await cfg('grupos');await clica('[data-act=cfgDelG]');t('exclusão exige confirmação',await ev(()=>O().grupos.length===3));await clica('[data-act=cfgDelG]');t('grupo sem uso excluído',await ev(()=>O().grupos.length===2));
 await clica('[data-act=cfgPadG]');await clica('[data-act=cfgPadG]');t('grupos padrão incluídos sem repetir número',await ev(()=>{const g=O().grupos;return g.length===10&&new Set(g.map(x=>x.n)).size===10}),await ev(()=>O().grupos));

 // ---------- listas
 await cfg('listas');await p.selectOption('#selLista','tipoPed');await p.fill('[name=i0]','Materiais');await p.fill('[name=novo]','Locação');await salva('cfgLista');
 t('opção renomeada chega ao pedido e à conta',await ev(async()=>(await Store.get('obras/a/pedidos/p1')).tipo==='Materiais'&&(await Store.get('obras/a/lanc/l1')).cat==='Materiais'&&opcoes('tipoPed').at(-1)==='Locação'),await toast());
 await p.fill('[name=i0]','Locação');await salva('cfgLista');t('troca de nome entre opções é recusada',/repetida|já pertence/.test(await toast())&&await ev(()=>O().pedidos[0].tipo==='Materiais'),await toast());
 await cfg('listas');await clica('[data-act=cfgDelO][data-id="0"]');await clica('[data-act=cfgDelO][data-id="0"]');t('excluir não altera o registro',await ev(()=>!opcoes('tipoPed').includes('Materiais')&&O().pedidos[0].tipo==='Materiais'));
 await ev(()=>{VIEW='obra';TAB='compras';EDP='p1';render()});t('valor fora da lista continua no formulário',await p.inputValue('form[data-form=ped] [name=tipo]')==='Materiais');
 await cfg('listas');await p.selectOption('#selLista','docEmp');await p.fill('[name=i7]','Apólice');await salva('cfgLista');t('documento do empreiteiro renomeado',await ev(async()=>(await Store.get('obras/a/empreitas/c1')).docs[0].tipo==='Apólice'),await toast());
 await p.selectOption('#selLista','tributos');await p.fill('[name=novo]','Taxa municipal');await salva('cfgLista');t('tributos fixos preservados',await ev(()=>opcoes('tributos').length===TRIBS.length+1&&opcoes('tributos')[0]===TRIBS[0]));
 await p.fill('[name=novo]','irrf');await salva('cfgLista');t('repetição de opção fixa é recusada',/repetida/.test(await toast()),await toast());
 await p.selectOption('#selLista','insumos');await p.fill('[name=novo]','Gesso');await salva('cfgLista');t('insumo sem unidade é recusado',/ponto e vírgula/.test(await toast()));
 await cfg('listas');await p.selectOption('#selLista','produtos');await ev(()=>{window._s=Store.set;Store.set=function(q,...a){return q==='config/sistema'?(Store.falhou=true,Promise.reject(new Error('rede'))):window._s.call(Store,q,...a)}});await p.fill('[name=i0]','Apoio X');await salva('cfgLista');await espera();
 t('falha desfaz a renomeação nas obras',await ev(async()=>{Store.set=window._s;return O().produto==='Apoio à Produção'&&(await Store.get('obras/a')).produto==='Apoio à Produção'&&opcoes('produtos')[0]==='Apoio à Produção'}),await toast());
 for(const k of await ev(()=>Object.keys(LISTAS)))await ev(k=>{VIEW='configuracoes';CTAB='listas';CLISTA=k;render()},k);
 for(const k of await ev(()=>TABS.map(x=>x[0])))await ev(k=>{VIEW='obra';TAB=k;EDP=null;render()},k);

 // ---------- parâmetros
 const venc=()=>ev(()=>{const o=O();o.vencimentos=[{id:'v',tipo:'X',vence:addDays(S.ref,80)}];return alertas(o,S.ref).some(a=>a.t.startsWith('X: vence'))});
 t('80 dias fora do prazo padrão',!await venc());await cfg('par');await p.fill('[name=vencDias]','90');await p.fill('[name=retencao]','7,5');await p.fill('[name=emissor]','Fulano <b>');await salva('cfgPar');t('prazo do alerta alterado',await venc(),await toast());
 t('só grava o que difere do padrão',await ev(async()=>Object.keys((await Store.get('config/sistema')).par).sort().join()==='emissor,retencao,vencDias'));
 await ev(()=>{VIEW='relatorios';RT='carteira';render()});t('assinatura no relatório, sem marcação',/Fulano <b>/.test(await app()));
 await cfg('par');await p.fill('[name=abcA]','97');await salva('cfgPar');t('faixas incoerentes são recusadas',/curva ABC/.test(await toast())&&await ev(()=>prm('abcA')===80),await toast());
 t('obra existente não muda; a nova usa o padrão editado',await ev(()=>O().retencao===5&&padraoObra().retencao===7.5));

 // ---------- versões e backup
 await cfg('versoes');t('histórico e versão em uso',await ev(()=>VERSOES[0].v)&&/Versão 1\.0/.test(await app())&&(await p.innerText('#modo')).includes('versão '+await ev(()=>VERSOES[0].v)));
 await p.fill('[name=desc]','Incluir filtro <i>novo</i>');await salva('cfgNota');t('anotação gravada',/filtro <i>novo<\/i>/.test(await app()),await toast());
 await clica('[data-edi]');await p.selectOption('[name=sit]','Concluída');await salva('cfgNota');t('anotação editada sem duplicar',await ev(()=>CFG.d.notas.length===1&&CFG.d.notas[0].sit==='Concluída'),await toast());
 await abre();t('configurações persistem ao reabrir',await ev(()=>prm('vencDias')===90&&CFG.d.notas.length===1&&opcoes('tipoPed').includes('Locação')));
 await ev(()=>{window.baixar=async(n,d)=>{window.BK=d}});await ev(()=>{VIEW='importar';render()});await clica('[data-act=backup]');const bk=await ev(()=>BK);
 await ev(()=>CFG.salva({par:{},notas:[]}));const arq=x=>p.setInputFiles('#fbk',{name:'b.json',mimeType:'application/json',buffer:Buffer.from(x)});
 const ruim=JSON.parse(bk);ruim.sistema.par.vencDias='x';await arq(JSON.stringify(ruim));await espera();t('configuração inválida é recusada',/Backup recusado/.test(await toast()),await toast());
 await arq(bk);await espera(300);t('conferência menciona as configurações',/configurações do sistema também/.test(await app()));await clica('[data-act=okRest]');await clica('[data-act=okRest]');await espera(400);t('backup restaura as configurações',await ev(()=>prm('vencDias')===90&&CFG.d.notas.length===1),await toast());
 const antigo=JSON.parse(bk);delete antigo.sistema;await arq(JSON.stringify(antigo));await espera(300);await clica('[data-act=okRest]');await clica('[data-act=okRest]');await espera(400);t('backup antigo não apaga as configurações',await ev(()=>prm('vencDias')===90),await toast());
 t('sem erros de página',erros.length===0,erros);
 console.log(`\n${ok} ok, ${fail} falha(s)`);await b.close();srv.close();process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
