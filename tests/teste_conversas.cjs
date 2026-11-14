const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const ts = require('typescript');
const pastaOrigem = path.resolve(__dirname, '..');
const pastaBase = process.argv[2] || pastaOrigem;
const pastaTemp = fs.mkdtempSync(path.join(os.tmpdir(), 'bitstorage-chat-'));
function transpile(src,dest) {
 const r=ts.transpileModule(fs.readFileSync(src,'utf8'), {fileName:src,reportDiagnostics:true,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}});
 assert.equal(r.diagnostics.length,0,`${src} syntax`);
 fs.writeFileSync(path.join(pastaTemp,dest),r.outputText);
}
transpile(path.join(pastaBase,'services/buscaInteligente.ts'),'buscaInteligente.js');
transpile(path.join(pastaBase,'services/lotesEstoque.ts'),'lotesEstoque.js');
transpile(path.join(pastaOrigem,'services/assistenteRanking.ts'),'assistenteRanking.js');
transpile(path.join(pastaOrigem,'services/assistenteConversacional.ts'),'assistenteConversacional.js');
const {responderNaturalmenteSemIA,localizarProdutos}=require(path.join(pastaTemp,'assistenteConversacional.js'));
const {agruparProdutos}=require(path.join(pastaTemp,'lotesEstoque.js'));
const {detectarRanking, responderRanking}=require(path.join(pastaTemp,'assistenteRanking.js'));
const hoje=new Date(2026,10,1);
const lotes=[
 {id:'a',nome:'Arroz branco',categoria:'Grãos e cereais',tipoQuantidade:'kg',quantidade:5,validade:'02/11/2026'},
 {id:'b',nome:'Arroz branco',categoria:'Grãos e cereais',tipoQuantidade:'kg',quantidade:6,validade:'10/11/2026'},
 {id:'c',nome:'Arroz integral',categoria:'Grãos e cereais',tipoQuantidade:'kg',quantidade:3,validade:'20/11/2026'},
 {id:'d',nome:'Arroz branco',categoria:'Grãos e cereais',tipoQuantidade:'kg',quantidade:4,validade:'01/10/2026'},
 {id:'e',nome:'Carne moída',categoria:'Carnes e proteínas',tipoQuantidade:'kg',quantidade:2,validade:'09/11/2026'},
 {id:'f',nome:'Sal',categoria:'Outros',tipoQuantidade:'kg',quantidade:1,validade:'31/12/2026'},
 {id:'g',nome:'Salada pronta',categoria:'Hortifruti',tipoQuantidade:'kg',quantidade:2,validade:'05/11/2026'},
];
function q(pergunta,ctx={}){return responderNaturalmenteSemIA(pergunta,lotes,[],hoje,ctx).texto}
let total=0;
function teste(titulo,func){ try{func();total++;console.log('OK',titulo)}catch(e){console.error('FAIL',titulo);throw e} }
teste('Pergunta com saudação consulta arroz',()=>assert.match(q('Oi, quero saber quantos quilos temos de arroz branco'),/11 kg/));
teste('Não responde texto de apresentação como resposta',()=>assert.doesNotMatch(q('Oi, quantos quilos de arroz temos?'),/Pode perguntar naturalmente/));
teste('Pergunta sobre como está estoque de arroz consulta dados, não navegação',()=>assert.match(q('Quero saber como está o nosso estoque de arroz'),/Arroz branco/));
teste('Quantidade por produto preserva valores próprios',()=>assert.match(q('Quantos kilos de arroz e de carne temos?'),/Carne moída: 2 kg/));
teste('Arroz integral não se mistura com branco',()=>{const r=q('Quanto arroz integral temos?');assert.match(r,/3 kg/);assert.doesNotMatch(r,/Arroz branco/)});
teste('Lote vencido não soma no saldo disponível',()=>{const r=q('Quanto arroz branco temos?');assert.match(r,/11 kg disponíveis/);assert.match(r,/4 kg vencidos/)});
teste('Saudação simples recebe resposta amigável',()=>assert.match(q('Oi, tudo bem?'),/Oi! Tudo bem/));
teste('Pergunta social não recebe lista scriptada',()=>assert.match(q('Oi como você está hoje?'),/Tudo certo/));
teste('Referência lá não vira produto',()=>{const r=q('Quantos quilos temos lá?',{produto:'Arroz branco',produtos:['Arroz branco']});assert.match(r,/11 kg/);assert.doesNotMatch(r,/produto chamado/)});
teste('Sem contexto lá pede esclarecimento',()=>assert.doesNotMatch(q('Quantos quilos temos lá?'),/produto chamado/));
teste('Continuação fala sobre lote do arroz',()=>assert.match(q('E qual desses lotes vence primeiro?',{produto:'Arroz branco',produtos:['Arroz branco']}),/02\/11\/2026/));
teste('Quando contexto contém dois tipos, ambos são lembrados',()=>{const r=q('E qual deles vence primeiro?',{produtos:['Arroz branco','Arroz integral']});assert.match(r,/Arroz branco/)});
teste('Onde registra consumo recebe navegação',()=>{const r=responderNaturalmenteSemIA('Onde registro um consumo?',lotes,[],hoje);assert.equal(r.rota,'/(tabs)/estoque');assert.match(r.texto,/registrar/i)});
teste('Como está o estoque geral NÃO recebe navegação',()=>assert.match(q('Como está nosso estoque?'),/tipos de produto/));
teste('Sal não vira salada',()=>{const r=q('Tem sal?');assert.match(r,/Sal: 1 kg/);assert.doesNotMatch(r,/Salada pronta/)});
teste('Não recomendar vencidos para consumo',()=>assert.match(q('Quais lotes vencidos temos?'),/não devem ser utilizados/));
teste('Separar lotes no detalhe do arroz',()=>{const r=q('Quais são os lotes de arroz branco?');assert.match(r,/02\/11\/2026/);assert.match(r,/10\/11\/2026/)});
teste('Não confundir produto sem especificação e uma orientação',()=>assert.match(q('Temos carne moída?'),/2 kg/));
teste('Agradecimento respondido com naturalidade',()=>assert.match(q('Obrigada pela ajuda!'),/Por nada/));
teste('Erros simples em nome longo',()=>assert.match(q('Temos carme moída?'),/Carne moída/));
teste('Não inventar total de quilos misturando unidades',()=>assert.match(q('Como está nossa despensa?'),/tipos de produto/));
teste('Produto não cadastrado não inventa quantidade',()=>assert.doesNotMatch(q('Temos chocolate?'),/Chocolate: \d+ kg/));
teste('Primeiro lote por validade',()=>assert.match(q('Qual arroz vence primeiro?'),/02\/11\/2026/));
teste('Busca por nome real garante referência',()=>{const p=localizarProdutos('Oi, como está nosso estoque de arroz?',agruparProdutos(lotes,hoje));assert.ok(p.some(x=>x.nome==='Arroz branco'))});
teste('Maiores quantidades: retorna ranking limitado, não lista completa',()=>{
  const r=q('Quais os produtos com as maiores quantidades no estoque?');
  assert.match(r,/maiores saldos/i); assert.match(r,/Arroz branco/); assert.doesNotMatch(r,/todos os produtos disponíveis/i);
});
teste('Menores quantidades: ordena saldos por unidade',()=>{
  const r=q('Quais os produtos com as menores quantidades no estoque?');
  assert.match(r,/menores saldos/i); assert.match(r,/Sal: 1 kg/);
});
teste('Maiores E menores são ambos interpretados',()=>{
  const r=q('Quais os produtos com menores e maiores quantidades?');
  assert.match(r,/Maiores:/); assert.match(r,/Menores:/);
});
teste('Quantidades não misturam kg com unidades',()=>{
  const p=agruparProdutos([...lotes,{id:'z',nome:'Sabão',categoria:'Limpeza',tipoQuantidade:'unidades',quantidade:50,validade:'30/11/2026'}],hoje);
  const r=responderRanking('Quais os produtos com maiores quantidades?',p);
  assert.match(r,/Em kg/); assert.match(r,/Em unidades/); assert.match(r,/não faz sentido comparar/i);
});
teste('Não confundir vencimento com ranking de quantidade',()=>{
  assert.equal(detectarRanking('Qual lote com maior prazo de validade?'),null);
});
teste('Ranking não usa lotes vencidos',()=>{
  const p=agruparProdutos(lotes,hoje);
  const r=responderRanking('Quais têm as maiores quantidades no estoque?',p);
  assert.match(r,/Arroz branco: 11 kg/); assert.doesNotMatch(r,/Arroz branco: 15 kg/);
});
fs.rmSync(pastaTemp,{recursive:true,force:true});
console.log(`TOTAL: ${total}/${total} testes aprovados`);
