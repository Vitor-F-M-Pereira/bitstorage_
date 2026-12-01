import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Text, View } from "react-native";

import { NomeIcone } from "./iconesCampo";
import { obterTemaResolvido } from "../styles/themeRuntime";
import { useThemeRevision } from "../styles/globalStyles";

// Pares fundo/texto com contraste >= 4,5:1 (WCAG 1.4.3).
const categorias: Record<
  string,
  { fundo: string; texto: string; icone: NomeIcone }
> = {
  alimentos: { fundo: "#FFEDD5", texto: "#9A3412", icone: "restaurant" },
  higiene: { fundo: "#DBEAFE", texto: "#1E40AF", icone: "water" },
  limpeza: { fundo: "#DCFCE7", texto: "#166534", icone: "sparkles" },
  outros: { fundo: "#EDE9FE", texto: "#5B21B6", icone: "pricetag" },
};

export function coresCategoria(grupo?: string) {
  const chave = String(grupo || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

  if (obterTemaResolvido() === "dark") {
    const escuros = {
      alimentos: { fundo: "#493126", texto: "#FFC69B", icone: "restaurant" as NomeIcone },
      higiene: { fundo: "#203857", texto: "#BDD7FF", icone: "water" as NomeIcone },
      limpeza: { fundo: "#204534", texto: "#ADE9C2", icone: "sparkles" as NomeIcone },
      outros: { fundo: "#382C52", texto: "#D8C3FF", icone: "pricetag" as NomeIcone },
    };
    return escuros[chave as keyof typeof escuros] || escuros.outros;
  }
  return categorias[chave] || categorias.outros;
}

// Cores do gráfico (contraste >= 3:1 contra branco, WCAG 1.4.11). O gráfico
// sempre vem acompanhado de legenda com texto e porcentagem.
const coresGrafico: Record<string, string> = {
  alimentos: "#C2410C",
  higiene: "#2563EB",
  limpeza: "#15803D",
  outros: "#7C3AED",
};

export function corGrafico(grupo?: string) {
  const chave = String(grupo || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  return coresGrafico[chave] || coresGrafico.outros;
}

export function iconeCategoria(grupo?: string): NomeIcone {
  return coresCategoria(grupo).icone;
}

type Props = {
  grupo?: string;
  /** Texto exibido; por padrão usa o próprio grupo. */
  rotulo?: string;
};

/** Selo colorido da categoria. O texto sempre aparece (cor nunca é a única pista). */
export default function CategoriaBadge({ grupo, rotulo }: Props) {
  useThemeRevision();
  if (!grupo && !rotulo) return null;

  const cores = coresCategoria(grupo);

  return (
    <View
      style={{
        alignSelf: "flex-start",
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        backgroundColor: cores.fundo,
        borderRadius: 999,
        paddingVertical: 4,
        paddingHorizontal: 10,
      }}
    >
      <Ionicons name={cores.icone} size={13} color={cores.texto} />
      <Text style={{ fontSize: 12, fontWeight: "900", color: cores.texto }}>
        {rotulo || grupo}
      </Text>
    </View>
  );
}
