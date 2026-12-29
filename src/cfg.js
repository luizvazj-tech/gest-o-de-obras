/* ===== configurações do sistema =====
   Gravadas em config/sistema: {listas, par, notas}. Só se grava o que difere do padrão.
   Os grupos do orçamento pertencem a cada obra (o.grupos) e são gravados com ela. */
const CFG={d:{listas:{},par:{},notas:[]},
 async carrega(){this.d={listas:{},par:{},notas:[],...(await Store.get('config/sistema')||{})}},
 async salva(m){const n={...this.d,...m};await Store.set('config/sistema',n);this.d=n}};

/* ---------- parâmetros: chave, rótulo, padrão, mínimo, máximo, inteiro ---------- */
const PARS=[
 ['Alertas',[['vencDias','Análises e documentos: avisar com antecedência de (dias)',60,1,365,1],['docDias','Documentos de empreiteiros: avisar com antecedência de (dias)',30,1,365,1],['regDias','Demonstrativo trimestral e CND: avisar com antecedência de (dias)',30,1,365,1],['tribDias','Tributos e retenções: avisar com antecedência de (dias)',7,1,90,1],['semDias','Avisar se não houver apontamento semanal nos últimos (dias)',14,7,90,1],['cobSem','Cobertura mínima de estoque (semanas)',2,1,52,1]]],
 ['Critérios de análise',[['abcA','Curva ABC: classe A até (% acumulado)',80,1,99],['abcB','Curva ABC: classe B até (% acumulado)',95,1,100]]],
 ['Valores iniciais',[['tolAmarelo','Obra nova: IDP mínimo para verde',.95,0,1],['tolVermelho','Obra nova: IDP mínimo para amarelo',.85,0,1],['retencao','Obra nova: parcela final retida (%)',5,0,100],['pgtoDias','Medição de empreiteiro: pagamento após (dias)',15,0,180,1]]]];
const PARL=PARS.flatMap(x=>x[1]),TXTS=[['emissor','Nome de quem assina os relatórios'],['cargo','Cargo ou registro profissional']];
const prm=k=>CFG.d.par[k]??PARL.find(x=>x[0]===k)?.[2]??'';
const semanas=n=>n+(n===1?' semana':' semanas');
const padraoObra=()=>({tolAmarelo:prm('tolAmarelo'),tolVermelho:prm('tolVermelho'),retencao:prm('retencao')});
function validaPar(p){for(const[k,l,,a,b,int]of PARL){const v=p[k];if(v==null)continue;if(typeof v!=='number'||!isFinite(v)||v<a||v>b||(int&&!Number.isInteger(v)))throw new Error(`${l}: informe ${int?'número inteiro':'valor'} entre ${qt(a)} e ${qt(b)}.`)}
 const g=k=>p[k]??PARL.find(x=>x[0]===k)[2];if(g('abcA')>=g('abcB'))throw new Error('Na curva ABC, o limite da classe A deve ser inferior ao da classe B.');if(g('tolVermelho')>g('tolAmarelo'))throw new Error('O IDP mínimo para amarelo não pode superar o de verde.');
 for(const[k]of TXTS)if(p[k]!=null&&(typeof p[k]!=='string'||p[k].length>120))throw new Error('Texto do signatário inválido.')}

/* ---------- listas de opções ----------
   em: onde o texto fica gravado — ['meta',campo], ['sub',coleção,campo], ['arr',lista da obra,campo] ou ['docs']; livre: o campo aceita outro texto;
   fixos: opções de que o cálculo depende, não editáveis */
