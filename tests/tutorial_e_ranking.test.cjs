const assert = require('node:assert/strict');
const fs=require('fs'), path=require('path'), os=require('os'), ts=require('typescript');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'bitstorage-manual-'));
for(const n of ['buscaInteligente','lotesEstoque','assistenteRanking','manualBitStorage']){
 const src=path.resolve(__dirname,'../services',n+'.ts');
 const r=ts.transpileModule(fs.readFileSync(src,'utf8'),{fileName:src,reportDiagnostics:true,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}});
 assert.equal(r.diagnostics.length,0, n);
 fs.writeFileSync(path.join(tmp,n+'.js'),r.outputText);
}
const {encontrarTutorial,formatarTutorial,manualParaIA}=require(path.join(tmp,'manualBitStorage.js'));
const {detectarRanking}=require(path.join(tmp,'assistenteRanking.js'));
let total=0;
function t(msg,fn){fn();total++;console.log('OK',msg)}
t('Como doar explica conta e verificação',()=>{const x=encontrarTutorial('Como posso fazer uma doação?','cozinheiro');assert.equal(x.id,'doar');assert.match(formatarTutorial(x),/Confirme o e-mail/)});
t('Como consumir informa FEFO',()=>{const x=encontrarTutorial('Como faço para utilizar arroz?','cozinheiro');assert.equal(x.id,'consumo');assert.match(formatarTutorial(x),/Registrar consumo/)});
t('Como inativar usuário apenas admin',()=>{assert.equal(encontrarTutorial('Como inativar um usuário?','cozinheiro'),null);assert.equal(encontrarTutorial('Como inativar um usuário?','administrador').id,'usuarios')});
t('Correções de consumo só admin',()=>{assert.equal(encontrarTutorial('Como corrigir um erro no consumo?','cozinheiro'),null);assert.equal(encontrarTutorial('Como corrigir um erro no consumo?','administrador').id,'historico')});
t('Como planejar refeição',()=>assert.equal(encontrarTutorial('Como planejar refeições da semana?','cozinheiro').id,'planejamento'));
t('Guia para cozinheiro não contém ações de admin',()=>assert.doesNotMatch(manualParaIA('cozinheiro'),/Usuários no menu administrativo/));
t('Top 2 ranking',()=>assert.equal(detectarRanking('Quais os top 2 produtos com maiores quantidades?').limite,2));
t('Não confunde validade com ranking',()=>assert.equal(detectarRanking('Qual o maior prazo de validade?'),null));
fs.rmSync(tmp,{recursive:true,force:true});console.log(`TOTAL: ${total}/${total}`);
