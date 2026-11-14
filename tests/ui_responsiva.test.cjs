const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const raiz = path.join(__dirname, '..');
const fonte = fs.readFileSync(path.join(raiz, 'services/alertaUniversal.ts'), 'utf8');
const js = ts.transpileModule(fonte, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const modulo = { exports: {} };
vm.runInNewContext(js, { exports: modulo.exports, module: modulo, require: (n) => {
  if (n === 'react-native') return { Platform: { OS: 'web' } };
  throw new Error(`Import inesperado: ${n}`);
}}, { filename: 'alertaUniversal.js' });
const { Alert, concluirAlerta, observarAlertas } = modulo.exports;
let atual = null;
const desconectar = observarAlertas((pedido) => { atual = pedido; });

// A exclusão NÃO pode ocorrer quando o usuário pressiona Cancelar.
let exclusoes = 0;
Alert.alert('Excluir item', 'Confirma?', [
  { text: 'Cancelar', style: 'cancel' },
  { text: 'Excluir', style: 'destructive', onPress: () => { exclusoes += 1; } },
]);
assert.equal(atual.titulo, 'Excluir item');
assert.equal(atual.botoes[1].style, 'destructive');
concluirAlerta(atual.id, 0);
assert.equal(exclusoes, 0);
assert.equal(atual, null);
console.log('✔ Cancelar não executa exclusão');

Alert.alert('Excluir item', 'Confirma?', [
  { text: 'Cancelar', style: 'cancel' },
  { text: 'Excluir', style: 'destructive', onPress: () => { exclusoes += 1; } },
]);
const id = atual.id;
concluirAlerta(id, 1);
concluirAlerta(id, 1);
assert.equal(exclusoes, 1);
console.log('✔ Confirmar executa exclusão uma única vez');

Alert.alert('Alerta simples', 'Informação');
assert.equal(atual.botoes.length, 1);
assert.equal(atual.botoes[0].text, 'Entendi');
concluirAlerta(atual.id, 0);
assert.equal(atual, null);
console.log('✔ Mensagens informativas também são apresentadas na web');

Alert.alert('Não cancelável', '', [ { text: 'OK' } ]);
const idNaoCancelavel = atual.id;
concluirAlerta(idNaoCancelavel, null);
assert.equal(atual.id, idNaoCancelavel);
concluirAlerta(idNaoCancelavel, 0);
console.log('✔ Confirmação não cancelável não desaparece ao tocar no fundo');

let aoCancelar = 0;
Alert.alert('Cancelável', '', [ { text: 'OK' } ], { cancelable: true, onDismiss: () => { aoCancelar += 1; } });
concluirAlerta(atual.id, null);
assert.equal(aoCancelar, 1);
console.log('✔ Alerta cancelável respeita dispensa');

Alert.alert('Primeiro');
Alert.alert('Segundo');
assert.equal(atual.titulo, 'Primeiro');
concluirAlerta(atual.id, 0);
assert.equal(atual.titulo, 'Segundo');
concluirAlerta(atual.id, 0);
assert.equal(atual, null);
console.log('✔ Alertas consecutivos entram em fila');

desconectar();

// Verificações estáticas do fluxo web, teclado e menu do doador.
const telas = [
  ...fs.readdirSync(path.join(raiz,'app','(tabs)')).filter((f)=>f.endsWith('.tsx')).map((f)=>path.join(raiz,'app','(tabs)',f)),
  ...fs.readdirSync(path.join(raiz,'app')).filter((f)=>f.endsWith('.tsx')).map((f)=>path.join(raiz,'app',f)),
];
for(const file of telas){
  const texto=fs.readFileSync(file,'utf8');
  assert.equal(/window\.(confirm|alert)\s*\(/.test(texto),false,`${file} usa alerta web independente`);
  if(texto.includes('Alert.alert(')) assert.ok(texto.includes('alertaUniversal'),`${file} tem Alert.alert não padronizado`);
}
assert.match(fs.readFileSync(path.join(raiz,'app/doador/_layout.tsx'),'utf8'), /expo-router\/drawer/);
assert.doesNotMatch(fs.readFileSync(path.join(raiz,'app/doador/_layout.tsx'),'utf8'), /<Tabs\b/);
assert.equal(JSON.parse(fs.readFileSync(path.join(raiz,'app.json'),'utf8')).expo.android.softwareKeyboardLayoutMode,'resize');
console.log('✔ Área do doador utiliza Drawer e Android redimensiona com teclado');
console.log('7 verificações de interface aprovadas.');
