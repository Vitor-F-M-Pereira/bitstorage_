import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Pressable, Text, View } from "react-native";
import { colors, useThemeRevision } from "../styles/globalStyles";
import { definirPreferenciaTema, obterPreferenciaTema } from "../styles/themeRuntime";

type Preferencia = "system" | "light" | "dark";
const opcoes: { valor: Preferencia; rotulo: string; icone: React.ComponentProps<typeof Ionicons>["name"] }[] = [
  { valor: "system", rotulo: "Sistema", icone: "phone-portrait-outline" },
  { valor: "light", rotulo: "Claro", icone: "sunny-outline" },
  { valor: "dark", rotulo: "Escuro", icone: "moon-outline" },
];

/** Tema compartilhado entre todas as telas; não altera usuário nem sessão do chatbot. */
export default function SeletorTema({ compacto = false }: { compacto?: boolean }) {
  useThemeRevision();
  const atual = obterPreferenciaTema();
  return (
    <View style={{ paddingHorizontal: compacto ? 0 : 12, marginBottom: compacto ? 10 : 14 }}>
      <Text style={{ color: colors.textoSuave, fontSize: 12, fontWeight: "800", marginBottom: 8 }}>
        Aparência
      </Text>
      <View style={{ flexDirection: "row", gap: 6, width: "100%" }}>
        {opcoes.map((opcao) => {
          const ativo = atual === opcao.valor;
          return <Pressable
            key={opcao.valor}
            accessibilityRole="button"
            accessibilityState={{ selected: ativo }}
            accessibilityLabel={`Tema ${opcao.rotulo.toLowerCase()}`}
            onPress={() => definirPreferenciaTema(opcao.valor)}
            style={({ pressed }) => ({
              flex: 1, minWidth: 0, flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4,
              borderRadius: 12, paddingHorizontal: 2, paddingVertical: 8,
              minHeight: 58, borderWidth: 1,
              borderColor: ativo ? colors.principal : colors.borda,
              backgroundColor: ativo ? colors.principal : colors.card,
              opacity: pressed ? 0.75 : 1,
            })}>
            <Ionicons name={opcao.icone} size={16} color={ativo ? colors.textoClaro : colors.textoMedio} />
            <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 12, lineHeight: 17, includeFontPadding: false, textAlign: "center", fontWeight: "800", color: ativo ? colors.textoClaro : colors.texto }}>
              {opcao.rotulo}
            </Text>
          </Pressable>;
        })}
      </View>
    </View>
  );
}
