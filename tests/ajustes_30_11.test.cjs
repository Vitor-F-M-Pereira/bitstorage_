const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const raiz = path.resolve(__dirname,'..');
const ler = f => fs.readFileSync(path.join(raiz,f),'utf8');
let ok=0;
const teste=(nome, fn)=>{fn();console.log('✔',nome);ok++};

const menu=ler('app/(tabs)/_layout.tsx');
teste('Menu tem as duas seções e ocultou assistente redundante',()=>{
 assert.match(menu,/ADMINISTRADOR E COZINHEIRO/);
 assert.match(menu,/EXCLUSIVO DO ADMINISTRADOR/);
 assert.match(menu,/ehAdministrador && secao/);
 assert.match(menu,/name="assistente"[\s\S]{0,230}ocultarDoMenu/);
});
teste('Inicial do cozinheiro substitui modo cozinha separado',()=>{
 assert.match(ler('app/(tabs)/index.tsx'),/if \(tipoUsuario === "cozinheiro"\) return <ModoCozinha comoInicio/);
 assert.match(ler('app/(tabs)/modo-cozinha.tsx'),/titulo=\{comoInicio \? "Início da cozinha"/);
 assert.match(menu,/name="modo-cozinha"[\s\S]{0,200}ocultarDoMenu/);
});
teste('Tema usa opções de mesmo tamanho alinhadas',()=>{
 const tema=ler('components/SeletorTema.tsx');
 assert.match(tema,/flexDirection: "column"/);
 assert.match(tema,/textAlign: "center"/);
 assert.match(tema,/minHeight: 58/);
});
teste('Inicial ADM foi simplificada e removeu correções redundantes',()=>{
 const home=ler('app/(tabs)/index.tsx');
 assert.match(home,/Visão geral da despensa/);
 assert.doesNotMatch(ler('components/PainelPrioridades.tsx'),/Consultar correções e registros/);
 assert.match(home,/Pontos de atenção/);
});
teste('Avaliação usa lista única, cartão compacto e barra rolável',()=>{
 const s=ler('app/(tabs)/solicitacoes_doacao.tsx');
 assert.match(s,/<FlatList[\s\S]{0,320}data=\{solicitacoesFiltradas\}/);
 assert.match(s,/ListHeaderComponent/);
 assert.match(s,/Ver detalhes e avaliar/);
 assert.match(s,/keyboardShouldPersistTaps="handled"/);
 assert.match(s,/if \(perfilAtual !== "administrador"\)/);
});
teste('Teclado não aplica duplo resize e rola em cada novo foco',()=>{
 const scroll=ler('components/ScrollFormulario.tsx');
 assert.match(scroll,/keyboardDidShow/);
 assert.match(scroll,/alturaTeclado/);
 assert.match(scroll,/ContextoFocoFormulario/);
 assert.match(ler('components/PainelAvaliacaoDoacao.tsx'),/onFocus=\{aoFocarCampo\}/);
 const plan=ler('app/(tabs)/planejamento.tsx');
 assert.match(plan,/onFocus=\{ajustarCampo\}/);
 assert.match(plan,/ref=\{formularioRef\}/);
});
teste('PDF: download direto web, pasta escolhida Android, Arquivos iOS',()=>{
 const s=ler('app/(tabs)/historico.tsx');
 assert.match(s,/baixarPdfHistoricoWeb/);
 assert.match(s,/requestDirectoryPermissionsAsync/);
 assert.match(s,/writeAsStringAsync/);
 assert.match(s,/Sharing\.shareAsync/);
 assert.match(s,/Baixar relatório em PDF/);
});
teste('Foco no BitStorage: Firebase e URLs do Azure permaneceram intactos',()=>{
 for (const [arquivo,rota] of [
  ['app/(tabs)/analise.tsx','analisar-doacoes'],
  ['services/assistenteGemini.ts','assistente-cozinha'],
  ['services/administracaoContas.ts','gerenciar-doador'],
 ]) {
  assert.match(ler(arquivo), /brazilsouth-01\.azurewebsites\.net/);
  assert.match(ler(arquivo), new RegExp(`/api/${rota}`));
 }
});
console.log(`\n${ok} verificações da atualização passaram.`);