const IMPROD='Chuva — improdutivo';
const LISTAS={
 produtos:{t:'Produto / linha Caixa',onde:'Obras, Cadastro e cronograma',em:['meta','produto'],pad:['Apoio à Produção','Plano Empresário','Imóvel na Planta / Associativo','Construção Individual (PF)','Recursos próprios','Outro']},
 grupos:{t:'Grupos padrão do orçamento',onde:'modelo para incluir grupos em uma obra, na aba Grupos e contratos',pad:['Serviços preliminares','Fundações','Superestrutura','Alvenaria e vedações','Cobertura e impermeabilização','Revestimentos e pisos','Instalações','Acabamento e áreas externas']},
 tipoPed:{t:'Tipos de compra',onde:'Obras, Compras',em:['sub','pedidos','tipo'],pad:['Material','Empreitada / serviço','Equipamento']},
 categorias:{t:'Categorias do financeiro',onde:'Obras, Financeiro',livre:1,em:['sub','lanc','cat'],pad:['Material','Mão de obra','Serviço','Equipamento','Empreiteiro','Administração','Vendas']},
 tributos:{t:'Tributos',onde:'Obras, Financeiro',em:['sub','lanc','trib'],fixos:()=>TRIBS,antes:1,pad:[]},
 docEmp:{t:'Documentos de empreiteiros',onde:'Obras, Empreiteiros',em:['docs'],pad:['Contrato assinado','Cartão CNPJ e ato constitutivo','CND federal (RFB/PGFN)','CRF do FGTS','CNDT (Justiça do Trabalho)','ART/RRT de execução','PGR e PCMSO','Seguro','Outro']},
 sitMed:{t:'Situações da medição Caixa',onde:'Obras, Medição Caixa',em:['sub','medicoes','status'],pad:['Em elaboração','PLS enviada','Vistoriada','Liberada','Com glosa']},
 vencimentos:{t:'Análises e documentos com vencimento',onde:'Obras, Contratação e prazos',livre:1,em:['arr','vencimentos','tipo'],pad:['Análise jurídica','Análise de risco de crédito','Análise de engenharia','Seguro de obra','Alvará de construção']},
 tarifas:{t:'Tarifas da operação',onde:'Obras, Contratação e prazos',livre:1,em:['arr','tarifas','nome'],pad:['Análise jurídica','Análise de engenharia','Vistoria']},
 clima:{t:'Condição do tempo',onde:'Obras, Diário de obra',em:['sub','diario','clima'],fixos:()=>[IMPROD],pad:['Bom','Nublado','Chuva parcial']},
 insumos:{t:'Lista básica de insumos (insumo; unidade)',onde:'Obras, Consumíveis, botão “Incluir lista básica”',pad:['Cimento CP-II; sc 50 kg','Aço CA-50/60; kg','Concreto usinado; m³','Blocos de concreto; un','Areia; m³','Brita; m³','Argamassa; sc','Madeira / compensado; m²','Óleo diesel; L','EPI — kits; un']}};
const editaveis=k=>CFG.d.listas[k]||LISTAS[k].pad;
const opcoes=k=>{const L=LISTAS[k],e=editaveis(k),f=L.fixos?L.fixos():[];return L.antes?[...f,...e]:[...e,...f]};
/* opções do campo; o valor já gravado permanece disponível, ainda que tenha saído da lista */
const opc=(k,v)=>{const l=opcoes(k);return v&&!l.includes(v)?[v,...l]:l};
const campoLista=(n,l,v,k,extra='')=>field(n,l,v,'text',`list="dl-${k}" autocomplete="off" ${extra}`)+`<datalist id="dl-${k}">${opcoes(k).map(x=>`<option value="${esc(x)}"></option>`).join('')}</datalist>`;
const contaLista=(k,v)=>{const e=LISTAS[k].em;if(!e)return null;return S.obras.reduce((s,o)=>s+(e[0]==='meta'?+(o[e[1]]===v):e[0]==='docs'?o.empreitas.reduce((a,c)=>a+(c.docs||[]).filter(d=>d.tipo===v).length,0):o[e[1]].filter(x=>x[e[2]]===v).length),0)};
/* leva o novo nome aos registros que usavam o anterior */
async function renomeiaUso(k,de,para){const e=LISTAS[k].em;if(!e)return;for(const o of S.obras){
 if(e[0]==='meta'){if(o[e[1]]===de){o[e[1]]=para;await saveMeta(o)}}
 else if(e[0]==='arr'){if(o[e[1]].some(x=>x[e[2]]===de)){o[e[1]]=o[e[1]].map(x=>x[e[2]]===de?{...x,[e[2]]:para}:x);await saveMeta(o)}}
 else if(e[0]==='docs'){for(const c of [...o.empreitas])if((c.docs||[]).some(d=>d.tipo===de))await saveSub(o,'empreitas',c.id,semId({...c,docs:c.docs.map(d=>d.tipo===de?{...d,tipo:para}:d)}))}
 else{/* a conta gerada de um pedido leva o tipo dele como categoria */
  if(k==='tipoPed'){const ids=new Set(o.pedidos.filter(p=>p.tipo===de).map(p=>p.id));for(const l of [...o.lanc])if(ids.has(l.pedidoId)&&l.cat===de)await saveSub(o,'lanc',l.id,semId({...l,cat:para}))}
  for(const r of [...o[e[1]]])if(r[e[2]]===de)await saveSub(o,e[1],r.id,semId({...r,[e[2]]:para}))}}}
