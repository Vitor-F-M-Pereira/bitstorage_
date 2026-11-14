const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const source = fs.readFileSync(path.join(__dirname, '../services/contextoOperacional.ts'), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
let chamadas = 0;
const colecoes = {
  doacoes: [{ produto: 'Arroz', quantidade: 5, tipoQuantidade: 'kg', data: '2026-11-08T12:00:00Z',
    nomeDoador: 'SEGREDO_PESSOAL', email: 'SEGREDO_MAIL', contato: 'SEGREDO_TELEFONE' }],
  movimentacoes: [
    { nomeProduto: 'Arroz', quantidade: 2, tipoQuantidade: 'kg', tipo: 'saida', data: '2026-11-08T14:00:00Z', registradoPorUid: 'UID_PESSOAL' },
    { nomeProduto: 'Feijão', quantidade: 4, tipoQuantidade: 'kg', tipo: 'entrada', data: '2026-11-08T11:00:00Z' },
  ],
  planejamento_cozinha: [{ data: '2026-11-08', titulo: 'Feijão com arroz', ingredientesTexto: 'Arroz e feijão', criadoPor: 'UID_PESSOAL' }],
};
let falha = '';
function mockGetDocs(consulta) {
  chamadas++;
  if (falha === consulta.colecao) return Promise.reject(new Error('PERMISSION_DENIED'));
  const docs = colecoes[consulta.colecao].map((dados, id) => ({ id: String(id), data: () => dados }));
  return Promise.resolve({ size: docs.length, docs });
}
const mockDb = {
  collection: (_db, name) => name,
  query: (colecao, ...conditions) => ({ colecao, conditions }),
  limit: (n) => ({ tipo: 'limit', n }),
  orderBy: (field, dir) => ({ tipo: 'orderBy', field, dir }),
  where: (...args) => ({ tipo: 'where', args }),
  getDocs: mockGetDocs,
};
const moduloExports = {};
vm.runInNewContext(js, { exports: moduloExports, module: { exports: moduloExports }, require: (nome) => {
  if (nome === 'firebase/firestore') return mockDb;
  if (nome === './firebaseConfig') return { db: {} };
  throw Error('Import inesperado: ' + nome);
}}, { filename: 'contextoOperacional.js' });
const { consultarContextoOperacional: consultar, limparCacheOperacional: limpar } = moduloExports;

(async () => {
  let r = await consultar('admin1', 'administrador');
  assert.equal(r.doacoes[0].produto, 'Arroz');
  assert.equal(r.movimentacoes.length, 2);
  assert.equal(r.planejamento[0].refeicao, 'Feijão com arroz');
  const corpo = JSON.stringify(r);
  for (const secreto of ['SEGREDO_PESSOAL', 'SEGREDO_MAIL', 'SEGREDO_TELEFONE', 'UID_PESSOAL']) assert.equal(corpo.includes(secreto), false);
  assert.equal(chamadas, 3);
  await consultar('admin1', 'administrador');
  assert.equal(chamadas, 3, 'consulta recente deve usar cache curto');
  r = await consultar('cook1', 'cozinheiro');
  assert.equal(chamadas, 6, 'outra conta nao reutiliza cache da anterior');
  assert.equal(r.movimentacoes.length, 1, 'cozinheira so recebe saídas');
  falha = 'doacoes';
  limpar();
  r = await consultar('cook1', 'cozinheiro');
  assert.equal(r.fontes.doacoes, false, 'falha de permissao nao vira lista vazia confirmada');
  assert.equal(r.fontes.planejamento, true, 'falha de uma fonte nao impede todas');
  falha = '';
  limpar();
  r = await consultar('cook1', 'cozinheiro');
  assert.equal(r.fontes.doacoes, true);
  console.log('✔ Cache por usuário, fontes indisponíveis, privacidade e consultas: OK');
  const root = fs.readFileSync(path.join(__dirname, '../app/_layout.tsx'), 'utf8');
  const firebase = fs.readFileSync(path.join(__dirname, '../services/firebaseConfig.js'), 'utf8');
  const sessao = fs.readFileSync(path.join(__dirname, '../services/AssistenteSessao.tsx'), 'utf8');
  const drawer = fs.readFileSync(path.join(__dirname, '../app/(tabs)/_layout.tsx'), 'utf8');
  assert.match(root, /setPersistence\(auth, browserSessionPersistence\)/);
  assert.match(firebase, /persistence: inMemoryPersistence/);
  assert.match(sessao, /onAuthStateChanged\(auth/);
  assert.match(sessao, /ultimoUid\.current !== atual/);
  assert.match(drawer, /<AssistenteSessaoProvider>/);
  console.log('✔ Sessão: persistência da aba web, memória Android, limpeza por mudança de conta: OK');
})().catch((e) => { console.error(e); process.exitCode = 1; });
