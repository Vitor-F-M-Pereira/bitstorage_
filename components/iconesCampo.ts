import { Ionicons } from "@expo/vector-icons";
import React from "react";

export type NomeIcone = React.ComponentProps<typeof Ionicons>["name"];

const regras: [RegExp, NomeIcone][] = [
  [/e-?mail/i, "mail-outline"],
  [/senha/i, "lock-closed-outline"],
  [/telefone|celular|whats|contato/i, "call-outline"],
  [/buscar|busca|pesquis/i, "search-outline"],
  [/valor|pre[cç]o|compra/i, "cash-outline"],
  [/validade|data/i, "calendar-outline"],
  [/quantidade|qtd|n[uú]mero/i, "calculator-outline"],
  [/medida|unidade/i, "scale-outline"],
  [/categoria|tipo/i, "pricetag-outline"],
  [/origem/i, "git-branch-outline"],
  [/situa[cç][aã]o|status|prioridade|filtr/i, "options-outline"],
  [/doador|nome do usu|usu[aá]rio|respons[aá]vel/i, "person-outline"],
  [/cidade|endere[cç]o|local/i, "location-outline"],
  [/observ|motivo|descri|mensagem|detalhe/i, "document-text-outline"],
  [/item|produto|nome|alimento/i, "cube-outline"],
  [/campanha/i, "megaphone-outline"],
];

/** Escolhe um ícone pelo texto do rótulo/placeholder do campo. */
export function iconePorTexto(...textos: (string | undefined)[]): NomeIcone {
  const junto = textos.filter(Boolean).join(" ");
  for (const [regra, icone] of regras) {
    if (regra.test(junto)) return icone;
  }
  return "create-outline";
}