const igualTxt=(a,b)=>semAc(a)===semAc(b);
const okOpcao=(k,v,l)=>{if(!v)throw new Error('Informe o nome da opção. Para retirá-la, use “excluir”.');if(v.length>120)throw new Error('Use até 120 caracteres por opção.');if(l.some(x=>igualTxt(x,v)))throw new Error('Opção repetida: '+v)};

/* ---------- grupos do orçamento da obra ----------
   {n, nome, pls?: nome original da planilha, se alterado aqui, man?: grupo incluído aqui} */
function usoGrupo(o,n){return{serv:o.itens.filter(i=>i.g===n).length,ctr:o.empreitas.filter(x=>x.grupo===n).length,ped:o.pedidos.filter(x=>x.grupo===n).length+o.cotacoes.filter(x=>x.grupo===n).length,crono:o.cronoGrupos?.[n]?1:0}}
const nomeGrupo=(o,n)=>{const g=o.grupos.find(x=>x.n===n);return g?g.n+'. '+g.nome:''};
/* planilha ou colagem nova: conserva os nomes alterados aqui, os grupos incluídos aqui e os que têm registros vinculados */
function mesclaGrupos(o,novos){const out=novos.map(n=>{const v=o.grupos.find(x=>x.n===n.n);if(!v)return n;if(v.man&&!igualTxt(v.nome,n.nome))throw new Error(`O grupo ${n.n} da planilha (${n.nome}) coincide com o número do grupo “${v.nome}”, incluído em Configurações. Altere o vínculo dos registros dele e exclua-o, ou inclua-o com outro número.`);return v.pls&&v.pls===n.nome?{...n,nome:v.nome,pls:v.pls}:n});
 return[...out,...o.grupos.filter(v=>{if(novos.some(n=>n.n===v.n))return false;const u=usoGrupo(o,v.n);return v.man||u.ctr||u.ped})].sort((a,b)=>a.n-b.n)}
const proxGrupo=o=>Math.max(100,...o.grupos.map(g=>g.n))+1;

