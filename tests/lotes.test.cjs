/* Regras de agrupamento por produto, validade e consumo FEFO. Sem Firebase real. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const raiz=path.resolve(__dirname,'..');
function carregar(nome,cache={}){
 const abs=path.resolve(raiz,nome);if(cache[abs])return cache[abs].exports;
 const modulo={exports:{}};cache[abs]=modulo;
 const js=ts.transpileModule(fs.readFileSync(abs,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const exigir=(n)=>n.startsWith('.')?carregar(path.relative(raiz,path.resolve(path.dirname(abs),n+'.ts')),cache):require(n);
 vm.runInNewContext('(function(require,module,exports){'+js+'\n})',{})(exigir,modulo,modulo.exports);return modulo.exports;
}
const l=carregar('services/lotesEstoque.ts');
const hoje=new Date(2026,9,25);
const arroz={nome:'Arroz branco',categoria:'Grãos e cereais',categoriaGeral:'Alimentos',tipoQuantidade:'kg'};
const lotes=[
{id:'b',...arroz,quantidade:6,validade:'10/11/2026'},
{id:'a',...arroz,nome:'Árroz branco',quantidade:5,validade:'02/11/2026'},
{id:'v',...arroz,quantidade:3,validade:'01/10/2026'},
{id:'s',...arroz,quantidade:2,validade:''},
{id:'d',...arroz,quantidade:0,validade:'01/10/2026',situacaoLote:'descartado'},
{id:'outro',...arroz,nome:'Arroz integral',quantidade:7,validade:'10/11/2026'},
{id:'outro2',...arroz,tipoQuantidade:'unidades',quantidade:3,validade:'10/11/2026'},
];
let casos=0;function teste(nome,fn){fn();casos++;console.log('✔',nome)}
teste('data inválida e inexistente não são aptas',()=>{assert.equal(l.diasAteVencer('31/02/2026',hoje),null);assert.equal(l.diasAteVencer('',hoje),null);});
teste('agrupa variações de acento sem unir produto ou unidade distintos',()=>{
const p=l.agruparProdutos(lotes,hoje);assert.equal(p.length,3);assert.equal(p.find(x=>x.nome==='Arroz branco').lotes.length,5);
});
teste('saldo soma somente lotes utilizáveis, separa vencido e sem validade',()=>{
const p=l.agruparProdutos(lotes,hoje).find(x=>x.nome==='Arroz branco');assert.equal(p.totalDisponivel,11);assert.equal(p.totalVencido,3);assert.equal(p.totalSemValidade,2);assert.equal(p.totalFisico,16);assert.equal(p.qtdLotesVencidos,1);
});
teste('FEFO retira 5 do primeiro e 2 do segundo',()=>{
const p=l.agruparProdutos(lotes,hoje).find(x=>x.nome==='Arroz branco');assert.equal(JSON.stringify(l.simularConsumoFEFO(p.lotes,7,hoje)),JSON.stringify([{loteId:'a',validade:'02/11/2026',quantidade:5},{loteId:'b',validade:'10/11/2026',quantidade:2}]));
});
teste('impede consumir acima do saldo apto',()=>assert.throws(()=>l.simularConsumoFEFO(lotes.slice(0,5),12,hoje),/insuficiente/));
teste('impede consumir lotes vencidos ou sem validade',()=>assert.throws(()=>l.simularConsumoFEFO([lotes[2],lotes[3]],1,hoje),/insuficiente/));
teste('descarte não reaparece como lote utilizável',()=>assert.equal(l.loteConsumivel(lotes[4],hoje),false));
teste('aviso de estoque baixo usa soma do produto',()=>{const p=l.agruparProdutos(lotes.slice(0,2),hoje)[0];assert.equal(l.estoqueBaixoAgrupado(p),false)});
console.log(`${casos} testes de lote aprovados.`);
