/* ===== opção pela CPRB na construção civil e manutenção de empregos =====
   Lei 12.546/2011, arts. 7º, IV e § 9º, 9º, §§ 13 e 16, 9º-A e 9º-B; Lei 14.973/2024, art. 4º; IN RFB 2.053/2021, arts. 2º, § 6º-A, 2º-B, 15 e 18.
   A opção fica em o.cprb; os empregados, por empresa (raiz do CNPJ), em config/cprb. */
const FIM_CPRB='2027-12-31',ANOS_EMP=[2024,2025,2026,2027];
const CNAE_CNO=['412','432','433','439'],CNAE_INFRA=['421','422','429','431'];
const CPR={empresas:[],async carrega(){this.empresas=(await Store.get('config/cprb'))?.empresas||[]},grava(){return Store.set('config/cprb',{empresas:this.empresas})}};
let EMPSEL=null;
const mesComp=s=>s?br(s):'—';

/* ---------- empregados: média anual e limite de 75% ---------- */
function mediaEmp(e,ano){const v=[];for(let m=1;m<=12;m++){const x=(e.hist||{})[ano+'-'+String(m).padStart(2,'0')];if(x!=null)v.push(x)}const soma=v.reduce((s,x)=>s+x,0);return{n:v.length,soma,media:v.length?soma/v.length:null,ult:v.at(-1)}}
/* st: v cumprido ou projetado acima do mínimo; a risco ou dado incompleto; r descumprimento apurado com os dois anos completos */
function avaliaEmp(e,ano){const b=mediaEmp(e,ano-1),a=mediaEmp(e,ano);if(!b.n)return{b,a,min:null,st:null};
 const min=b.media*.75,falta=12-a.n,certo=b.n===12&&!falta;
 if(!a.n)return{b,a,min,certo:false,st:null};
 const proj=(a.soma+a.ult*falta)/12,ok=proj>=min-1e-9;return{b,a,min,proj,certo,precisa:falta?Math.max(0,(min*12-a.soma)/falta):null,st:ok?(b.n===12?'v':'a'):certo?'r':'a'}}
/* primeiro ano em que a empresa fica impedida de usar a CPRB por descumprimento */
function impedida(e){for(let y=Math.max(2025,e.desde||2025);y<=2027;y++)if(avaliaEmp(e,y).st==='r')return y+1;return null}
const empDe=o=>CPR.empresas.find(e=>e.id===(o.cprb||{}).emp);

/* ---------- opção por obra ---------- */
/* regime imposto pela data de cadastro da obra (art. 7º, § 9º): folha, cprb ou livre */
const regraCEI=d=>!d||d>='2015-12-01'?'livre':d<'2013-04-01'?'folha':d<'2013-06-01'?'cprb':d<'2013-11-01'?'livre':'cprb';
/* competência em que a opção deve ser manifestada */
function compEsperada(o,ref){const c=o.cprb||{},r=c.compRec||'';if(c.via==='CNPJ'){const y=(ref||S.ref).slice(0,4);return r.slice(0,4)===y?r:y+'-01'}
 const cad=(o.reg?.cnoData||'').slice(0,7);return r>cad?r:cad}
/* a CPRB vale para a obra na data? exige opção manifestada (pagamento ou confissão) */
function cprbVale(o,data){const c=o.cprb||{};if(c.regime!=='cprb'||!c.comp||!c.data||!data||c.data>data||data>FIM_CPRB||c.comp>data.slice(0,7))return false;
 if(c.via==='CNPJ'&&c.comp.slice(0,4)!==data.slice(0,4))return false;const e=empDe(o),i=e&&impedida(e);return!(i&&+data.slice(0,4)>=i)}