/* ---------- telas ---------- */
const CSUB=[['grupos','Grupos e contratos'],['listas','Listas de opções'],['par','Parâmetros'],['versoes','Versões e melhorias']];
let CTAB='grupos',CLISTA='produtos';
const inTxt=(n,v,l)=>`<input name="${esc(n)}" value="${esc(v)}" aria-label="${esc(l)}" maxlength="120" style="width:100%;min-width:220px;text-align:left">`;
function cGrupos(){const o=O();if(!o)return'<section><p class="empty">Cadastre ou importe uma obra para editar os grupos do orçamento.</p></section>';
 const G=[[0,'—'],...o.grupos.map(g=>[g.n,g.n+'. '+g.nome])],sel=(c,x)=>`<select name="${c}:${esc(x.id)}" aria-label="Grupo de ${esc(x.desc||x.num||x.forn)}">${(G.some(g=>g[0]===(x.grupo||0))?G:[[x.grupo,`${x.grupo} (grupo inexistente)`],...G]).map(([a,b])=>`<option value="${a}" ${a===(x.grupo||0)?'selected':''}>${esc(b)}</option>`).join('')}</select>`;
 const sem=o.empreitas.filter(c=>!o.grupos.some(g=>g.n===c.grupo)).length,outros=[...o.pedidos.map(p=>['pedidos',p,'Pedido',pedidoValor(p)]),...o.cotacoes.map(c=>['cotacoes',c,'Cotação',c.props[c.esc]?c.props[c.esc].unit*c.qtd:null])];
 return `<div class="head"><select id="selObra" aria-label="Obra">${S.obras.map(x=>`<option value="${esc(x.id)}" ${x.id===o.id?'selected':''}>${esc(x.nome)}</option>`).join('')}</select></div>
 <section><h3>Vínculo dos contratos com o grupo do orçamento</h3>${sem?`<p class="warn">${sem} contrato(s) sem grupo. O custo deles entra no total da obra, mas não aparece na análise por grupo.</p>`:''}<form data-form="cfgVinc">${tbl([['Contrato'],['Contratado'],['Objeto'],['Valor atual','r'],['Grupo do orçamento']],o.empreitas.map(c=>[esc(c.num),esc(c.forn),esc(c.objeto),money(valAtual(c)),sel('empreitas',c)]),{empty:'Nenhum contrato de empreiteiro nesta obra. Cadastre-o em Obras, aba Empreiteiros.'})}
 ${outros.length?`<details><summary>Pedidos de compra e cotações (${outros.length})</summary>${tbl([['Tipo'],['Data'],['Descrição'],['Valor','r'],['Grupo do orçamento']],outros.map(([c,x,t,v])=>[t,br(x.data),esc(x.desc),money(v),sel(c,x)]))}</details>`:''}${o.empreitas.length||outros.length?'<button class="btn">Salvar vínculos</button>':''}</form><p class="hint">Ao mudar o grupo, o custo já medido ou recebido passa a compor o novo grupo em todos os relatórios, inclusive nos de períodos anteriores.</p></section>
 <section><h3>Grupos do orçamento desta obra</h3><form data-form="cfgGrupos">${tbl([['Nº','r'],['Nome'],['Serviços','r'],['Contratos','r'],['Pedidos e cotações','r'],['Orçado','r'],['']],o.grupos.map(g=>{const u=usoGrupo(o,g.n);return[g.n,inTxt('g:'+g.n,g.nome,'Nome do grupo '+g.n)+(g.pls?`<small>Na planilha: ${esc(g.pls)}</small>`:g.man?'<small>Incluído em Configurações</small>':''),u.serv,u.ctr,u.ped,money(o.itens.filter(i=>i.g===g.n).reduce((s,i)=>s+i.v,0)),u.serv||u.ctr||u.ped||u.crono?'<small>em uso</small>':`<button type="button" class="lk" data-act="cfgDelG" data-id="${g.n}">excluir</button>`]}),{empty:'Esta obra ainda não tem grupos.'})}${o.grupos.length?'<button class="btn">Salvar nomes</button>':''}</form>
 <h4>Incluir grupo</h4><form data-form="cfgGrupo" class="fg">${field('n','Número',proxGrupo(o),'num','required')}${field('nome','Nome do grupo','','text','required maxlength="120"')}<button class="btn">Incluir</button></form><button class="btn sec" data-act="cfgPadG">Incluir os grupos padrão</button><p class="hint">A numeração a partir de 101 evita coincidência com os grupos da PLS, que têm até dois dígitos. Nomes alterados e grupos incluídos aqui são conservados ao reimportar a planilha. Só pode ser excluído o grupo sem serviços, registros ou cronograma.</p></section>`}
function cListas(){const L=LISTAS[CLISTA],e=editaveis(CLISTA),f=L.fixos?L.fixos():[];
 return `<section><h3>Listas de opções</h3><div class="fg"><label>Lista<select id="selLista">${Object.entries(LISTAS).map(([k,x])=>`<option value="${k}" ${k===CLISTA?'selected':''}>${esc(x.t)}</option>`).join('')}</select></label></div><p class="hint">Usada em: ${esc(L.onde)}.${L.livre?' O campo aceita também texto fora da lista.':''}</p>
 <form data-form="cfgLista">${tbl([['Opção'],...(L.em?[['Registros','r']]:[]),['']],e.map((x,i)=>[inTxt('i'+i,x,'Opção '+(i+1)),...(L.em?[contaLista(CLISTA,x)]:[]),`${i?`<button type="button" class="lk" data-act="cfgSobe" data-id="${i}">subir</button> `:''}<button type="button" class="lk" data-act="cfgDelO" data-id="${i}">excluir</button>`]),{empty:'Nenhuma opção acrescentada.'})}<div class="fg">${field('novo','Nova opção','','text','maxlength="120"')}</div><button class="btn">Salvar lista</button> ${CFG.d.listas[CLISTA]?'<button type="button" class="btn sec" data-act="cfgPadL">Restaurar a lista padrão</button>':''}</form>
 <p class="hint">${L.em?'Renomear uma opção atualiza os registros que a utilizam, em todas as obras. Excluir não os altera: eles conservam o texto gravado.':'As alterações valem para as próximas inclusões; o que já consta das obras não muda.'}</p>${f.length?`<p class="hint"><b>Opções fixas</b>, das quais dependem cálculos do sistema: ${f.map(esc).join('; ')}.</p>`:''}</section>`}
