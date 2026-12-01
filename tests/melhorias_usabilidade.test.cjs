const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const raiz = path.resolve(__dirname,'..');
const cache = new Map();
function carregar(arquivo) {
  const abs = path.resolve(raiz, arquivo);
  if(cache.has(abs))return cache.get(abs).exports;
  const mod={exports:{}}; cache.set(abs,mod);
  const codigo = ts.transpileModule(fs.readFileSync(abs,'utf8'),{ compilerOptions:{ module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022 } }).outputText;
  const resolver=(nome)=>nome.startsWith('.') ? carregar(path.relative(raiz,path.resolve(path.dirname(abs),nome+'.ts'))) : require(nome);
  vm.runInNewContext('(function(require,module,exports){ '+codigo+'\n})',{}, {filename:abs})(resolver,mod,mod.exports);
  return mod.exports;
}
const {calcularAvisosOperacionais} = carregar('services/avisosOperacionais.ts');
const {calcularIndicadores} = carregar('services/indicadoresOperacionais.ts');
const {feedback,observarFeedback} = carregar('services/feedbackUI.ts');
let aprovados=0;
function teste(titulo,fn){fn();aprovados++;console.log('✔',titulo)}
const hoje=new Date(2026,10,8,12,0,0);
const lotes=[
{id:'ar1',nome:'Arroz',categoria:'Grãos e cereais',categoriaGeral:'Alimentos',tipoQuantidade:'kg',quantidade:5,validade:'08/11/2026'},
{id:'ar2',nome:'Arroz',categoria:'Grãos e cereais',categoriaGeral:'Alimentos',tipoQuantidade:'kg',quantidade:6,validade:'13/11/2026'},
{id:'fe1',nome:'Feijão',categoria:'Grãos e cereais',categoriaGeral:'Alimentos',tipoQuantidade:'kg',quantidade:4,validade:'07/11/2026'},
{id:'ac1',nome:'Açúcar',categoria:'Grãos e cereais',categoriaGeral:'Alimentos',tipoQuantidade:'kg',quantidade:0,validade:'01/12/2026'},
{id:'le1',nome:'Leite',categoria:'Leites e derivados',categoriaGeral:'Alimentos',tipoQuantidade:'litros',quantidade:5,validade:'10/11/2026',situacaoLote:'descartado'},
];
const avisos=calcularAvisosOperacionais(lotes,hoje,2);
teste('Lote que vence hoje destacado',()=>assert.ok(avisos.some((a)=>a.categoria==='hoje'&&a.titulo.includes('Arroz'))));
teste('Não confunde vencido com a vencer',()=>assert.ok(avisos.some((a)=>a.categoria==='vencido'&&a.titulo.includes('Feijão'))));
teste('Lote descartado não gera alerta',()=>assert.ok(!avisos.some((a)=>a.titulo.includes('Leite'))));
teste('Duas doações pendentes resumidas para administrador',()=>assert.ok(avisos.some((a)=>a.categoria==='pendente'&&a.titulo.includes('2'))));
teste('Cozinheiro não recebe alerta de solicitação administrativa',()=>assert.ok(!calcularAvisosOperacionais(lotes,hoje).some((a)=>a.categoria==='pendente')));
teste('Produtos sem saldo geram aviso',()=>assert.ok(avisos.some((a)=>a.categoria==='zerado'&&a.titulo.includes('Açúcar'))));
teste('Ordenação avisa vencido antes de baixo',()=>assert.equal(avisos[0].categoria,'vencido'));
const registros=[
{tipo:'entrada',nomeProduto:'Arroz',quantidade:15,tipoQuantidade:'kg',data:'05/11/2026'},
{tipo:'saida',nomeProduto:'Arroz',quantidade:8,quantidadeCorrigida:7,tipoQuantidade:'kg',data:'06/11/2026'},
{tipo:'descarte',nomeProduto:'Feijão',quantidade:2,tipoQuantidade:'kg',data:'07/11/2026'},
{tipo:'descarte',nomeProduto:'Leite',quantidade:3,tipoQuantidade:'litros',data:'07/11/2026'},
{tipo:'descarte',nomeProduto:'Açúcar',quantidade:7,tipoQuantidade:'kg',data:'11/11/2026'},
{tipo:'descarte',nomeProduto:'Arroz',quantidade:1,tipoQuantidade:'kg',data:'30/10/2026'},
];
const metricas=calcularIndicadores(registros,2026,11);
teste('Ignora movimentação de outro mês',()=>assert.equal(metricas.totalRegistros,5));
teste('Corrige consumo sem duplicar a retirada',()=>assert.equal(metricas.grupos.find((g)=>g.unidade==='kg').consumos,7));
teste('Soma apenas descartes em kg',()=>assert.equal(metricas.grupos.find((g)=>g.unidade==='kg').descartes,9));
teste('Mantém litros separados de kg',()=>assert.equal(metricas.grupos.find((g)=>g.unidade==='litros').descartes,3));
teste('Não calcula taxa de desperdício sem dados',()=>assert.ok(!Object.hasOwn(metricas,'taxaDesperdicio')));
teste('Lista de descartes ordenada por unidade antes da quantidade',()=>assert.equal(metricas.maioresDescartes.map((g)=>g.unidade).join(','),'kg,kg,litros'));
let recibidas=[];const tirar=observarFeedback((m)=>recibidas.push(m));feedback.sucesso('Teste concluído');feedback.erro('Erro de rede');tirar();feedback.informar('Não deve ser recebido');
teste('Feedback de sucesso é enviado',()=>assert.equal(recibidas[0].tipo,'sucesso'));
teste('Feedback de erro é enviado',()=>assert.equal(recibidas[1].tipo,'erro'));
teste('Observador desligado não recebe novas mensagens',()=>assert.equal(recibidas.length,2));
const arquivos=['app/(tabs)/modo-cozinha.tsx','app/(tabs)/indicadores.tsx','app/(tabs)/avisos.tsx'];
teste('Três telas novas foram criadas',()=>assert.ok(arquivos.every((n)=>fs.existsSync(path.join(raiz,n)))));
const rotas=fs.readFileSync(path.join(raiz,'app/(tabs)/_layout.tsx'),'utf8');
teste('Menu da equipe: início do cozinheiro e seção privativa do administrador',()=>{
  assert.match(rotas,/ADMINISTRADOR E COZINHEIRO/);
  assert.match(rotas,/EXCLUSIVO DO ADMINISTRADOR/);
  assert.match(rotas,/ehAdministrador && secao/);
  assert.match(rotas,/name="modo-cozinha"[\s\S]{0,220}ocultarDoMenu/);
  assert.match(fs.readFileSync(path.join(raiz,'app/(tabs)/index.tsx'),'utf8'),/ModoCozinha comoInicio/);
});
teste('Root mantém diálogo e feedback sem misturar com IA',()=>{let s=fs.readFileSync(path.join(raiz,'app/_layout.tsx'),'utf8');assert.match(s,/<AlertaGlobal\s*\/>/);assert.match(s,/<FeedbackGlobal\s*\/>/);});
console.log(`\n${aprovados} testes novos aprovados.`);
