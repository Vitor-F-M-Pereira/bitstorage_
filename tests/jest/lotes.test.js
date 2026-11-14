/**
 * BitStorage - Jest: agrupamento de produtos, validade e FEFO.
 * Adaptado de tests/lotes.test.cjs mantendo as verificacoes originais.
 * Este arquivo deve ficar em tests/jest/lotes.test.js.
 * Usa as funcoes reais de services/lotesEstoque.ts, sem Firebase real.
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const raiz = path.resolve(__dirname, '../..');
function carregar(nome, cache = {}) {
  const abs = path.resolve(raiz, nome);
  if (cache[abs]) return cache[abs].exports;
  const modulo = { exports: {} };
  cache[abs] = modulo;
  const js = ts.transpileModule(fs.readFileSync(abs, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const exigir = n => n.startsWith('.')
    ? carregar(path.relative(raiz, path.resolve(path.dirname(abs), n + '.ts')), cache)
    : require(n);
  vm.runInNewContext('(function(require,module,exports){' + js + '\n})', {})(exigir, modulo, modulo.exports);
  return modulo.exports;
}

const lotesService = carregar('services/lotesEstoque.ts');
// Data fixa para que os resultados sejam repetiveis ao longo do tempo.
const hoje = new Date(2026, 9, 25);
const arroz = {
  nome: 'Arroz branco',
  categoria: 'Grãos e cereais',
  categoriaGeral: 'Alimentos',
  tipoQuantidade: 'kg',
};
const lotes = [
  { id: 'b', ...arroz, quantidade: 6, validade: '10/11/2026' },
  { id: 'a', ...arroz, nome: 'Árroz branco', quantidade: 5, validade: '02/11/2026' },
  { id: 'v', ...arroz, quantidade: 3, validade: '01/10/2026' },
  { id: 's', ...arroz, quantidade: 2, validade: '' },
  { id: 'd', ...arroz, quantidade: 0, validade: '01/10/2026', situacaoLote: 'descartado' },
  { id: 'outro', ...arroz, nome: 'Arroz integral', quantidade: 7, validade: '10/11/2026' },
  { id: 'outro2', ...arroz, tipoQuantidade: 'unidades', quantidade: 3, validade: '10/11/2026' },
];

describe('BitStorage - Estoque por lotes e FEFO', () => {
  test('data inválida e inexistente não são aptas', () => {
    expect(lotesService.diasAteVencer('31/02/2026', hoje)).toBeNull();
    expect(lotesService.diasAteVencer('', hoje)).toBeNull();
  });

  test('agrupa variações de acento sem unir produto ou unidade distintos', () => {
    const produtos = lotesService.agruparProdutos(lotes, hoje);
    expect(produtos).toHaveLength(3);
    expect(produtos.find(p => p.nome === 'Arroz branco').lotes).toHaveLength(5);
  });

  test('saldo soma somente lotes utilizáveis, separa vencido e sem validade', () => {
    const produto = lotesService.agruparProdutos(lotes, hoje)
      .find(p => p.nome === 'Arroz branco');
    expect(produto.totalDisponivel).toBe(11);
    expect(produto.totalVencido).toBe(3);
    expect(produto.totalSemValidade).toBe(2);
    expect(produto.totalFisico).toBe(16);
    expect(produto.qtdLotesVencidos).toBe(1);
  });

  test('FEFO retira 5 do primeiro e 2 do segundo', () => {
    const produto = lotesService.agruparProdutos(lotes, hoje)
      .find(p => p.nome === 'Arroz branco');
    const realizado = lotesService.simularConsumoFEFO(produto.lotes, 7, hoje);
    const esperado = [
      { loteId: 'a', validade: '02/11/2026', quantidade: 5 },
      { loteId: 'b', validade: '10/11/2026', quantidade: 2 },
    ];
    // Igualdade por serializacao, como no teste original (objetos oriundos de VM).
    expect(JSON.stringify(realizado)).toBe(JSON.stringify(esperado));
  });

  test('impede consumir acima do saldo apto', () => {
    expect(() => lotesService.simularConsumoFEFO(lotes.slice(0, 5), 12, hoje))
      .toThrow(/insuficiente/);
  });

  test('impede consumir lotes vencidos ou sem validade', () => {
    expect(() => lotesService.simularConsumoFEFO([lotes[2], lotes[3]], 1, hoje))
      .toThrow(/insuficiente/);
  });

  test('descarte não reaparece como lote utilizável', () => {
    expect(lotesService.loteConsumivel(lotes[4], hoje)).toBe(false);
  });

  test('aviso de estoque baixo usa soma do produto', () => {
    const produto = lotesService.agruparProdutos(lotes.slice(0, 2), hoje)[0];
    expect(lotesService.estoqueBaixoAgrupado(produto)).toBe(false);
  });
});
