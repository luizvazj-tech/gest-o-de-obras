// Teste do apontamento semanal no navegador, com dados fictícios (IndexedDB descartável).
// Uso: node tests/semana.test.js   (requer o pacote playwright; PLAYWRIGHT=caminho, se não estiver no projeto)
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
const http=require('http'),fs=require('fs'),path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'));
let ok=0,fail=0;const t=(n,c,x)=>{c?ok++:fail++;console.log((c?'  ok   ':' FALHA ')+n+(c?'':' → '+JSON.stringify(x)))};
(async()=>{
 const srv=http.createServer((q,r)=>{if(q.url==='/')r.end(html);else{r.statusCode=404;r.end()}});await new Promise(r=>srv.listen(0,r));
 const b=await chromium.launch(),p=await b.newPage(),erros=[];p.on('pageerror',e=>erros.push(e.message));
 await p.goto(`http://localhost:${srv.address().port}/`,{waitUntil:'domcontentloaded'});await p.waitForFunction('window.PRONTO');
 await p.evaluate(async()=>{
  const o={...blank(),id:'t1',nome:'Obra teste',grupos:[{n:1,nome:'G1'},{n:2,nome:'G2'}],insumos:[{id:'cim',nome:'Cimento',un:'sc',estIni:0,min:0,custo:0,prevTotal:0}],...vazios(),
   itens:Array.from({length:300},(_,k)=>({c:'1.'+(k+1),d:'Serviço '+(k+1),g:k<290?1:2,v:100,r:0}))};
  await saveMeta(o);await saveItens(o);S.obras=[o];S.sel='t1';
  await saveSub(o,'semanas','2026-S50',{inicio:'2026-12-07',fim:'2026-12-13',fis:{'1.1':50,'1.2':60,'1.3':70},consumo:{},atividades:'linha 1\r\nlinha 2',efetivo:12.5});
  WK='2026-S51';VIEW='obra';TAB='semana';render();
  window.muda=(s,v)=>{const e=$(s);e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))};
  window.sem=w=>S.obras[0].semanas.find(x=>x.id===w)});
 const campo=c=>`input.p[data-c="${c}"]`,salvar=async()=>{await p.click('form[data-form=sem] button.btn:not([type=button])');await p.waitForTimeout(150)};
 const ev=(f,a)=>p.evaluate(f,a);

 await p.fill(campo('1.5'),'33,5');await p.fill('input.cs','8');await p.fill('textarea[name=atividades]','Concretagem\nCura');
 await p.selectOption('#gf','2');await p.fill(campo('1.295'),'10');await p.selectOption('#gf','0');
 t('troca de grupo preserva percentual',await p.inputValue(campo('1.5'))==='33,5');
 t('troca de grupo preserva consumo e texto',await p.inputValue('input.cs')==='8'&&await p.inputValue('textarea[name=atividades]')==='Concretagem\nCura');
 await p.fill('#busca','Serviço 7');await p.press('#busca','Enter');await p.fill('#busca','');await p.press('#busca','Enter');
 t('busca preserva percentual',await p.inputValue(campo('1.5'))==='33,5');
 await ev(()=>{TAB='diario';render();TAB='semana';render()});
 t('troca de aba preserva percentual',await p.inputValue(campo('1.5'))==='33,5');
 await ev(()=>muda('#wkd','2026-12-08'));
 t('outra semana não recebe o rascunho',await p.inputValue(campo('1.5'))==='');
 t('semana salva sem edição não vira rascunho',await ev(()=>!RASC['t1|2026-S50']),await ev(()=>RASC));
 t('avisa rascunho pendente em outra semana',(await p.innerText('#app')).includes('também em: 2026-S51'));
 await ev(()=>muda('#wkd','2026-12-15'));
 t('volta à semana com o rascunho',await p.inputValue(campo('1.5'))==='33,5');
 await p.selectOption('#gf','1');await salvar();
 const s=await ev(()=>sem('2026-S51'));
 t('salva também o digitado fora do filtro',s&&s.fis['1.5']===33.5&&s.fis['1.295']===10&&s.consumo.cim.sai===8&&s.atividades==='Concretagem\nCura',s);
 t('rascunho encerrado ao salvar',await ev(()=>Object.keys(RASC).length===0));

 await p.selectOption('#gf','0');for(const[c,v]of[['1.1','40'],['1.2','55'],['1.3','0']])await p.fill(campo(c),v);await salvar();
 t('estorno pede confirmação antes de gravar',await ev(()=>sem('2026-S51').fis['1.1']===undefined)&&(await p.innerText('#estorno')).includes('3 serviço(s)'));
 await p.fill(campo('1.2'),'52');await salvar();
 t('valor alterado exige nova confirmação',await ev(()=>sem('2026-S51').fis['1.2']===undefined)&&(await p.innerText('#estorno')).includes('52,00%'));
 await salvar();const f=await ev(()=>sem('2026-S51').fis);
 t('três estornos gravados em uma confirmação',f['1.1']===40&&f['1.2']===52&&f['1.3']===0&&f['1.5']===33.5,f);
 await p.fill('textarea[name=proximos]','Laje');await salvar();
 t('estorno já confirmado não é pedido de novo',await ev(()=>sem('2026-S51').proximos==='Laje'));

 await p.fill(campo('1.7'),'101');await salvar();
 t('percentual acima de 100 é recusado e mantido na tela',await ev(()=>sem('2026-S51').fis['1.7']===undefined)&&await p.inputValue(campo('1.7'))==='101');
 await p.fill(campo('1.7'),'');await p.fill('#lote','80');await p.click('[data-act=lote]');await salvar();
 const l=await ev(()=>Object.values(sem('2026-S51').fis));
 t('aplicação em lote alcança todos os filtrados',l.length===300&&l.every(v=>v===80),l.length);
 await p.fill(campo('1.1'),'');await salvar();
 t('campo apagado remove o lançamento',await ev(()=>!('1.1' in sem('2026-S51').fis)));
 await ev(()=>{Store.set=()=>Promise.reject(new Error('sem conexão'))});await p.fill(campo('1.9'),'90');await salvar();await ev(()=>render());
 t('falha de gravação não apaga o digitado',await p.inputValue(campo('1.9'))==='90');
 t('sem erros de página',!erros.length,erros);
 await b.close();srv.close();console.log(`\n${ok} ok, ${fail} falha(s)`);process.exit(fail?1:0)})();
