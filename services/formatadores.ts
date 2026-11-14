export function limparTelefone(valor: string) {
  return valor.replace(/\D/g, "");
}

export function formatarTelefone(valor: string) {
  const numeros = limparTelefone(valor).slice(0, 11);

  if (numeros.length <= 2) return numeros;
  if (numeros.length <= 6) return `(${numeros.slice(0, 2)}) ${numeros.slice(2)}`;
  if (numeros.length <= 10) {
    return `(${numeros.slice(0, 2)}) ${numeros.slice(2, 6)}-${numeros.slice(6)}`;
  }

  return `(${numeros.slice(0, 2)}) ${numeros.slice(2, 7)}-${numeros.slice(7)}`;
}

export function mascararData(texto: string) {
  const numeros = texto.replace(/\D/g, "").slice(0, 8);

  if (numeros.length <= 2) return numeros;
  if (numeros.length <= 4) return `${numeros.slice(0, 2)}/${numeros.slice(2)}`;

  return `${numeros.slice(0, 2)}/${numeros.slice(2, 4)}/${numeros.slice(4)}`;
}

export function converterDataBrasileira(data: string): Date | null {
  if (!data) return null;

  const partes = String(data).split("/");
  if (partes.length !== 3) return null;

  const dia = Number(partes[0]);
  const mes = Number(partes[1]);
  const ano = Number(partes[2]);

  if (!dia || !mes || !ano || mes > 12 || ano < 2024) return null;

  const convertida = new Date(ano, mes - 1, dia);

  if (
    convertida.getDate() !== dia ||
    convertida.getMonth() !== mes - 1 ||
    convertida.getFullYear() !== ano
  ) {
    return null;
  }

  return convertida;
}

export function formatarDataCurta(data: Date | null) {
  if (!data) return "Data não informada";

  return data.toLocaleDateString("pt-BR");
}

export function normalizarTexto(valor: string) {
  return String(valor || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

export function formatarNumero(valor: number) {
  return Number.isInteger(valor)
    ? String(valor)
    : valor.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
}