function situCprb(o,ref){const c=o.cprb||{},L=[],add=(n,t)=>L.push([n,t]);
 if(!c.regime){if(o.reg?.cno)add('a','Regime previdenciário da obra não definido (folha ou CPRB)');return L}
 if(c.regime!=='cprb')return L;const ano=ref.slice(0,4);
 if(ref>FIM_CPRB){add('a','CPRB encerrada em 31/12/2027: recolher a contribuição patronal integral sobre a folha (Lei nº 12.546/2011, art. 9º-B)');return L}
 if(c.via==='CNPJ'&&c.comp&&c.comp.slice(0,4)<ano)add('a',`Opção anual pela CPRB de ${ano} não registrada (a última é de ${c.comp.slice(0,4)})`);
 else{if(!c.data&&c.comp){const v=venc20(c.comp);add(v<ref?'r':'a',`Opção pela CPRB sem pagamento ou confissão registrada (competência ${br(c.comp)}, vencimento em ${br(v)})`)}
  const e=compEsperada(o,c.comp?c.comp+'-01':ref);if(c.comp&&e&&c.comp!==e)add('a',`Opção pela CPRB registrada em ${br(c.comp)}, mas a competência esperada é ${br(e)}`)}
 if(ref>='2027-10-01')add('a','A CPRB termina em 31/12/2027: rever custos e contratos para a folha integral desde 2028');
 const e=empDe(o);if(!e)add('a','Empresa sem controle de empregados vinculado (média mínima de 75%)');
 else{const i=impedida(e);if(i&&+ano>=i)add('r',`CPRB vedada desde ${i}: média de empregados de ${i-1} inferior a 75% da do ano anterior`);
  else if(i)add('r',`Média de empregados de ${i-1} inferior a 75% da do ano anterior: a CPRB fica vedada a partir de ${i}`);
  else if(+ano>=Math.max(2025,e.desde||2025)){const x=avaliaEmp(e,+ano);if(x.a.n&&x.st==='a'&&x.proj<x.min)add('a',`Risco de descumprir a média mínima de empregados em ${ano}: projeção de ${dec(x.proj)} para mínimo de ${dec(x.min)}`)}}
 return L}
function alertasCprb(o,ref,add){if(!o.concluida)situCprb(o,ref).forEach(([n,t])=>add(n,t))}

/* ---------- telas ---------- */
const BASE_CPRB=`<p class="hint"><b>Regras aplicadas.</b> Quando a construtora responde pelo CNO, a opção é feita por obra: paga-se ou confessa-se a CPRB da competência do cadastro no CNO, ou da primeira seguinte com receita da obra, e a escolha é irretratável até o encerramento (Lei nº 12.546/2011, art. 9º, § 16; IN RFB nº 2.053/2021, art. 15, § 2º). Nos demais casos, a opção é da empresa e vale para o ano-calendário, pela competência de janeiro ou pela primeira com receita (art. 9º, § 13). O art. 2º, § 6º-A, da IN admite a confissão em DCTFWeb ou PER/DCOMP; para a opção por obra, convém confirmar na Receita Federal [VERIFICAR FONTE OFICIAL]. A opção não retroage a competências já recolhidas sobre a folha (Solução de Consulta Cosit nº 96/2025).</p>`;
const secCprb=o=>{const c=o.cprb||{},ref=S.ref,L=situCprb(o,ref),q=regraCEI(o.reg?.cnoData),v=cprbVale(o,ref);
 return `<section><h3>Regime previdenciário da obra</h3><p>${c.regime==='cprb'?(v?`<span class="far f-v">● CPRB aplicável em ${br(ref)}</span>: ${{2025:'3,60% da receita e 5% da folha',2026:'2,70% da receita e 10% da folha',2027:'1,80% da receita e 15% da folha'}[ref.slice(0,4)]||'4,50% da receita'}`:`<span class="far f-a">▲ CPRB não aplicável em ${br(ref)}</span>`):c.regime==='folha'?'Contribuição patronal integral sobre a folha (20%)':'Regime ainda não definido'}</p>
 ${L.map(([n,t])=>`<p>${farol(n)} ${esc(t)}</p>`).join('')}${q!=='livre'?`<p class="warn">Pela data de cadastro da obra (${br(o.reg.cnoData)}), o regime é obrigatório: ${q==='folha'?'folha de pagamento':'CPRB'} (Lei nº 12.546/2011, art. 7º, § 9º).</p>`:''}
 <form data-form="cprbO"><div class="fg">${field('regime','Regime',c.regime||'','sel',[['','Não definido'],['folha','Folha de pagamento (20%)'],['cprb','CPRB (transição de 2025 a 2027)']])}${field('via','Forma da opção',c.via||'CNO','sel',[['CNO','Por obra: construtora responsável pelo CNO'],['CNPJ','Da empresa: não responde pelo CNO ou infraestrutura']])}${field('cnae','Grupo da CNAE da atividade principal',c.cnae||'','sel',[['','—'],...CNAE_CNO.map(x=>[x,x]),...CNAE_INFRA.map(x=>[x,x+' (infraestrutura)'])])}${field('comp','Competência da opção',c.comp||'','month')}${field('compRec','Primeira competência com receita',c.compRec||'','month')}${field('data','Data do pagamento ou da confissão',c.data||'','date')}${field('forma','Meio',c.forma||'DARF','sel',['DARF','DCTFWeb','PER/DCOMP'])}${field('doc','Número do comprovante',c.doc||'')}${field('emp','Empresa (controle de empregados)',c.emp||'','sel',[['','—'],...CPR.empresas.map(e=>[e.id,`${e.nome} (${e.id})`])])}${field('obs','Observações',c.obs||'','area')}</div><button class="btn">Salvar regime</button> <button type="button" class="btn sec" data-act="cprbIr">Controle de empregados</button></form>${BASE_CPRB}</section>`};
