/**
 * BitStorage - Jest: busca inteligente e planejamento semanal.
 * Migrado de tests/logic.test.cjs sem alterar os arquivos originais.
 * As funcoes reais de services/*.ts sao carregadas sem acesso ao Firebase.
 */
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const ts = require('typescript');

// Este arquivo deve ficar dentro de tests/jest/.
const raiz = path.resolve(__dirname, '../..');

function importarTs(nome, cache = {}) {
  const abs = path.resolve(raiz, nome);
  if (cache[abs]) return cache[abs].exports;

  const modulo = { exports: {} };
  cache[abs] = modulo;
  const fonte = fs.readFileSync(abs, 'utf8');
  const js = ts.transpileModule(fonte, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText;

  function localRequire(mod) {
    return mod.startsWith('.')
      ? importarTs(path.relative(raiz, path.resolve(path.dirname(abs), mod + '.ts')), cache)
      : require(mod);
  }

  vm.runInNewContext(
    '(function(require, module, exports) { ' + js + '\n})',
    {},
    { filename: abs },
  )(localRequire, modulo, modulo.exports);
  return modulo.exports;
}

const busca = importarTs('services/buscaInteligente.ts');
const plano = importarTs('services/planejamentoUtils.ts');

describe('BitStorage - Busca inteligente', () => {
  test('remove acentos e caixa da busca', () => {
    expect(busca.normalizarBusca(' ÁçÚcAr ')).toBe('acucar');
  });

  test('encontra erro pequeno de digitação', () => {
    expect(busca.pontuacaoBusca('arraoz', ['Arroz branco'])).toBeGreaterThan(0);
  });

  test('busca em ordem diferente de palavras', () => {
    expect(busca.pontuacaoBusca('branco arroz', ['Arroz branco'])).toBeGreaterThan(0);
  });

  test('não confunde palavras diferentes', () => {
    expect(busca.pontuacaoBusca('banana', ['arroz branco'])).toBe(0);
  });

  test('consulta vazia mostra todos', () => {
    const itens = [{ nome: 'a' }, { nome: 'b' }];
    expect(busca.buscarOrdenado(itens, '', i => [i.nome])).toHaveLength(2);
  });

  test('ordena correspondência exata primeiro', () => {
    const itens = [{ nome: 'Arroz branco' }, { nome: 'Arroz' }];
    expect(busca.buscarOrdenado(itens, 'Arroz', i => [i.nome])[0].nome).toBe('Arroz');
  });
});

describe('BitStorage - Planejamento e validação do estoque', () => {
  test('segunda-feira calcula a semana corretamente', () => {
    const segunda = plano.segundaDaSemana(new Date(2026, 9, 25));
    expect(plano.dataISOlocal(segunda)).toBe('2026-10-19');
  });

  test('parser lê ingrediente com quantidade', () => {
    expect(plano.analisarIngredientes('Arroz;2;kg\nFeijão')[0].quantidade).toBe(2);
  });

  test('parser aceita item sem quantidade', () => {
    expect(plano.analisarIngredientes('Cenoura')[0].quantidade).toBeNull();
  });

  test('soma lotes da mesma unidade', () => {
    const ingrediente = { nome: 'Arroz', quantidade: 4, unidade: 'kg' };
    const estoque = [
      { nome: 'Arroz', quantidade: 1, tipoQuantidade: 'kg', validade: '01/01/2099' },
      { nome: 'Arroz', quantidade: 3, tipoQuantidade: 'kg', validade: '01/01/2099' },
    ];
    expect(plano.verificarIngrediente(ingrediente, estoque).estado).toBe('disponivel');
  });

  test('insuficiência não é ausência', () => {
    const ingrediente = { nome: 'Arroz', quantidade: 5, unidade: 'kg' };
    const estoque = [
      { nome: 'Arroz', quantidade: 2, tipoQuantidade: 'kg', validade: '01/01/2099' },
    ];
    expect(plano.verificarIngrediente(ingrediente, estoque).estado).toBe('insuficiente');
  });

  test('não soma unidades incompatíveis', () => {
    const ingrediente = { nome: 'Leite', quantidade: 1, unidade: 'kg' };
    const estoque = [
      { nome: 'Leite', quantidade: 2, tipoQuantidade: 'litros', validade: '01/01/2099' },
    ];
    expect(plano.verificarIngrediente(ingrediente, estoque).estado).toBe('conferir');
  });

  test('não mostra como disponível lote vencido', () => {
    const ingrediente = { nome: 'Arroz', quantidade: 1, unidade: 'kg' };
    const estoque = [
      { nome: 'Arroz', quantidade: 2, tipoQuantidade: 'kg', validade: '01/01/2020' },
    ];
    expect(plano.verificarIngrediente(ingrediente, estoque).estado).toBe('ausente');
  });

  test('validade não informada exige conferência', () => {
    const ingrediente = { nome: 'Arroz', quantidade: 1, unidade: 'kg' };
    const estoque = [
      { nome: 'Arroz', quantidade: 2, tipoQuantidade: 'kg' },
    ];
    expect(plano.verificarIngrediente(ingrediente, estoque).estado).toBe('conferir');
  });

  test('quantidade sem unidade precisa conferência', () => {
    const ingrediente = { nome: 'Arroz', quantidade: 1, unidade: '' };
    const estoque = [
      { nome: 'Arroz', quantidade: 2, tipoQuantidade: 'kg', validade: '01/01/2099' },
    ];
    expect(plano.verificarIngrediente(ingrediente, estoque).estado).toBe('conferir');
  });
});
