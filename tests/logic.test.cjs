/* Testes puros sem Firestore. Execute: node tests/logic.test.cjs */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const ts = require('typescript');
const raiz = path.resolve(__dirname, '..');
function importarTs(nome, cache={}) {
  const abs = path.resolve(raiz, nome);
  if (cache[abs]) return cache[abs].exports;
  const modulo = { exports: {} };cache[abs]=modulo;
  const fonte = fs.readFileSync(abs,'utf8');
  const js = ts.transpileModule(fonte,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
  function localRequire(mod){return mod.startsWith('.') ? importarTs(path.relative(raiz,path.resolve(path.dirname(abs),mod+'.ts')),cache): require(mod)}
  vm.runInNewContext('(function(require, module, exports) { '+js+'\n})', {}, {filename: abs})(localRequire,modulo,modulo.exports);
  return modulo.exports;
}
let casos = 0;
function teste(nome, fn) { try { fn(); console.log('✔',nome); casos++; } catch(e){console.error('✘',nome);throw e;} }
const busca = importarTs('services/buscaInteligente.ts');
const plano = importarTs('services/planejamentoUtils.ts');
teste('remove acentos e caixa da busca',()=>assert.equal(busca.normalizarBusca(' ÁçÚcAr '),'acucar'));
teste('encontra erro pequeno de digitação',()=>assert.ok(busca.pontuacaoBusca('arraoz',['Arroz branco'])>0));
teste('busca em ordem diferente de palavras',()=>assert.ok(busca.pontuacaoBusca('branco arroz',['Arroz branco'])>0));
teste('não confunde palavras diferentes',()=>assert.equal(busca.pontuacaoBusca('banana',['arroz branco']),0));
teste('consulta vazia mostra todos',()=>assert.equal(busca.buscarOrdenado([{nome:'a'},{nome:'b'}],'',i=>[i.nome]).length,2));
teste('ordena correspondência exata primeiro',()=>assert.equal(busca.buscarOrdenado([{nome:'Arroz branco'},{nome:'Arroz'}],'Arroz',i=>[i.nome])[0].nome,'Arroz'));
teste('segunda-feira calcula a semana corretamente',()=>assert.equal(plano.dataISOlocal(plano.segundaDaSemana(new Date(2026,9,25))),'2026-10-19'));
teste('parser lê ingrediente com quantidade',()=>assert.equal(plano.analisarIngredientes('Arroz;2;kg\nFeijão')[0].quantidade,2));
teste('parser aceita item sem quantidade',()=>assert.equal(plano.analisarIngredientes('Cenoura')[0].quantidade,null));
teste('soma lotes da mesma unidade',()=>assert.equal(plano.verificarIngrediente({nome:'Arroz',quantidade:4,unidade:'kg'},[{nome:'Arroz',quantidade:1,tipoQuantidade:'kg',validade:'01/01/2099'},{nome:'Arroz',quantidade:3,tipoQuantidade:'kg',validade:'01/01/2099'}]).estado,'disponivel'));
teste('insuficiência não é ausência',()=>assert.equal(plano.verificarIngrediente({nome:'Arroz',quantidade:5,unidade:'kg'},[{nome:'Arroz',quantidade:2,tipoQuantidade:'kg',validade:'01/01/2099'}]).estado,'insuficiente'));
teste('não soma unidades incompatíveis',()=>assert.equal(plano.verificarIngrediente({nome:'Leite',quantidade:1,unidade:'kg'},[{nome:'Leite',quantidade:2,tipoQuantidade:'litros',validade:'01/01/2099'}]).estado,'conferir'));
teste('não mostra como disponível lote vencido',()=>assert.equal(plano.verificarIngrediente({nome:'Arroz',quantidade:1,unidade:'kg'},[{nome:'Arroz',quantidade:2,tipoQuantidade:'kg',validade:'01/01/2020'}]).estado,'ausente'));
teste('validade não informada exige conferência',()=>assert.equal(plano.verificarIngrediente({nome:'Arroz',quantidade:1,unidade:'kg'},[{nome:'Arroz',quantidade:2,tipoQuantidade:'kg'}]).estado,'conferir'));
teste('quantidade sem unidade precisa conferência',()=>assert.equal(plano.verificarIngrediente({nome:'Arroz',quantidade:1,unidade:''},[{nome:'Arroz',quantidade:2,tipoQuantidade:'kg',validade:'01/01/2099'}]).estado,'conferir'));
console.log(`\n${casos} testes aprovados.`);
