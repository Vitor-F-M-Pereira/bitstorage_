import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Pressable, Text, View } from "react-native";

import { colors, metrics, shadows , useThemeRevision} from "../styles/globalStyles";
import { NomeIcone } from "./iconesCampo";
import { IconBadge, TomIcone } from "./PageHeader";

type Props = {
  rotulo: string;
  valor: string | number;
  icone: NomeIcone;
  tom?: TomIcone;
  onPress?: () => void;
};

/** Cartão pequeno de indicador (ícone, rótulo e valor). Use 3 por linha. */
export default function StatTile({
  rotulo,
  valor,
  icone,
  tom = "principal",
  onPress,
}: Props) {
  useThemeRevision();
  const conteudo = (
    <>
      <IconBadge nome={icone} tom={tom} tamanho={38} />

      <Text
        style={{
          fontSize: 12,
          lineHeight: 16,
          color: colors.textoSuave,
          marginTop: 10,
          fontWeight: "700",
        }}
        numberOfLines={2}
      >
        {rotulo}
      </Text>

      <Text
        style={{
          fontSize: 22,
          fontWeight: "900",
          color: colors.principalEscuro,
          marginTop: 2,
        }}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {valor}
      </Text>
    </>
  );

  const estilo = {
    flex: 1,
    minWidth: 155,
    backgroundColor: colors.card,
    borderRadius: metrics.radiusMd,
    borderWidth: 1,
    borderColor: colors.borda,
    padding: 12,
    minHeight: 112,
    ...shadows.soft,
  } as const;

  if (onPress) {
    return (
      <Pressable
        accessible
        accessibilityRole="button"
        accessibilityLabel={`${rotulo}: ${valor}`}
        accessibilityHint="Abre a tela relacionada."
        onPress={onPress}
        style={({ pressed }) => ({ ...estilo, opacity: pressed ? 0.8 : 1 })}
      >
        {conteudo}
      </Pressable>
    );
  }

  return (
    <View
      accessible
      accessibilityLabel={`${rotulo}: ${valor}`}
      style={estilo}
    >
      {conteudo}
    </View>
  );
}