const cPar=()=>`<form data-form="cfgPar">${PARS.map(([t,l])=>`<section><h3>${t}</h3><div class="fg">${l.map(([k,r,p])=>field(k,r+` — padrão ${qt(p)}`,prm(k),'num','required')).join('')}</div>${t==='Valores iniciais'?'<p class="hint">Valem para o que for cadastrado daqui em diante. As obras existentes são ajustadas no próprio cadastro.</p>':t==='Alertas'?'<p class="hint">Valem para todas as obras, na tela e nos relatórios.</p>':''}</section>`).join('')}<section><h3>Assinatura dos relatórios</h3><div class="fg">${TXTS.map(([k,l])=>field(k,l,prm(k),'text','maxlength="120"')).join('')}</div><p class="hint">Em branco, o relatório traz apenas “Responsável pela emissão”.</p></section>
 <button class="btn">Salvar parâmetros</button> ${Object.keys(CFG.d.par).length?'<button type="button" class="btn sec" data-act="cfgPadP">Restaurar os padrões</button>':''}</form><p class="hint">Alíquotas, retenções, faixas do TCU e prazos legais não são editados aqui, porque decorrem de norma. O que admite ajuste por caso fica no contrato do empreiteiro, no BDI e no cadastro da obra.</p>`;
const NTIPO=['Melhoria','Correção','Sugestão','Observação'],NSIT=['A avaliar','Solicitada','Em andamento','Concluída','Descartada'];
function cVersoes(){const n=EDP&&CFG.d.notas.find(x=>x.id===EDP)||{},v=VERSOES[0];
 return `<div class="kpis">${kpi('Versão em uso',v.v,`${esc(v.nome)}, de ${br(v.data)}`)}${kpi('Anotações em aberto',CFG.d.notas.filter(x=>!['Concluída','Descartada'].includes(x.sit)).length,`${CFG.d.notas.length} no total`)}</div>
 <section><h3>Anotações de melhorias</h3>${tbl([['Data'],['Tipo'],['Anotação'],['Versão'],['Situação'],['']],[...CFG.d.notas].sort((a,b)=>a.data<b.data?1:-1).map(x=>[br(x.data),esc(x.tipo),`<span class="pre">${esc(x.desc)}</span>`,esc(x.versao)||'—',esc(x.sit),`<button class="lk" data-edi="${esc(x.id)}">editar</button> <button class="lk" data-act="cfgDelN" data-id="${esc(x.id)}">excluir</button>`]),{empty:'Nenhuma anotação.'})}
 <h4>${n.id?'Editar anotação':'Nova anotação'}</h4><form data-form="cfgNota" class="fg">${field('data','Data',n.data||today(),'date','required')}${field('tipo','Tipo',n.tipo||NTIPO[0],'sel',NTIPO)}${field('sit','Situação',n.sit||NSIT[0],'sel',NSIT)}${field('versao','Versão relacionada',n.versao||'','sel',[['','—'],...VERSOES.map(x=>[x.v,`${x.v} — ${x.nome}`])])}${field('desc','Anotação',n.desc||'','area')}<button class="btn">Salvar anotação</button></form></section>
 <section><h3>Histórico de versões</h3>${VERSOES.map((x,i)=>`<h4>Versão ${x.v} — ${esc(x.nome)} <small>(${br(x.data)}${i?'':', em uso'})</small></h4><ul>${x.itens.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`).join('')}<p class="hint">O histórico acompanha o próprio sistema e é atualizado a cada publicação. As versões anteriores à 1.7 foram numeradas depois, a partir dos registros do código.</p></section>`}
function vCfg(){return `<h2>Configurações <small>versão ${VERSOES[0].v}</small></h2><nav class="tabs">${CSUB.map(([k,l])=>`<button data-act="cfgSub" data-id="${k}" class="${CTAB===k?'on':''}">${l}</button>`).join('')}</nav>${{grupos:cGrupos,listas:cListas,par:cPar,versoes:cVersoes}[CTAB]()}`}

/* ---------- eventos ---------- */
const semChave=(o,k)=>{const{[k]:_,...r}=o;return r};
document.addEventListener('click',ev=>{const t=ev.target.closest?.('[data-act^=cfg]');if(!t)return;const A=t.dataset.act,id=t.dataset.id,o=O(),k=CLISTA;
 if(A==='cfgSub'){CTAB=id;EDP=null;render();return}if(!canW())return;
 if(A==='cfgDelG'){const n=+id;if(!confirma2('cg'+o.id+n,'Excluir o grupo?'))return;run(()=>{const u=usoGrupo(o,n);if(u.serv||u.ctr||u.ped||u.crono)throw new Error('O grupo está em uso.');o.grupos=o.grupos.filter(g=>g.n!==n);return saveMeta(o)},'Grupo excluído.')}
 if(A==='cfgPadG'){const f=editaveis('grupos').filter(x=>!o.grupos.some(g=>igualTxt(g.nome,x)));if(!f.length){toast('A obra já tem todos os grupos padrão.');return}if(o.grupos.length&&!confirma2('cpg'+o.id,`Incluir ${f.length} grupo(s) padrão nesta obra?`))return;run(()=>{const p=proxGrupo(o);o.grupos=[...o.grupos,...f.map((nome,i)=>({n:p+i,nome,man:true}))];return saveMeta(o)},f.length+' grupo(s) incluído(s).')}
 if(A==='cfgSobe'){const l=[...editaveis(k)],i=+id;[l[i-1],l[i]]=[l[i],l[i-1]];run(()=>CFG.salva({listas:{...CFG.d.listas,[k]:l}}))}
 if(A==='cfgDelO'){const l=[...editaveis(k)],x=l[+id],n=contaLista(k,x);if(l.length===1&&!LISTAS[k].fixos){toast('A lista precisa de ao menos uma opção.',true);return}if(!confirma2('co'+k+x,`Excluir “${x}”?${n?` ${n} registro(s) conservarão o texto.`:''}`))return;run(()=>CFG.salva({listas:{...CFG.d.listas,[k]:l.filter((_,i)=>i!==+id)}}),'Opção excluída.')}
 if(A==='cfgPadL'){if(!confirma2('cl'+k,'Restaurar a lista padrão? Os registros gravados não mudam.'))return;run(()=>CFG.salva({listas:semChave(CFG.d.listas,k)}),'Lista padrão restaurada.')}
 if(A==='cfgPadP'){if(!confirma2('cp','Restaurar todos os parâmetros e apagar a assinatura?'))return;run(()=>CFG.salva({par:{}}),'Parâmetros restaurados.')}
 if(A==='cfgDelN'){if(!confirma2('cn'+id,'Excluir a anotação?'))return;run(()=>{EDP=null;return CFG.salva({notas:CFG.d.notas.filter(x=>x.id!==id)})},'Anotação excluída.')}
});
document.addEventListener('change',ev=>{if(ev.target.id==='selLista'){CLISTA=ev.target.value;render()}});
document.addEventListener('submit',ev=>{const f=ev.target,k=f.dataset.form;if(!/^cfg/.test(k||''))return;ev.preventDefault();if(Store.readonly)return;const d=formData(f),o=O();
 if(k==='cfgVinc'){let n=0;run(async()=>{for(const[c,v]of Object.entries(d)){const i=c.indexOf(':'),col=c.slice(0,i),x=o[col].find(r=>r.id===c.slice(i+1));if(!x||(x.grupo||0)===+v)continue;await saveSub(o,col,x.id,semId({...x,grupo:+v}));n++}},()=>n?`${n} vínculo(s) alterado(s).`:'Nenhum vínculo foi alterado.')}
 if(k==='cfgGrupos')run(()=>{o.grupos=o.grupos.map(g=>{const nome=(d['g:'+g.n]??g.nome).trim();if(!nome)throw new Error(`Informe o nome do grupo ${g.n}.`);if(nome===g.nome)return g;const r={...g,nome};if(!g.man){r.pls=g.pls??g.nome;if(r.pls===nome)delete r.pls}return r});return saveMeta(o)},'Grupos salvos.');
 if(k==='cfgGrupo')run(()=>{const n=num(d.n),nome=d.nome.trim();if(!Number.isInteger(n)||n<1||n>999)throw new Error('O número do grupo deve ser inteiro, de 1 a 999.');if(!nome)throw new Error('Informe o nome do grupo.');if(o.grupos.some(g=>g.n===n))throw new Error('Já existe grupo com este número.');if(o.grupos.some(g=>igualTxt(g.nome,nome)))throw new Error('Já existe grupo com este nome.');o.grupos=[...o.grupos,{n,nome,man:true}].sort((a,b)=>a.n-b.n);return saveMeta(o)},'Grupo incluído.');
 if(k==='cfgLista'){const q=CLISTA,velha=editaveis(q),fix=LISTAS[q].fixos?LISTAS[q].fixos():[];run(async()=>{const nova=[],troca=[];velha.forEach((x,i)=>{const v=(d['i'+i]??x).trim();okOpcao(q,v,[...fix,...nova]);nova.push(v);if(v!==x)troca.push([x,v])});const ad=d.novo.trim();if(ad){okOpcao(q,ad,[...fix,...nova]);nova.push(ad)}
   if(q==='insumos'&&nova.some(x=>!/^[^;]+;[^;]+$/.test(x)))throw new Error('Escreva o insumo e a unidade separados por ponto e vírgula. Exemplo: Areia; m³.');
   /* nome trocado entre duas opções passaria os registros de uma para a outra */if(troca.some(([,v])=>velha.some(x=>igualTxt(x,v))&&!troca.some(([a,b])=>b===v&&igualTxt(a,v))))throw new Error('O novo nome já pertence a outra opção. Para mudar a ordem, use “subir”.');
   for(const[a,b]of troca)await renomeiaUso(q,a,b);await CFG.salva({listas:{...CFG.d.listas,[q]:nova}})},'Lista salva.')}
 if(k==='cfgPar')run(()=>{const p={};for(const[c,l,pd]of PARL){if(!d[c].trim())throw new Error(l+': informe um valor.');const v=num(d[c]);if(v!==pd)p[c]=v}for(const[c]of TXTS)if(d[c].trim())p[c]=d[c].trim();validaPar(p);return CFG.salva({par:p})},'Parâmetros salvos.');
 if(k==='cfgNota')run(()=>{const desc=d.desc.trim();if(!desc)throw new Error('Escreva a anotação.');const id=EDP||uid(),n={id,...d,desc},l=CFG.d.notas;EDP=null;return CFG.salva({notas:l.some(x=>x.id===id)?l.map(x=>x.id===id?n:x):[...l,n]})},'Anotação salva.');
});

/* ---------- backup ---------- */
function validaCfg(c){const txt=(v,n)=>typeof v==='string'&&v.length<=n;if(!ehObj(c)||!ehObj(c.listas??{})||!ehObj(c.par??{})||!Array.isArray(c.notas??[]))return false;
 if(Object.entries(c.listas||{}).some(([k,l])=>!LISTAS[k]||!Array.isArray(l)||(!l.length&&!LISTAS[k].fixos)||l.some(x=>!txt(x,120)||!x.trim())))return false;
 if((c.notas||[]).some(n=>!ehObj(n)||!idOk(n.id)||!/^\d{4}-\d{2}-\d{2}$/.test(n.data)||!txt(n.desc,20000)))return false;try{validaPar(c.par||{})}catch(e){return false}return true}
const cfgVazia=c=>!Object.keys(c.listas||{}).length&&!Object.keys(c.par||{}).length&&!(c.notas||[]).length;
