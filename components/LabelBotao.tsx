import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, TextStyle, View } from "react-native";
import React from "react";

type Props = {
  icone: React.ComponentProps<typeof Ionicons>["name"];
  estilo: TextStyle | TextStyle[];
  children: React.ReactNode;
  corIcone?: string;
};

/** Rótulo de botão com ícone. O ícone herda a cor do texto e é decorativo. */
export default function LabelBotao({ icone, estilo, children, corIcone }: Props) {
  const plano = StyleSheet.flatten(estilo) || {};
  const cor = corIcone || (plano.color as string) || "#FFFFFF";

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Ionicons
        name={icone}
        size={Math.round((Number(plano.fontSize) || 16) + 4)}
        color={cor}
        accessible={false}
      />
      <Text style={estilo}>{children}</Text>
    </View>
  );
}
