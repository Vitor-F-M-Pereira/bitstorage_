/**
 * BitStorage - Jest: movimentacoes de estoque por lote.
 * Adaptado de tests/transacoesLotes.test.cjs.
 * Execute em tests/jest/transacoesLotes.test.js.
 * ATENCAO: transacoes sao simuladas em memoria; NENHUM Firestore real e acessado.
 * Cada teste comeca com um banco simulado novo, para evitar dependencias entre testes.
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const raiz = path.resolve(__dirname, '../..');

function criarAmbiente() {
  const db = Object.create(null);
  let sequencia = 0;
  const hoje = new Date();

  function formatarData(data) {
    const d = new Date(data);
    return String(d.getDate()).padStart(2, '0') + '/' +
      String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
  }
  function dataRelativa(dias) {
    const d = new Date(hoje);
    d.setDate(d.getDate() + dias);
    return formatarData(d);
  }

  const produto = {
    nome: 'Arroz',
    categoria: 'Grãos e cereais',
    categoriaGeral: 'Alimentos',
    tipoQuantidade: 'kg',
  };
  db['alimentos/a'] = { ...produto, quantidade: 5, validade: dataRelativa(2) };
  db['alimentos/b'] = { ...produto, quantidade: 6, validade: dataRelativa(10) };
  db['alimentos/v'] = { ...produto, quantidade: 3, validade: dataRelativa(-8) };
  db['usuarios/admin'] = { nome: 'Admin', tipoUsuario: 'administrador', ativo: true };

  // Simula apenas as operacoes de Firestore utilizadas pelos services.
  const firebaseSimulado = {
    collection: (_, nome) => ({ path: nome }),
    doc: (ref, a, b) => ({
      path: typeof b === 'string' ? `${a}/${b}`
        : typeof a === 'string' ? `${ref.path}/${a}`
          : `${ref.path}/new${++sequencia}`,
      id: b || a || `new${sequencia}`,
    }),
    serverTimestamp: () => ({ servidor: true }),
    runTransaction: async (_, callback) => {
      const pendentes = [];
      const snapshot = ref => ({
        id: ref.path.split('/').at(-1),
        exists: () => Object.hasOwn(db, ref.path),
        data: () => db[ref.path],
      });
      const tx = {
        get: async ref => snapshot(ref),
        update: (ref, campos) => pendentes.push(['update', ref.path, campos]),
        set: (ref, campos) => pendentes.push(['set', ref.path, campos]),
      };
      const resultado = await callback(tx);
      for (const [tipo, chave, campos] of pendentes) {
        db[chave] = tipo === 'set' ? campos : { ...db[chave], ...campos };
      }
      return resultado;
    },
  };

  const cache = {};
  function importar(arquivo) {
    if (cache[arquivo]) return cache[arquivo].exports;
    const modulo = { exports: {} };
    cache[arquivo] = modulo;
    const codigo = ts.transpileModule(
      fs.readFileSync(path.join(raiz, arquivo), 'utf8'),
      { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } },
    ).outputText;
    const exigir = nome => nome === 'firebase/firestore' ? firebaseSimulado
      : nome === './firebaseConfig' ? { db: { path: '' } }
        : nome.startsWith('.') ? importar(path.join('services', nome.slice(2) + '.ts'))
          : require(nome);
    vm.runInNewContext('(function(require,module,exports){' + codigo + '\n})', {})(exigir, modulo, modulo.exports);
    return modulo.exports;
  }

  const service = importar('services/movimentacaoLotes.ts');
  const lotes = importar('services/lotesEstoque.ts');
  const admin = { uid: 'admin', email: 'a@a.test' };

  async function consumirSete() {
    return service.consumirProdutoFEFO({
      idsLotes: ['a', 'b', 'v'],
      chave: lotes.chaveDeProduto(db['alimentos/a']),
      quantidade: 7,
      usuario: admin,
      tipoUsuario: 'administrador',
    });
  }
  function idDaSaidaDoLoteB() {
    const registro = Object.entries(db).find(([chave, valor]) =>
      chave.startsWith('movimentacoes/') && valor.tipo === 'saida' && valor.produtoId === 'b');
    if (!registro) throw new Error('Movimentacao de saida do lote b nao encontrada');
    return registro[0].split('/').at(-1);
  }
  return { db, service, lotes, admin, consumirSete, idDaSaidaDoLoteB };
}

describe('BitStorage - Movimentacoes e correcoes de estoque (simuladas)', () => {
  test('consumo FEFO transacional distribui e grava registros', async () => {
    const c = criarAmbiente();
    const usados = await c.consumirSete();
    expect(usados).toHaveLength(2);
    expect(c.db['alimentos/a'].quantidade).toBe(0);
    expect(c.db['alimentos/b'].quantidade).toBe(4);
    expect(c.db['alimentos/v'].quantidade).toBe(3);
    expect(Object.entries(c.db).filter(([k, v]) =>
      k.startsWith('movimentacoes/') && v.tipo === 'saida')).toHaveLength(2);
  });

  test('rejeita consumo acima do saldo sem gravacao parcial', async () => {
    const c = criarAmbiente();
    await c.consumirSete(); // Deixa apenas 4 kg aptos, como no teste original.
    const movimentosAntes = Object.keys(c.db).filter(k => k.startsWith('movimentacoes/')).length;
    await expect(c.service.consumirProdutoFEFO({
      idsLotes: ['a', 'b', 'v'],
      chave: c.lotes.chaveDeProduto(c.db['alimentos/a']),
      quantidade: 9,
      usuario: c.admin,
      tipoUsuario: 'administrador',
    })).rejects.toThrow(/insuficiente/);
    expect(c.db['alimentos/b'].quantidade).toBe(4);
    expect(Object.keys(c.db).filter(k => k.startsWith('movimentacoes/'))).toHaveLength(movimentosAntes);
  });

  test('nao descarta lote ainda valido', async () => {
    const c = criarAmbiente();
    await expect(c.service.descartarLoteVencido({
      loteId: 'b', usuario: c.admin, tipoUsuario: 'administrador',
      justificativa: 'Está vencido',
    })).rejects.toThrow(/exclusivo/);
    expect(c.db['alimentos/b'].quantidade).toBe(6);
  });

  test('descarta somente lote vencido e registra movimento', async () => {
    const c = criarAmbiente();
    await c.service.descartarLoteVencido({
      loteId: 'v', usuario: c.admin, tipoUsuario: 'administrador',
      justificativa: 'Vencimento constatado',
    });
    expect(c.db['alimentos/v'].quantidade).toBe(0);
    expect(c.db['alimentos/v'].situacaoLote).toBe('descartado');
    expect(Object.values(c.db).filter(v => v.tipo === 'descarte')).toHaveLength(1);
  });

  test('corrige saida selecionada com trilha e saldo do lote', async () => {
    const c = criarAmbiente();
    await c.consumirSete();
    const movimentoId = c.idDaSaidaDoLoteB();
    await c.service.corrigirSaida({
      movimentoId, quantidadeCorreta: 1,
      justificativa: 'Conferência de consumo', usuario: c.admin,
    });
    expect(c.db['alimentos/b'].quantidade).toBe(5);
    expect(c.db[`movimentacoes/${movimentoId}`].quantidadeCorrigida).toBe(1);
    expect(Object.values(c.db).filter(v => v.tipo === 'correcao_saida')).toHaveLength(1);
  });

  test('nao permite corrigir a mesma quantidade duas vezes', async () => {
    const c = criarAmbiente();
    await c.consumirSete();
    const movimentoId = c.idDaSaidaDoLoteB();
    await c.service.corrigirSaida({
      movimentoId, quantidadeCorreta: 1,
      justificativa: 'Conferência de consumo', usuario: c.admin,
    });
    await expect(c.service.corrigirSaida({
      movimentoId, quantidadeCorreta: 1,
      justificativa: 'Conferência de consumo', usuario: c.admin,
    })).rejects.toThrow(/já está correta/);
  });

  test('nao permite correcao que geraria saldo negativo', async () => {
    const c = criarAmbiente();
    await c.consumirSete();
    const movimentoId = c.idDaSaidaDoLoteB();
    await expect(c.service.corrigirSaida({
      movimentoId, quantidadeCorreta: 99,
      justificativa: 'Conferência de consumo', usuario: c.admin,
    })).rejects.toThrow(/retiraria mais/);
  });

  test('bloqueia correcao sem perfil de administrador', async () => {
    const c = criarAmbiente();
    await c.consumirSete();
    const movimentoId = c.idDaSaidaDoLoteB();
    c.db['usuarios/admin'].tipoUsuario = 'cozinheiro';
    await expect(c.service.corrigirSaida({
      movimentoId, quantidadeCorreta: 0,
      justificativa: 'Conferência de consumo', usuario: c.admin,
    })).rejects.toThrow(/Somente administradores/);
  });
});
