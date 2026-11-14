// Testes de seguranca/persistencia em ambiente DEMO do Firebase Emulator.
// Nenhum teste deste arquivo usa o firebaseConfig do aplicativo.
const { test, before, after, beforeEach } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const {
  initializeTestEnvironment, assertFails, assertSucceeds,
} = require('@firebase/rules-unit-testing');
const {
  doc, collection, getDoc, getDocs, query, where, setDoc, updateDoc,
  deleteDoc, serverTimestamp,
} = require('firebase/firestore');

const PROJECT_ID = 'demo-bitstorage-teste';
const regras = fs.readFileSync(path.join(__dirname, '../../firestore.qa.rules'), 'utf8');
let env;

function ctx(uid, verificado = true) {
  return env.authenticatedContext(uid, {
    email: `${uid}@teste.invalid`, email_verified: verificado,
  }).firestore();
}
function publico() { return env.unauthenticatedContext().firestore(); }
const docDe = (db, colecao, id) => doc(db, colecao, id);

function doacaoPublica(id, extras = {}) {
  return {
    protocolo: id,
    nomeDoador: 'Doacao de Teste',
    contato: '19999999999',
    contatoOriginal: '(19) 99999-9999',
    produto: 'Arroz', nomeProduto: 'Arroz', item: 'Arroz',
    quantidade: 2, quantidadeTexto: '2', tipoQuantidade: 'kg',
    validade: '', validadeData: null, observacao: '',
    status: 'pendente', origem: 'formulario_publico',
    criadoEm: serverTimestamp(), atualizadoEm: serverTimestamp(),
    ...extras,
  };
}
function doacaoDoador(id, extras = {}) {
  return {
    ...doacaoPublica(id),
    categoria: 'Cereais', categoriaGeral: 'Alimentos',
    status: 'pendente', origem: 'area_doador', doadorUid: 'doador',
    ...extras,
  };
}
function planejamento(uid) {
  return {
    data: '2026-11-03', semana: '2026-11-02', titulo: 'Arroz e feijao',
    ingredientesTexto: 'Arroz, feijao', observacoes: '',
    criadoPor: uid, atualizadoPor: uid,
    criadoEm: serverTimestamp(), atualizadoEm: serverTimestamp(),
  };
}

before(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { host: '127.0.0.1', port: 8080, rules: regras },
  });
});

after(async () => {
  if (env) await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  // Dados de preparo SOMENTE no emulador; by-pass exclusivo para fixture.
  await env.withSecurityRulesDisabled(async (contexto) => {
    const db = contexto.firestore();
    await Promise.all([
      setDoc(docDe(db, 'usuarios', 'admin'), {
        nome: 'Administrador Teste', email: 'admin@teste.invalid',
        tipoUsuario: 'administrador', ativo: true,
      }),
      setDoc(docDe(db, 'usuarios', 'cozinheiro'), {
        nome: 'Cozinheiro Teste', email: 'cozinheiro@teste.invalid',
        tipoUsuario: 'cozinheiro', ativo: true,
      }),
      setDoc(docDe(db, 'usuarios', 'doador'), {
        nome: 'Doador Teste', email: 'doador@teste.invalid', telefone: '19999999999',
        tipoUsuario: 'doador', ativo: true,
      }),
      setDoc(docDe(db, 'alimentos', 'lote-1'), {
        nome: 'Arroz', quantidade: 8, tipoQuantidade: 'kg', precoCompra: 25,
      }),
      setDoc(docDe(db, 'movimentacoes', 'mov-1'), {
        tipo: 'saida', produtoId: 'lote-1', quantidade: 2,
      }),
      setDoc(docDe(db, 'intencoes_doacao', 'intencao-doador'), {
        protocolo: 'intencao-doador', doadorUid: 'doador', status: 'pendente',
      }),
      setDoc(docDe(db, 'intencoes_doacao', 'intencao-alheia'), {
        protocolo: 'intencao-alheia', doadorUid: 'outra-pessoa', status: 'pendente',
      }),
      setDoc(docDe(db, 'doacoes', 'doacao-interna'), { produto: 'Arroz' }),
      setDoc(docDe(db, 'doadores', 'doador-interno'), { nome: 'Doador interno' }),
      setDoc(docDe(db, 'itensPrioritarios', 'arroz'), { nome: 'Arroz', motivo: 'Falta' }),
    ]);
  });
});

