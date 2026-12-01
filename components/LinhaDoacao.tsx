import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Doacao } from "../services/doadorService";
import { formatarDataCurta, formatarNumero } from "../services/formatadores";
import { colors, metrics, shadows , useThemeRevision} from "../styles/globalStyles";
import CategoriaBadge, { coresCategoria, iconeCategoria } from "./CategoriaBadge";
import StatusDoacaoBadge, { statusInfo } from "./StatusDoacaoBadge";
import LinhaTempoDoacao from "./LinhaTempoDoacao";

/** Linha do histórico: ícone da categoria, produto, selos e quantidade. */
export default function LinhaDoacao({ doacao }: { doacao: Doacao }) {
  useThemeRevision();
  const [expandido, setExpandido] = useState(false);
  const cores = coresCategoria(doacao.categoriaGeral);
  const quantidade = `${formatarNumero(doacao.quantidade)} ${doacao.tipoQuantidade}`;
  const data = formatarDataCurta(doacao.criadoEm);

  return (
    <Pressable
      onPress={() => setExpandido((anterior) => !anterior)}
      accessibilityRole="button"
      accessible
      accessibilityLabel={`${doacao.produto}, ${doacao.categoriaGeral}. ${quantidade}. ${data}. Situação: ${statusInfo[doacao.status]?.label}.`}
      style={{
        flexDirection: "column",
        alignItems: "center",
        gap: 12,
        backgroundColor: colors.card,
        borderRadius: metrics.radiusMd,
        borderWidth: 1,
        borderColor: colors.borda,
        padding: 14,
        marginBottom: 10,
        ...shadows.soft,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <View
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        style={{
          width: 46,
          height: 46,
          borderRadius: 14,
          backgroundColor: cores.fundo,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons
          name={iconeCategoria(doacao.categoriaGeral)}
          size={24}
          color={cores.texto}
        />
      </View>

      <View style={{ flex: 1, gap: 4 }}>
        <Text style={{ fontSize: 12, color: colors.textoSuave }}>{data}</Text>
        <Text
          numberOfLines={1}
          style={{ fontSize: 17, fontWeight: "900", color: colors.texto }}
        >
          {doacao.produto}
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          <CategoriaBadge grupo={doacao.categoriaGeral} />
          <StatusDoacaoBadge status={doacao.status} />
        </View>
      </View>

      <Text
        style={{
          fontSize: 16,
          fontWeight: "900",
          color: colors.principalEscuro,
          textAlign: "right",
          maxWidth: 90,
        }}
      >
        {quantidade}
      </Text>
      <Ionicons name={expandido ? "chevron-up" : "chevron-down"} size={16} color={colors.textoMedio} />
      </View>
      {expandido && <LinhaTempoDoacao doacao={doacao} />}
    </Pressable>
  );
}
