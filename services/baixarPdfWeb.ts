/**
 * Exportação PDF local para o navegador, sem enviar dados do histórico a serviços
 * externos nem abrir o WhatsApp. PDF A4 paisagem, com páginas e cabeçalho.
 * Utiliza fontes padrão PDF e caracteres da codificação WinAnsi (pt-BR).
 */
export type LinhaRelatorio = {
  data: string;
  tipo: string;
  produto: string;
  categoria: string;
  quantidade: string;
  detalhes: string;
};

type Relatorio = {
  periodo: string;
  dataGeracao: string;
  linhas: LinhaRelatorio[];
  nomeArquivo: string;
};

const winAnsiEspecial: Record<number, number> = {
  0x20ac: 128, 0x201a: 130, 0x0192: 131, 0x201e: 132,
  0x2026: 133, 0x2020: 134, 0x2021: 135, 0x02c6: 136,
  0x2030: 137, 0x0160: 138, 0x2039: 139, 0x0152: 140,
  0x017d: 142, 0x2018: 145, 0x2019: 146, 0x201c: 147,
  0x201d: 148, 0x2022: 149, 0x2013: 150, 0x2014: 151,
  0x02dc: 152, 0x2122: 153, 0x0161: 154, 0x203a: 155,
  0x0153: 156, 0x017e: 158, 0x0178: 159,
};

function comoBytes(texto: string): number[] {
  const bytes: number[] = [];
  for (const char of texto) {
    const cp = char.codePointAt(0) ?? 63;
    bytes.push(cp < 256 ? cp : (winAnsiEspecial[cp] ?? 63));
  }
  return bytes;
}

function textoPDF(texto: string) {
  return `(${String(texto).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)").replace(/[\r\n]+/g, " ")})`;
}

function quebrar(texto: string, limite: number) {
  const palavras = String(texto || "-").split(/\s+/);
  const linhas: string[] = [];
  let atual = "";
  for (const palavra of palavras) {
    if (atual && `${atual} ${palavra}`.length > limite) {
      linhas.push(atual); atual = "";
    }
    if (palavra.length > limite) {
      if (atual) { linhas.push(atual); atual = ""; }
      for (let i = 0; i < palavra.length; i += limite) linhas.push(palavra.slice(i, i + limite));
    } else atual = atual ? `${atual} ${palavra}` : palavra;
  }
  if (atual) linhas.push(atual);
  return linhas.length ? linhas : ["-"];
}

export function criarPdfHistorico(relatorio: Relatorio): Uint8Array {
  const pageWidth = 842;
  const colunas = [78, 62, 148, 128, 84, 240];
  const cabecalhos = ["Data", "Tipo", "Produto", "Categoria", "Quantidade", "Detalhes"];
  const fontes = ["F1", "F2"] as const;
  const paginas: string[][] = [];
  let comandos: string[] = [];
  let y = 0;
  let numero = 0;
  const emitir = (texto: string) => comandos.push(texto);
  const escrever = (texto: string, x: number, cy: number, tamanho = 9, negrito = false) =>
    emitir(`BT /${fontes[negrito ? 1 : 0]} ${tamanho} Tf 1 0 0 1 ${x} ${cy} Tm ${textoPDF(texto)} Tj ET`);
  const linha = (x1: number, y1: number, x2: number, y2: number) =>
    emitir(`0.78 0.83 0.80 RG 0.5 w ${x1} ${y1} m ${x2} ${y2} l S`);
  const novaPagina = () => {
    if (comandos.length) paginas.push(comandos);
    numero++;
    comandos = [];
    emitir("1 1 1 rg 0 0 842 595 re f");
    emitir("0.07 0.20 0.14 rg");
    escrever("BitStorage | Relatório de movimentações", 38, 551, 17, true);
    escrever(`Período: ${relatorio.periodo}  |  Gerado em: ${relatorio.dataGeracao}`, 38, 530, 10);
    escrever(`Total de registros: ${relatorio.linhas.length}`, 38, 510, 10, true);
    escrever(`Página ${numero}`, 750, 551, 9);
    linha(38, 499, 804, 499);
    y = 482;
    let x = 38;
    cabecalhos.forEach((t, i) => { escrever(t, x + 4, y, 8, true); x += colunas[i]; });
    linha(38, y - 8, 778, y - 8);
    y -= 25;
  };
  novaPagina();
  for (const item of relatorio.linhas) {
    const valores = [item.data, item.tipo, item.produto, item.categoria, item.quantidade, item.detalhes];
    const grupos = valores.map((v, i) => quebrar(v, Math.max(5, Math.floor((colunas[i] - 10) / 4.9))));
    const altura = Math.max(30, 15 + Math.max(...grupos.map((g) => g.length)) * 15);
    if (y - altura < 55) novaPagina();
    let x = 38;
    grupos.forEach((grupo, i) => {
      grupo.forEach((texto, j) => escrever(texto, x + 4, y - j * 15, 8));
      x += colunas[i];
    });
    linha(38, y - altura + 5, 778, y - altura + 5);
    y -= altura;
  }
  paginas.push(comandos);

  const objetos: number[][] = [];
  const definir = (num: number, conteudo: string | number[]) => { objetos[num] = Array.isArray(conteudo) ? conteudo : comoBytes(conteudo); };
  definir(1, "<< /Type /Catalog /Pages 2 0 R >>");
  definir(3, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  definir(4, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const filhos: string[] = [];
  paginas.forEach((instrucoes, i) => {
    const paginaID = 5 + 2 * i;
    const conteudoID = paginaID + 1;
    filhos.push(`${paginaID} 0 R`);
    definir(paginaID, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} 595] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${conteudoID} 0 R >>`);
    const stream = comoBytes(instrucoes.join("\n") + "\n");
    definir(conteudoID, [
      ...comoBytes(`<< /Length ${stream.length} >>\nstream\n`),
      ...stream,
      ...comoBytes("endstream"),
    ]);
  });
  definir(2, `<< /Type /Pages /Kids [${filhos.join(" ")}] /Count ${paginas.length} >>`);

  const bytes: number[] = [];
  const adicionar = (itens: number[]) => {
    for (const item of itens) bytes.push(item);
  };
  adicionar(comoBytes("%PDF-1.4\n%BitStorage\n"));
  const offsets = [0];
  for (let numeroObjeto = 1; numeroObjeto < objetos.length; numeroObjeto++) {
    offsets[numeroObjeto] = bytes.length;
    adicionar(comoBytes(`${numeroObjeto} 0 obj\n`));
    adicionar(objetos[numeroObjeto]);
    adicionar(comoBytes("\nendobj\n"));
  }
  const inicioXref = bytes.length;
  adicionar(comoBytes(`xref\n0 ${objetos.length}\n0000000000 65535 f \n`));
  for (let i = 1; i < objetos.length; i++) {
    adicionar(comoBytes(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`));
  }
  adicionar(comoBytes(`trailer\n<< /Size ${objetos.length} /Root 1 0 R >>\nstartxref\n${inicioXref}\n%%EOF\n`));
  return new Uint8Array(bytes);
}

export function baixarPdfHistoricoWeb(relatorio: Relatorio): void {
  const bytes = criarPdfHistorico(relatorio);
  const buffer = new ArrayBuffer(bytes.length);
  new Uint8Array(buffer).set(bytes);
  const blob = new Blob([buffer], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = relatorio.nomeArquivo;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