test('FIRE-01: sem login nao consulta estoque', async () => {
  await assertFails(getDoc(docDe(publico(), 'alimentos', 'lote-1')));
});
test('FIRE-02: doador nao acessa documento interno de estoque', async () => {
  await assertFails(getDoc(docDe(ctx('doador'), 'alimentos', 'lote-1')));
});
test('FIRE-03: cozinheiro consulta estoque', async () => {
  await assertSucceeds(getDoc(docDe(ctx('cozinheiro'), 'alimentos', 'lote-1')));
});
test('FIRE-04: cozinheiro cadastra e consulta lote de teste', async () => {
  const db = ctx('cozinheiro');
  await assertSucceeds(setDoc(docDe(db, 'alimentos', 'lote-2'), {
    nome: 'Feijao', quantidade: 5, tipoQuantidade: 'kg',
  }));
  const snap = await assertSucceeds(getDoc(docDe(db, 'alimentos', 'lote-2')));
  if (snap.data().quantidade !== 5) throw new Error('Quantidade nao foi persistida');
});
test('FIRE-05: cozinheiro atualiza lote e le o novo valor', async () => {
  const db = ctx('cozinheiro');
  await assertSucceeds(updateDoc(docDe(db, 'alimentos', 'lote-1'), { quantidade: 6 }));
  const snap = await assertSucceeds(getDoc(docDe(db, 'alimentos', 'lote-1')));
  if (snap.data().quantidade !== 6) throw new Error('Atualizacao nao persistiu');
});
test('FIRE-06: nao aceita saldo negativo', async () => {
  await assertFails(updateDoc(docDe(ctx('cozinheiro'), 'alimentos', 'lote-1'), { quantidade: -1 }));
});
test('FIRE-07: cozinheiro nao exclui estoque', async () => {
  await assertFails(deleteDoc(docDe(ctx('cozinheiro'), 'alimentos', 'lote-1')));
});
test('FIRE-08: administrador pode excluir estoque', async () => {
  await assertSucceeds(deleteDoc(docDe(ctx('admin'), 'alimentos', 'lote-1')));
});
test('FIRE-09: doador nao promove seu proprio perfil', async () => {
  await assertFails(updateDoc(docDe(ctx('doador'), 'usuarios', 'doador'), {
    tipoUsuario: 'administrador',
  }));
});
test('FIRE-10: doador verificado atualiza apenas seus dados permitidos', async () => {
  await assertSucceeds(updateDoc(docDe(ctx('doador'), 'usuarios', 'doador'), {
    nome: 'Doador Atualizado', telefone: '19988887777',
  }));
});
test('FIRE-11: administrador consulta lista de usuarios', async () => {
  await assertSucceeds(getDocs(collection(ctx('admin'), 'usuarios')));
});
test('FIRE-12: cozinheiro nao consulta lista de usuarios', async () => {
  await assertFails(getDocs(collection(ctx('cozinheiro'), 'usuarios')));
});
test('FIRE-13: formulario publico cria solicitacao valida', async () => {
  const id = 'PUBLICO-2026-00001';
  await assertSucceeds(setDoc(docDe(publico(), 'intencoes_doacao', id), doacaoPublica(id)));
});
test('FIRE-14: solicitacao publica nao permite status recebido', async () => {
  const id = 'PUBLICO-2026-00002';
  await assertFails(setDoc(docDe(publico(), 'intencoes_doacao', id),
    doacaoPublica(id, { status: 'recebido' })));
});
test('FIRE-15: visitante anonimo nao le solicitacao', async () => {
  await assertFails(getDoc(docDe(publico(), 'intencoes_doacao', 'intencao-doador')));
});
test('FIRE-16: doador verificado cadastra solicitacao propria', async () => {
  const id = 'DOADOR-2026-00001';
  await assertSucceeds(setDoc(docDe(ctx('doador'), 'intencoes_doacao', id), doacaoDoador(id)));
});
test('FIRE-17: doador nao verificado nao cadastra pela area de doador', async () => {
  const id = 'DOADOR-2026-00002';
  await assertFails(setDoc(docDe(ctx('doador', false), 'intencoes_doacao', id), doacaoDoador(id)));
});
test('FIRE-18: doador consulta somente solicitacao propria', async () => {
  await assertSucceeds(getDoc(docDe(ctx('doador'), 'intencoes_doacao', 'intencao-doador')));
  await assertFails(getDoc(docDe(ctx('doador'), 'intencoes_doacao', 'intencao-alheia')));
});
test('FIRE-19: consulta do doador exige filtro por doadorUid', async () => {
  const db = ctx('doador');
  await assertSucceeds(getDocs(query(collection(db, 'intencoes_doacao'), where('doadorUid', '==', 'doador'))));
  await assertFails(getDocs(collection(db, 'intencoes_doacao')));
});
test('FIRE-20: cozinheiro registra doacao e doador institucional', async () => {
  const db = ctx('cozinheiro');
  await assertSucceeds(setDoc(docDe(db, 'doacoes', 'nova-doacao'), { produto: 'Arroz' }));
  await assertSucceeds(setDoc(docDe(db, 'doadores', 'novo-doador'), { nome: 'Pessoa Teste' }));
});
test('FIRE-21: doador nao consulta base institucional de doacoes', async () => {
  await assertFails(getDocs(collection(ctx('doador'), 'doacoes')));
});
test('FIRE-22: lista manual de itens prioritarios e publica, escrita so admin', async () => {
  await assertSucceeds(getDoc(docDe(publico(), 'itensPrioritarios', 'arroz')));
  await assertFails(setDoc(docDe(ctx('cozinheiro'), 'itensPrioritarios', 'novo'), { nome: 'Leite' }));
  await assertSucceeds(setDoc(docDe(ctx('admin'), 'itensPrioritarios', 'novo'), { nome: 'Leite' }));
});
test('FIRE-23: cozinheiro registra saida, nao altera historico', async () => {
  await assertSucceeds(setDoc(docDe(ctx('cozinheiro'), 'movimentacoes', 'mov-nova'), {
    tipo: 'saida', produtoId: 'lote-1', quantidade: 2,
  }));
  await assertFails(updateDoc(docDe(ctx('cozinheiro'), 'movimentacoes', 'mov-1'), { quantidade: 999 }));
});
test('FIRE-24: somente admin registra campos de correcao no historico', async () => {
  await assertSucceeds(updateDoc(docDe(ctx('admin'), 'movimentacoes', 'mov-1'), {
    quantidadeCorrigida: 1, corrigidoEm: serverTimestamp(),
  }));
  await assertFails(updateDoc(docDe(ctx('admin'), 'movimentacoes', 'mov-1'), { quantidade: 999 }));
});
test('FIRE-25: planejamento de cozinha funciona para cozinheiro', async () => {
  const db = ctx('cozinheiro');
  await assertSucceeds(setDoc(docDe(db, 'planejamento_cozinha', 'dia-1'), planejamento('cozinheiro')));
  await assertSucceeds(getDoc(docDe(db, 'planejamento_cozinha', 'dia-1')));
  await assertSucceeds(deleteDoc(docDe(db, 'planejamento_cozinha', 'dia-1')));
});
test('FIRE-26: colecao nao declarada permanece bloqueada', async () => {
  await assertFails(setDoc(docDe(ctx('admin'), 'colecao_desconhecida', 'x'), { teste: true }));
});

test('FIRE-27: novo doador pode criar apenas o proprio perfil valido', async () => {
  const db = ctx('novo');
  await assertSucceeds(setDoc(docDe(db, 'usuarios', 'novo'), {
    nome: 'Doador Novo', email: 'novo@teste.invalid',
    telefone: '19999999999', tipoUsuario: 'doador', ativo: true,
    criadoEm: serverTimestamp(), atualizadoEm: serverTimestamp(),
  }));
});
test('FIRE-28: criacao de perfil administrador por usuario comum e negada', async () => {
  const db = ctx('invasor');
  await assertFails(setDoc(docDe(db, 'usuarios', 'invasor'), {
    nome: 'Teste de Permissao', email: 'invasor@teste.invalid',
    telefone: '19999999999', tipoUsuario: 'administrador', ativo: true,
    criadoEm: serverTimestamp(), atualizadoEm: serverTimestamp(),
  }));
});
test('FIRE-29: nao e permitido publicar dados pessoais em resumo publico', async () => {
  await assertFails(setDoc(docDe(ctx('admin'), 'necessidades_publicas', 'teste'), {
    nome: 'Arroz', telefoneDoador: '19999999999',
  }));
});
