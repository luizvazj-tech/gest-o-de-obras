# Gera o módulo SERO a partir do simulador original, sem alterar motor nem dados.
import re
def gerar(src):
    s=open(src,encoding='utf-8').read()
    css=re.search(r'<style>(.*?)</style>',s,re.S).group(1)
    engine,data,ui=re.findall(r'<script>(.*?)</script>',s,re.S)
    body=re.sub(r'<script>.*?</script>','',s[s.index('<body>')+6:s.rindex('</body>')],flags=re.S)
    def sub(t,old,new,n=1):
        c=t.count(old)
        assert (c==n if n else c>0),(old,c)
        return t.replace(old,new)
    scss=sub(css,':root{',':host{display:block;color-scheme:light;')
    scss=sub(scss,'\nbody{','\n.sbody{')
    ui=sub(ui,'document.getElementById(','D.getElementById(',0)
    ui=sub(ui,'document.querySelectorAll(','D.querySelectorAll(',0)
    ui=sub(ui,'document.addEventListener(','D.addEventListener(',3)
    ui=sub(ui,'document.title=','HOST.titulo=')
    ui,n=re.subn(r"function lsGet\(k\)\{[^\n]*\nfunction lsSet\(k,v\)\{[^\n]*\n","function lsGet(k){ storeOK=HOST.ok(); return HOST.get(k); }\nfunction lsSet(k,v){ HOST.set(k,v); }\n",ui); assert n==1
    ui,n=re.subn(r"function download\(name,txt,type\)\{[^\n]*\n","function download(name,txt,type){ HOST.baixar(name,txt); }\n",ui); assert n==1
    ui,n=re.subn(r"function printPane\(id\)\{[^\n]*\n","function printPane(id){ HOST.imprimir(id,D.getElementById(id)); }\n",ui); assert n==1
    api=("HOST.api={nova:function(pre){ S=newSim('predial'); S.obraId=pre.obraId; S.nome=pre.nome; S.cno=pre.cno||''; Object.assign(S.resp,pre.resp||{}); Object.assign(S.end,pre.end||{}); Object.assign(S.datas,pre.datas||{}); Object.assign(S.opts,pre.opts||{}); if(pre.principal) Object.assign(S.principais[0],pre.principal); goTab('sim'); },"
         "abrir:function(id){ openSim(id); }, recarrega:function(){ try{ tables.custom=JSON.parse(lsGet(VAUC_KEY)||'{}')||{}; }catch(e){ tables.custom={}; } applyBrand(); goTab(curTab); }, calcular:function(s){ return E.calcular(s,tables); }};\n")
    ui=ui.replace('#0b3d91','#0B3C74')
    ui,n=re.subn(r"(BR_DEF\s*=\s*\{[^}]*?\bnome\s*:\s*)(''|\"\")",r"\1'Mallora'",ui); assert n==1,'marca SERO'
    i=ui.rindex('})();'); ui=ui[:i]+api+ui[i:]
    ui=sub(ui,'Fica gravado neste navegador.','',0) if 'Fica gravado neste navegador.' in ui else ui
    body=sub(body,'Fica gravado neste navegador. Para distribuir o arquivo já personalizado, abra, personalize e salve a página (Ctrl+S) ou me peça a versão final.','Fica gravado nos dados deste sistema de gestão.')
    body=sub(body,'Simulações salvas neste navegador','Simulações salvas no sistema')
    body,n=re.subn(r'As simulações ficam gravadas no armazenamento local deste navegador/computador\.[^<]*','As simulações ficam gravadas nos dados do sistema de gestão. Use “Exportar” para cópia de segurança e “Importar JSON” para trazer simulações do simulador avulso.',body); assert n==1
    body=body.replace('Imprimir / PDF','Baixar para PDF').replace('Imprimir / Salvar como PDF','Baixar para imprimir / PDF').replace('Use “Salvar como PDF” na janela de impressão. Layout A4 retrato.','Abra o arquivo baixado, imprima e escolha “Salvar como PDF”. Layout A4 retrato.')
    # cores do Simulador de Financiamento Imobiliário (as mesmas de src/shell.html)
    cores={'#0b3d91':'#0B3C74','#1d5fbf':'#1E6FB8','#174f9f':'#0A2F5C','#e8f0fc':'#E8EEF6','#9cc0f5':'#6DB2F0','#eef1f5':'#F4F6F9','#f1f3f6':'#EEF2F7','#cfd6e0':'#E1E7EF','#1b2430':'#0E1E33','#5b6778':'#55657B','#e1e6ee':'#E1E7EF','#c9d0d8':'#C5D0DE','#12703a':'#17744C','#b3261e':'#B3321F','#fff7e0':'#FBF3DC'}
    def pinta(t):
        for a,b in cores.items():t=t.replace(a,b)
        return t
    css,scss,body=pinta(css),pinta(scss),pinta(body)
    marca='''
body,.sbody{font:14.5px/1.55 "Public Sans",Arial,sans-serif}#relatorio{font-family:Arial,Helvetica,sans-serif}
header.top{background:linear-gradient(180deg,#0A2F5C,#082648);border-bottom:3px solid #C9A227;padding:18px 24px;border-radius:15px 15px 0 0}header.top h1{font-size:20px;font-weight:800;letter-spacing:-.02em}
.btn{border-radius:9px;padding:8px 14px;font:inherit;font-size:13.5px;font-weight:600;border-color:#0B3C74}.btn.pri{background:#0B3C74}.btn.pri:hover{background:#0A2F5C}.btn.sm{padding:4px 10px;font-size:12.5px}
.top .btn{background:transparent;color:#fff;border-color:rgba(255,255,255,.35);border-radius:999px}.top .btn:hover{background:rgba(255,255,255,.12)}
nav.tabs{gap:4px;padding:8px 24px}nav.tabs button{font:inherit;font-size:13px;font-weight:600;padding:8px 12px;border:0;border-radius:9px}nav.tabs button:hover{background:#EEF2F7}nav.tabs button.on{background:#0B3C74;color:#fff;font-weight:600}
main{max-width:none;padding:20px 24px}.card{border-radius:16px;box-shadow:0 1px 2px rgba(14,30,51,.04),0 8px 24px -10px rgba(14,30,51,.14)}.card>h2{background:none;color:inherit;border-radius:16px 16px 0 0;padding:16px 20px 12px;font-size:16px;letter-spacing:-.02em}.card .bd{padding:16px 20px}
label.f{font-size:13px;font-weight:500}input[type=text],input[type=date],select,textarea{border-radius:9px;padding:8px 12px;min-height:40px;font-weight:400;color:#0E1E33}input:focus,select:focus,textarea:focus{outline:none;border-color:#1E6FB8;box-shadow:0 0 0 4px rgba(30,111,184,.18)}
table.dt th,.mt th{font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:#55657B}table.dt input,table.dt select{min-height:34px;padding:5px 8px}
.hero{background:radial-gradient(900px 300px at 85% -40%,rgba(30,111,184,.55),transparent 60%),linear-gradient(180deg,#0A2F5C,#082648);border-radius:16px;padding:22px 24px}.hero h2{font-size:22px;letter-spacing:-.02em}.hero .btn{background:transparent;color:#fff;border-color:rgba(255,255,255,.35)}.hero .btn:hover{background:rgba(255,255,255,.12)}.hero .btn.pri,.hero .btn.pri:hover{background:#C9A227;border-color:#C9A227;color:#1E1600}
.aviso,.wrn,.err,.okb{border:0;border-left:4px solid #C9A227;border-radius:9px;padding:12px 16px}.err{border-color:#B3321F;background:#FBE3DE}.okb{border-color:#17744C;background:#DDF3E8}
.cta{border:1px solid #E1E7EF;border-left:4px solid #C9A227;border-radius:16px}.sum{border-color:#E1E7EF;border-radius:12px 12px 0 0}.toast{background:#0E1E33;border-left:5px solid #C9A227}
#tab-salvas .bd{overflow-x:auto}
@media(max-width:700px){header.top,nav.tabs,main{padding-left:16px;padding-right:16px}.grid .w2,.grid .w3{grid-column:1/-1}}
@media print{.card,.cta{box-shadow:none}main{padding:0}}
'''
    css+=marca;scss+=marca
    tpl='<template id="seroTpl"><style>'+scss+'</style><div class="sbody">'+body+'</div></template>'
    js=('<script>'+engine+'</script>\n<script>'+data+'</script>\n<script>\nconst SERO_CSS='+repr_js(css)+';\nfunction mountSero(D,HOST){\n'+ui+'\n}\n</script>')
    return tpl,js
def repr_js(t):
    import json
    return json.dumps(t,ensure_ascii=False).replace('</','<\\/')
