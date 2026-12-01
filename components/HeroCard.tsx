import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Text, View } from "react-native";

import { colors, metrics, shadows , useThemeRevision} from "../styles/globalStyles";
import { NomeIcone } from "./iconesCampo";

type Props = {
  titulo: string;
  subtitulo?: string;
  icone: NomeIcone;
};

/** Faixa verde-escura de boas-vindas (texto branco, contraste 8,5:1). */
export default function HeroCard({ titulo, subtitulo, icone }: Props) {
  useThemeRevision();
  return (
    <View
      style={{
        backgroundColor: colors.heroFundo,
        borderRadius: metrics.radiusLg,
        padding: 20,
        marginBottom: 16,
        overflow: "hidden",
        minHeight: 118,
        justifyContent: "center",
        ...shadows.card,
      }}
    >
      <View
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        style={{ position: "absolute", right: -8, bottom: -12 }}
      >
        <Ionicons name={icone} size={120} color={colors.principal} />
      </View>

      <View style={{ paddingRight: 84 }}>
        <Text
          accessibilityRole="header"
          style={{
            fontSize: 26,
            fontWeight: "900",
            color: colors.textoClaro,
            letterSpacing: -0.3,
          }}
        >
          {titulo}
        </Text>

        {!!subtitulo && (
          <Text
            style={{
              fontSize: 15,
              lineHeight: 21,
              color: colors.heroSuave,
              marginTop: 6,
            }}
          >
            {subtitulo}
          </Text>
        )}
      </View>
    </View>
  );
}
