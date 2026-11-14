/* Transações Firestore simuladas: nenhum documento real é alterado. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const dir=path.resolve(__dirname,'..'),db={};let seq=0;
const d0=new Date();function data(d){const v=new Date(d);return String(v.getDate()).padStart(2,'0')+'/'+String(v.getMonth()+1).padStart(2,'0')+'/'+v.getFullYear()}
const futura=(dias)=>{const v=new Date(d0);v.setDate(v.getDate()+dias);return data(v)};
const vencida=futura(-8),p1=futura(2),p2=futura(10);
const produto={nome:'Arroz',categoria:'Grãos e cereais',categoriaGeral:'Alimentos',tipoQuantidade:'kg'};
db['alimentos/a']={...produto,quantidade:5,validade:p1};
db['alimentos/b']={...produto,quantidade:6,validade:p2};
db['alimentos/v']={...produto,quantidade:3,validade:vencida};
db['usuarios/admin']={nome:'Admin',tipoUsuario:'administrador',ativo:true};
const refs={};
const sdk={collection:(_,nome)=>({path:nome}),doc:(ref,a,b)=>({path:typeof b==='string'?`${a}/${b}`:typeof a==='string'?`${ref.path}/${a}`:`${ref.path}/new${++seq}`, id:b||a||`new${seq}`}),serverTimestamp:()=>({servidor:true}),runTransaction:async(_,cb)=>{
const pend=[];
const snap=(r)=>({id:r.path.split('/').at(-1),exists:()=>Object.hasOwn(db,r.path),data:()=>db[r.path]});
const tx={get:async(r)=>snap(r),update:(r,campos)=>pend.push(['update',r.path,campos]),set:(r,campos)=>pend.push(['set',r.path,campos])};
const result=await cb(tx);for(const [tipo,chave,campos] of pend)db[chave]=tipo==='set'?campos:{...db[chave],...campos};return result;
}};
const cache={};function importar(file){if(cache[file])return cache[file].exports;let mod={exports:{}};cache[file]=mod;const js=ts.transpileModule(fs.readFileSync(path.join(dir,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;const requireMock=n=>n==='firebase/firestore'?sdk:n==='./firebaseConfig'?{db:{path:''}}:n.startsWith('.')?importar(path.join('services',n.slice(2)+'.ts')):require(n);vm.runInNewContext('(function(require,module,exports){'+js+'\n})',{})(requireMock,mod,mod.exports);return mod.exports}
const service=importar('services/movimentacaoLotes.ts'),lot=importar('services/lotesEstoque.ts'),admin={uid:'admin',email:'a@a.test'};
(async()=>{
let casos=0;
async function teste(nome,fn){await fn();casos++;console.log('✔',nome)}
await teste('consumo FEFO transacional distribui e grava registros',async()=>{
const usados=await service.consumirProdutoFEFO({idsLotes:['a','b','v'],chave:lot.chaveDeProduto(db['alimentos/a']),quantidade:7,usuario:admin,tipoUsuario:'administrador'});
assert.equal(usados.length,2);assert.equal(db['alimentos/a'].quantidade,0);assert.equal(db['alimentos/b'].quantidade,4);assert.equal(db['alimentos/v'].quantidade,3);
assert.equal(Object.entries(db).filter(([k,v])=>k.startsWith('movimentacoes/')&&v.tipo==='saida').length,2);
});
await teste('rejeita consumo acima do saldo sem gravação parcial',async()=>{await assert.rejects(()=>service.consumirProdutoFEFO({idsLotes:['a','b','v'],chave:lot.chaveDeProduto(db['alimentos/a']),quantidade:9,usuario:admin,tipoUsuario:'administrador'}),/insuficiente/);assert.equal(db['alimentos/b'].quantidade,4)});
await teste('não descarta lote ainda válido',async()=>await assert.rejects(()=>service.descartarLoteVencido({loteId:'b',usuario:admin,tipoUsuario:'administrador',justificativa:'Está vencido'}),/exclusivo/));
await teste('descarta somente lote vencido e registra movimento',async()=>{await service.descartarLoteVencido({loteId:'v',usuario:admin,tipoUsuario:'administrador',justificativa:'Vencimento constatado'});assert.equal(db['alimentos/v'].quantidade,0);assert.equal(db['alimentos/v'].situacaoLote,'descartado');assert.equal(Object.values(db).filter(v=>v.tipo==='descarte').length,1)});
const saida=Object.entries(db).find(([k,v])=>v.tipo==='saida'&&v.produtoId==='b')[0].split('/').at(-1);
await teste('corrige saída selecionada com trilha e saldo do lote',async()=>{await service.corrigirSaida({movimentoId:saida,quantidadeCorreta:1,justificativa:'Conferência de consumo',usuario:admin});assert.equal(db['alimentos/b'].quantidade,5);assert.equal(db[`movimentacoes/${saida}`].quantidadeCorrigida,1);assert.equal(Object.values(db).filter(v=>v.tipo==='correcao_saida').length,1)});
await teste('não permite corrigir a mesma quantidade duas vezes',async()=>await assert.rejects(()=>service.corrigirSaida({movimentoId:saida,quantidadeCorreta:1,justificativa:'Conferência de consumo',usuario:admin}),/já está correta/));
await teste('não permite correção que geraria saldo negativo',async()=>await assert.rejects(()=>service.corrigirSaida({movimentoId:saida,quantidadeCorreta:99,justificativa:'Conferência de consumo',usuario:admin}),/retiraria mais/));
await teste('bloqueia correção sem perfil de administrador',async()=>{db['usuarios/admin'].tipoUsuario='cozinheiro';await assert.rejects(()=>service.corrigirSaida({movimentoId:saida,quantidadeCorreta:0,justificativa:'Conferência de consumo',usuario:admin}),/Somente administradores/)});
console.log(`${casos} testes simulados de transações aprovados.`)
})().catch(e=>{console.error(e);process.exitCode=1});