function vEmpregos(){const ref=S.ref,ano=Math.min(2027,Math.max(2025,+ref.slice(0,4))),e=CPR.empresas.find(x=>x.id===EMPSEL)||CPR.empresas[0];if(e&&EMPSEL!=='nova')EMPSEL=e.id;const nova=EMPSEL==='nova'||!e;
 const obras=`<section><h3>Opção pela CPRB por obra em ${br(ref)}</h3>${S.obras.length?tbl([['Obra'],['Regime'],['Competência'],['Comprovante'],['Situação']],S.obras.map(o=>{const c=o.cprb||{},L=o.concluida?[]:situCprb(o,ref),p=L.find(x=>x[0]==='r')||L[0];return[`<a href="#obra" data-act="irReg" data-id="${esc(o.id)}">${esc(o.nome)}</a>`,c.regime==='cprb'?'CPRB, '+(c.via==='CNPJ'?'pela empresa':'por obra'):c.regime==='folha'?'Folha':'—',mesComp(c.comp),c.data?`${esc(c.forma)} de ${br(c.data)}<small>${esc(c.doc||'')}</small>`:'—',p?`${farol(p[0])}<small>${esc(p[1])}</small>`:c.regime?farol('v'):'—']})):'<p>Nenhuma obra cadastrada.</p>'}</section>`;
 const x=nova?{hist:{}}:e,linha=y=>{const a=avaliaEmp(x,y);return[y,a.b.n?`${dec(a.b.media)}<small>${a.b.n} de 12 meses</small>`:'—',dec(a.min),a.a.n?`${dec(a.a.media)}<small>${a.a.n} de 12 meses</small>`:'—',a.proj==null?'—':dec(a.proj),a.precisa==null?'—':dec(a.precisa),a.st==null?'<span class="far">— sem dados</span>':a.st==='r'?`<span class="far f-r">■ descumprido</span><small>CPRB vedada desde ${y+1}</small>`:a.st==='a'?`<span class="far f-a">▲ ${a.proj<a.min?'risco':'ano anterior incompleto'}</span>`:`<span class="far f-v">● ${a.certo?'cumprido':'projeção acima do mínimo'}</span>`]};
 return obras+`<section><h3>Média de empregados por empresa <button class="btn sec" data-act="cprbNova">+ Nova empresa</button></h3>${CPR.empresas.length?`<div class="ctl"><label>Empresa<select id="empSel">${CPR.empresas.map(y=>`<option value="${esc(y.id)}" ${!nova&&y.id===x.id?'selected':''}>${esc(y.nome)} (${esc(y.id)})</option>`).join('')}${nova?'<option value="nova" selected>Nova empresa</option>':''}</select></label></div>`:''}
 ${nova?'':tbl([['Ano'],['Média do ano anterior','r'],['Mínimo (75%)','r'],['Média do ano','r'],['Projeção do ano','r'],['Média exigida nos meses restantes','r'],['Situação']],[2025,2026,2027].filter(y=>y>=(x.desde||2025)).map(linha))}
 <form data-form="cprbE" data-id="${esc(nova?'':x.id)}"><div class="fg">${field('nome','Empresa',x.nome||'','text','required')}${field('raiz','CNPJ (completo ou as oito primeiras posições)',x.id||'','text',nova?'required':'readonly')}${field('desde','Ano da primeira opção na transição',String(x.desde||2025),'sel',['2025','2026','2027'])}</div>
 <h4>Total de empregados em cada mês</h4>${tbl([['Mês'],...ANOS_EMP.map(y=>[String(y),'r'])],Array.from({length:12},(_,i)=>{const m=String(i+1).padStart(2,'0');return[m,...ANOS_EMP.map(y=>`<input name="h_${y}-${m}" aria-label="Empregados em ${m}/${y}" inputmode="numeric" style="width:5.5em;text-align:right" value="${x.hist?.[y+'-'+m]??''}">`)]}))}
 <button class="btn">Salvar empregados</button>${nova?'':' <button type="button" class="btn danger" data-act="cprbDel">Excluir empresa</button>'}</form>
 <p class="hint"><b>Como é calculado.</b> Entre 2025 e 2027, a média anual não pode ser inferior a 75% da média do ano anterior; o descumprimento veda a CPRB a partir do ano seguinte (Lei nº 14.973/2024, art. 4º; IN RFB nº 2.053/2021, art. 2º-B). Contam todos os empregados do CNPJ raiz, de qualquer cargo, inclusive os afastados temporariamente, e qualquer desligamento reduz a média. Deixe em branco os meses ainda não encerrados. A projeção repete o último mês informado nos meses restantes. O sistema não arredonda o mínimo. A formalização do termo de compromisso deve ser confirmada na Receita Federal [VERIFICAR FONTE OFICIAL].</p></section>`}

