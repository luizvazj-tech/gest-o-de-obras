# Mallora — Gestão de Obras (padrão Caixa) com simulador SERO

Página única, publicada como site estático (comando de build: `echo ok`; diretório de publicação: `./`).

- Montagem: `python3 src/build.py`
- Teste do motor SERO: `node tests/sero.test.js`
- Teste do apontamento semanal (requer playwright): `node tests/semana.test.js`
- Teste do BDI, do financeiro, das retenções e dos empreiteiros (requer playwright): `node tests/financeiro.test.js`
- Teste da opção pela CPRB, da média de empregados e da retenção desde 2028 (requer playwright): `node tests/cprb.test.js`
- Teste da composição do BDI por obra, do memorial, do BDI reduzido, dos cenários por regime, divisão do custo e RET e da transição até 2033 (requer playwright): `node tests/bdi.test.js`
- Teste da importação da PLS, do Excel dos relatórios, das validações e da restauração de backup (requer playwright): `node tests/integridade.test.js`
- Teste da semana que cruza o mês, da conta vinculada ao pedido, da operação desfeita em falha de gravação, das dispensas de retenção e dos avisos de CND e CBS (requer playwright): `node tests/vinculos.test.js`
- Teste das configurações: grupos e vínculos, listas, parâmetros, versões e backup (requer playwright): `node tests/config.test.js`
- Configurações: `src/cfg.js` (listas e parâmetros gravados em `config/sistema`). A cada publicação, incluir a versão no início de `src/versoes.js`.
- Leitura e geração de planilhas: `vendor/xlsx.full.min.js` (SheetJS 0.20.3, Apache 2.0; original com SHA-384 `EnyY0/GSHQGSxSgMwaIPzSESbqoOLSexfnSMN2AP+39Ckmn92stwABZynq1JyzdT`; aqui, só os caracteres de controle foram escritos como `\xNN`, SHA-384 `iVlAUBeEGtEoU9WOptZ9427R4E4hrSIhlf+GjSnSPSQ+Nq/aujyP0JyEzBpY2SPF`). Publicar a pasta `vendor` com a página.
- Identidade visual: variáveis no início de `src/shell.html` (cores, fonte Public Sans, botões), no padrão do Simulador de Financiamento Imobiliário, com a marca Mallora; as do SERO ficam em `src/gen_sero.py`.
- Atualização do VAU ou do motor: substituir `src/sero.html` e montar novamente.
- Os dados ficam somente no navegador de quem usa (IndexedDB). Fazer backup em "Importar e backup".
- Não incluir neste repositório planilhas, backups ou dados de clientes.
