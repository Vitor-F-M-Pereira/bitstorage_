/** Pesquisa tolerante a acentos, ordem de palavras e erros pequenos.
 * Nunca funde registros no banco: é somente uma busca de leitura.
 */
export function normalizarBusca(valor: unknown): string {
  return String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function distanciaAteDois(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const anterior = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const atual = [i];
    let minimo = atual[0];
    for (let j = 1; j <= b.length; j++) {
      const custo = a[i - 1] === b[j - 1] ? 0 : 1;
      atual[j] = Math.min(anterior[j] + 1, atual[j - 1] + 1, anterior[j - 1] + custo);
      minimo = Math.min(minimo, atual[j]);
    }
    if (minimo > 2) return 3;
    anterior.splice(0, anterior.length, ...atual);
  }
  return anterior[b.length];
}

export function pontuacaoBusca(consulta: string, campos: unknown[]): number {
  const termo = normalizarBusca(consulta);
  if (!termo) return 1;
  const valores = campos.map(normalizarBusca).filter(Boolean);
  if (valores.some((v) => v === termo)) return 100;
  if (valores.some((v) => v.startsWith(termo))) return 80;
  if (valores.some((v) => v.includes(termo))) return 60;
  const palavras = termo.split(" ");
  const tokens = valores.join(" ").split(" ").filter(Boolean);
  let score = 0;
  for (const palavra of palavras) {
    const achou = tokens.find((t) => t === palavra || t.startsWith(palavra));
    if (achou) { score += 20; continue; }
    // Evita resultados inadequados para buscas muito curtas (ex.: 'sal').
    if (palavra.length < 4) return 0;
    const parecido = tokens.some((t) => t.length >= 4 && distanciaAteDois(palavra, t) <= (palavra.length >= 7 ? 2 : 1));
    if (!parecido) return 0;
    score += 8;
  }
  return score;
}

export function buscarOrdenado<T>(itens: T[], termo: string, extrair: (item: T) => unknown[]): T[] {
  if (!normalizarBusca(termo)) return itens;
  return itens.map((item) => ({ item, score: pontuacaoBusca(termo, extrair(item)) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ item }) => item);
}
