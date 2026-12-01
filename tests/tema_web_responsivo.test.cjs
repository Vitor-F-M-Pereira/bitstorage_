// Regressão estática + teste isolado da store (não usa banco, chaves ou rede).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const ler = (p) => fs.readFileSync(path.join(root, p), 'utf8');
let total = 0;
function testar(nome, fn) { fn(); total++; process.stdout.write(`✔ ${nome}\n`); }

function carregarStoreWeb() {
  const callbacks = [];
  const storage = new Map();
  const listeners = {};
  const mock = {
    Platform: { OS: 'web' },
    Appearance: {
      getColorScheme: () => 'light',
      addChangeListener: (fn) => { callbacks.push(fn); return {remove(){}}; },
    },
    window: { localStorage: { getItem: (k)=>storage.get(k)??null, setItem:(k,v)=>storage.set(k,v) } },
  };
  let source = ler('styles/themeRuntime.js').replace(/import \{ Appearance, Platform \} from "react-native";/, 'const { Appearance, Platform } = globalThis.__mock;')
    .replace(/export (async )?function /g, '$1function ');
  source += '\nglobalThis.__exports={observarTema,obterRevisaoTema,obterPreferenciaTema,obterTemaResolvido,definirPreferenciaTema};';
  const ctx = { __mock: mock, window: mock.window, Set, console, Promise };
  vm.runInNewContext(source, ctx, {filename:'themeRuntime.js'});
  return {store: ctx.__exports, storage, callbacks};
}
function carregarPaletas(store) {
  const src=ler('styles/globalStyles.js');
  let code=src.replace(/import .*?;\n/g, '').replace(/export const /g,'const ').replace(/export function /g,'function ');
  code += '\nglobalThis.__paletas={coresClaras,coresEscuras,colors,styles};';
  const ctx={ __mock:store, StyleSheet:{create:(x)=>x}, Platform:{OS:'web'}, useSyncExternalStore:()=>{},
    obterTemaResolvido:store.obterTemaResolvido,observarTema:store.observarTema,obterRevisaoTema:store.obterRevisaoTema };
  vm.runInNewContext(code,ctx,{filename:'globalStyles.js'});
  return ctx.__paletas;
}
const {store, storage, callbacks}=carregarStoreWeb();
const paleta=carregarPaletas(store);
testar('tema padrão respeita preferência Sistema',()=>{assert.equal(store.obterPreferenciaTema(),'system');assert.equal(store.obterTemaResolvido(),'light');});
testar('tema escuro altera paleta e estilos sem reiniciar componentes',()=>{
  const antes=paleta.styles.container.backgroundColor;
  let eventos=0;const desinscrever=store.observarTema(()=>eventos++);
  store.definirPreferenciaTema('dark');
  assert.equal(store.obterTemaResolvido(),'dark');
  assert.notEqual(antes,paleta.styles.container.backgroundColor);
  assert.equal(paleta.styles.container.backgroundColor,paleta.coresEscuras.fundo);
  assert.equal(paleta.styles.input.color,paleta.coresEscuras.texto);
  assert.equal(eventos,1);desinscrever();
});
testar('preferência de tema é persistida no navegador',()=>{assert.equal(storage.get('bitstorage.tema.v1'),'dark');});
testar('voltar ao tema claro recupera cores iniciais',()=>{
  store.definirPreferenciaTema('light');
  assert.equal(paleta.styles.container.backgroundColor,paleta.coresClaras.fundo);
});
testar('preferência inválida volta para Sistema',()=>{
  store.definirPreferenciaTema('minha-cor');assert.equal(store.obterPreferenciaTema(),'system');
});
testar('troca de tema notifica componentes assinantes',()=>{
  let n=0; const stop=store.observarTema(()=>n++);
  store.definirPreferenciaTema('dark'); store.definirPreferenciaTema('light');
  stop(); assert.equal(n,2);
});
function luminancia(cor) {
  const c = [1,3,5].map(i=>parseInt(cor.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4));
  return c[0]*.2126+c[1]*.7152+c[2]*.0722;
}
function contraste(a,b) {let x=luminancia(a),y=luminancia(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
testar('contraste AA para texto principal, secundário e botões no escuro',()=>{
  for(const [t,b] of [['texto','card'],['textoSuave','card'],['principalEscuro','card'],['textoClaro','principal'],['textoClaro','heroFundo']]) {
    const ratio=contraste(paleta.coresEscuras[t],paleta.coresEscuras[b]);
    assert.ok(ratio>=4.5,`${t}/${b}: ${ratio}`);
  }
});
testar('há seletor de Sistema, Claro e Escuro no login e nos dois menus',()=>{
  const widget=ler('components/SeletorTema.tsx');
  for(const v of ['system','light','dark'])assert.ok(widget.includes(`valor: "${v}"`));
  for(const file of ['app/login.tsx','app/entrar-doador.tsx','app/(tabs)/_layout.tsx','app/doador/_layout.tsx'])assert.ok(ler(file).includes('<SeletorTema'),file);
});
testar('menu permanente aparece somente no desktop e móvel mantém menu temporário',()=>{
  for(const file of ['app/(tabs)/_layout.tsx','app/doador/_layout.tsx']) {
    const t=ler(file);assert.ok(t.includes('width >= 1120'));assert.ok(t.includes('desktop ? "permanent" : "front"'));
  }
});
testar('conteúdo centralizado e cartões em duas colunas apenas no desktop',()=>{
  assert.ok(ler('styles/globalStyles.js').includes('maxWidth: 1300'));
  assert.ok(ler('components/ListaProgressiva.tsx').includes('width >= 1480'));
  assert.ok(ler('app/(tabs)/estoque.tsx').includes('gradeDesktop'));
});
testar('tema nativo salva no documento local sem gravar dados de login',()=>{
  const t=ler('styles/themeRuntime.js');assert.ok(t.includes('expo-file-system/legacy'));assert.ok(t.includes('writeAsStringAsync'));
  assert.ok(!t.includes('firebase/auth'));assert.ok(!t.includes('password'));
});
testar('serviços remotos não foram modificados pela atualização de UI',()=>{
  const t=ler('services/assistenteGemini.ts');assert.ok(t.includes('brazilsouth-01.azurewebsites.net'));
});
console.log(`\n${total} testes de tema e web aprovados.`);