/* ---------- eventos ---------- */
document.addEventListener('click',ev=>{const A=ev.target.closest?.('[data-act^=cprb]')?.dataset.act;if(!A)return;
 if(A==='cprbIr'){EMPSEL=(O().cprb||{}).emp||EMPSEL;SERO.sub='cprb';location.hash='regularizacao';render();return}
 if(A==='cprbNova'){EMPSEL='nova';render();return}
 if(A==='cprbDel'&&canW()){const id=EMPSEL,u=S.obras.filter(o=>(o.cprb||{}).emp===id);if(u.length){toast('Empresa vinculada a obra: '+u.map(o=>o.nome).join(', ')+'. Desfaça o vínculo antes.',true);return}if(!confirma2('ce'+id,'Excluir a empresa e o histórico de empregados?'))return;run(async()=>{const a=CPR.empresas;CPR.empresas=a.filter(e=>e.id!==id);try{await CPR.grava()}catch(e){CPR.empresas=a;throw e}EMPSEL=null},'Empresa excluída.')}});
document.addEventListener('change',ev=>{if(ev.target.id==='empSel'){EMPSEL=ev.target.value;render()}});
document.addEventListener('submit',ev=>{const f=ev.target,k=f.dataset.form;if(!/^cprb/.test(k||''))return;ev.preventDefault();if(Store.readonly)return;const d=formData(f);
 if(k==='cprbO'){const o=O(),old=o.cprb||{};
  try{const q=regraCEI(o.reg?.cnoData);
   if(d.regime&&d.via==='CNO'&&q!=='livre'&&d.regime!==q)throw new Error(`Pela data de cadastro da obra, o regime é obrigatoriamente ${q==='folha'?'o da folha de pagamento':'a CPRB'} (Lei nº 12.546/2011, art. 7º, § 9º).`);
   if(d.regime==='cprb'){if(!d.cnae)throw new Error('Informe o grupo da CNAE.');if(d.via==='CNO'&&!CNAE_CNO.includes(d.cnae))throw new Error('A opção por obra cabe aos grupos 412, 432, 433 e 439. Em infraestrutura, a opção é da empresa (IN RFB nº 2.053/2021, art. 18).');
    if(!d.comp)throw new Error('Informe a competência da opção.');if(d.comp>FIM_CPRB.slice(0,7))throw new Error('A CPRB termina em 31/12/2027.');
    const cad=(o.reg?.cnoData||'').slice(0,7);if(d.via==='CNO'&&cad&&d.comp<cad)throw new Error('A competência da opção é anterior ao cadastro da obra no CNO.');
    if(d.data&&d.data.slice(0,7)<d.comp)throw new Error('O pagamento ou a confissão é anterior à competência da opção.')}
  }catch(e){toast('Falha: '+e.message,true);return}
  if(old.regime&&d.regime!==old.regime&&!confirma2('cr'+o.id+d.regime,old.regime==='cprb'?'A opção pela CPRB é irretratável: até o encerramento da obra ou, se for da empresa, no ano-calendário. Altere só para corrigir erro de registro.':'A opção pela CPRB não retroage a competências já recolhidas sobre a folha (Solução de Consulta Cosit nº 96/2025).'))return;
  run(async()=>{o.cprb={...d};try{await saveMeta(o)}catch(e){o.cprb=old;throw e}},'Regime previdenciário salvo.')}
 if(k==='cprbE')run(async()=>{const ed=f.dataset.id,raiz=ed||String(d.raiz).toUpperCase().replace(/[^0-9A-Z]/g,'').slice(0,8);if(!/^[0-9A-Z]{8}$/.test(raiz))throw new Error('Informe ao menos as oito primeiras posições do CNPJ.');if(!ed&&CPR.empresas.some(e=>e.id===raiz))throw new Error('Empresa já cadastrada.');if(!d.nome.trim())throw new Error('Informe o nome da empresa.');
   const hist={};for(const[n,v]of Object.entries(d)){if(!n.startsWith('h_')||!String(v).trim())continue;const x=num(v);if(!Number.isInteger(x)||x<0||!/^[\d.]+$/.test(String(v).trim()))throw new Error('Quantidade de empregados inválida em '+br(n.slice(2))+'.');hist[n.slice(2)]=x}
   const a=CPR.empresas,n={id:raiz,nome:d.nome.trim(),desde:+d.desde,hist};CPR.empresas=[...a.filter(e=>e.id!==raiz),n].sort((x,y)=>x.nome.localeCompare(y.nome,'pt-BR'));try{await CPR.grava()}catch(e){CPR.empresas=a;throw e}EMPSEL=raiz},'Empregados salvos.')});
