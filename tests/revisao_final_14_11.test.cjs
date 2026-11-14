const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const raiz = path.resolve(__dirname, '..');
const ler = (p) => fs.readFileSync(path.join(raiz, p), 'utf8');
let passou = 0;
const teste = (nome, fn) => { fn(); passou += 1; console.log('✔', nome); };

teste('Alertas foi removido do menu e os links antigos redirecionam à Central de avisos', () => {
  const drawer = ler('app/(tabs)/_layout.tsx');
  assert.match(drawer, /name="avisos"/);
  assert.doesNotMatch(drawer, /name="alertas"[\s\S]{0,120}drawerLabel:\s*"Alertas"/);
  assert.match(ler('app/(tabs)/alertas.tsx'), /Redirect href="\/avisos"/);
  for (const f of ['app/(tabs)/index.tsx','app/(tabs)/modo-cozinha.tsx','services/assistenteGemini.ts','components/PainelPrioridades.tsx']) {
    assert.doesNotMatch(ler(f), /"\/(?:\(tabs\)\/)?alertas"/, f);
  }
});
teste('Filtros rápidos usam a mesma lista suspensa que a tela de doações', () => {
  assert.match(ler('components/FiltrosRapidos.tsx'), /<CampoSelecao/);
  assert.match(ler('app/(tabs)/solicitacoes_doacao.tsx'), /<FiltrosRapidos[\s\S]{0,150}Filtrar por status/);
  assert.match(ler('app/(tabs)/usuarios.tsx'), /<FiltrosRapidos[\s\S]{0,150}Filtrar usuários/);
  assert.match(ler('app/(tabs)/doacoes.tsx'), /<CampoSelecao[\s\S]{0,130}label="Filtrar lista"/);
});
teste('O formulário de validade usa campo e botão em linhas separadas, sem edição/corte da foto', () => {
  const src = ler('app/(tabs)/cadastro.tsx');
  const trecho = src.slice(src.indexOf('<Text style={styles.label}>Validade</Text>'), src.indexOf('label="Prioridade para doação"'));
  assert.match(trecho, /<CampoTexto/);
  assert.match(trecho, /Ler validade pela câmera/);
  assert.doesNotMatch(trecho, /flexDirection:\s*"row"\s*,?\s*gap:\s*10/);
  assert.match(ler('components/LeitorValidade.tsx'), /allowsEditing:\s*false/);
  assert.match(ler('components/CampoTexto.tsx'), /flex:\s*plano\.flex/);
});
teste('Modo Cozinha tem ação principal, resumo e atalhos adaptáveis', () => {
  const src=ler('app/(tabs)/modo-cozinha.tsx');
  assert.match(src,/Bom trabalho na cozinha!/);
  assert.match(src,/Registrar consumo/);
  assert.match(src,/Resumo da despensa/);
  assert.match(src,/useWindowDimensions/);
});
teste('Teclado: modo resize, campo em foco, rolagem guiada e área segura', () => {
  assert.equal(JSON.parse(ler('app.json')).expo.android.softwareKeyboardLayoutMode,'resize');
  const campo=ler('components/ScrollFormulario.tsx');
  assert.match(campo,/keyboardDidShow/);
  assert.match(campo,/scrollResponderScrollNativeHandleToKeyboard/);
  assert.match(ler('app/_layout.tsx'),/SafeAreaView/);
  for (const nome of ['app/login.tsx','app/entrar-doador.tsx','app/doador/doar.tsx','app/doador/perfil.tsx',
    'app/(tabs)/cadastro.tsx','app/(tabs)/estoque.tsx','app/(tabs)/historico.tsx','app/(tabs)/usuarios.tsx',
    'app/(tabs)/planejamento.tsx','app/(tabs)/solicitacoes_doacao.tsx']) {
      assert.match(ler(nome), /<ScrollFormulario/, nome);
  }
});
teste('A antiga rota pública sem autenticação não está presente', () => {
  assert.equal(fs.existsSync(path.join(raiz,'app/quero-doar.tsx')),false);
});
teste('Os três endpoints usam a nova hospedagem em Brazil South', () => {
  for (const [arquivo, rota] of [
    ['app/(tabs)/analise.tsx','analisar-doacoes'],
    ['services/assistenteGemini.ts','assistente-cozinha'],
    ['services/administracaoContas.ts','gerenciar-doador'],
  ]) {
    assert.match(ler(arquivo), /bitstorage-kmeans-api-grupo-[a-z0-9]+\.brazilsouth-01\.azurewebsites\.net/, arquivo);
    assert.ok(ler(arquivo).includes('/api/'+rota),arquivo);
  }
});
async function testarPlugin() {
  const config = require('../plugins/withImmersiveNavigation')({name:'BitStorage', slug:'bitstorage'});
  const mod = config.mods.android.mainActivity;
  const entrada='class MainActivity : ReactActivity() {\n  override fun onCreate(savedInstanceState: Bundle?) {\n    super.onCreate(null)\n  }\n}\n';
  const obter=async(conteudo) => (await mod({modResults:{language:'kt', contents:conteudo},modRequest:{projectRoot:raiz, platform:'android'},_internal:{}})).modResults.contents;
  const saida=await obter(entrada);
  assert.match(saida,/WindowInsetsCompat\.Type\.navigationBars\(\)/);
  assert.match(saida,/BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE/);
  assert.match(saida,/onWindowFocusChanged/);
  assert.equal((await obter(saida)).match(/private fun aplicarNavegacaoImersivaBitStorage/g).length,1);
  console.log('✔ Plugin Android: modo imersivo por gesto e aplicação idempotente');
  passou++;
}
testarPlugin().then(()=>console.log(`\n${passou} verificações finais aprovadas.`)).catch(e=>{console.error(e);process.exitCode=1});
