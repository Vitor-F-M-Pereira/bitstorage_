import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { colors, metrics, shadows , useThemeRevision} from "../styles/globalStyles";
import { IconBadge, TomIcone, tonsIcone } from "./PageHeader";

type NomeIcone = React.ComponentProps<typeof Ionicons>["name"];

type Props = {
  titulo: string;
  descricao?: string;
  icone: NomeIcone;
  tom?: TomIcone;
  /** Número exibido no selo ao lado do título (ex.: quantidade de itens). */
  contagem?: number;
  inicialAberta?: boolean;
  children: React.ReactNode;
};

/**
 * Seção que abre e fecha por um botão. Fica fechada por padrão para a tela
 * não carregar tudo de uma vez. Use diretamente no JSX da tela (não dentro de
 * componentes criados no corpo do render), para o estado aberto/fechado não
 * ser perdido quando a tela atualizar.
 */
export default function SecaoRecolhivel({
  titulo,
  descricao,
  icone,
  tom = "principal",
  contagem,
  inicialAberta = false,
  children,
}: Props) {
  useThemeRevision();
  const [aberta, setAberta] = useState(inicialAberta);
  const cores = tonsIcone[tom];

  const rotuloContagem =
    contagem === undefined
      ? ""
      : contagem === 1
        ? ", 1 item"
        : `, ${contagem} itens`;

  return (
    <View
      style={{
        backgroundColor: colors.card,
        borderRadius: metrics.radiusLg,
        borderWidth: 1,
        borderColor: aberta ? cores.icone : colors.borda,
        marginBottom: 14,
        overflow: "hidden",
        ...shadows.soft,
      }}
    >
      <Pressable
        accessible
        accessibilityRole="button"
        accessibilityLabel={`${titulo}${rotuloContagem}`}
        accessibilityHint={aberta ? "Toque para recolher." : "Toque para expandir."}
        accessibilityState={{ expanded: aberta }}
        onPress={() => setAberta((v) => !v)}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          paddingVertical: 14,
          paddingHorizontal: 16,
          minHeight: 68,
          backgroundColor: pressed ? cores.fundo : colors.card,
        })}
      >
        <IconBadge nome={icone} tom={tom} tamanho={44} />

        <View style={{ flex: 1 }}>
          <Text
            accessibilityRole="header"
            style={{
              fontSize: 17,
              fontWeight: "900",
              color: colors.principalEscuro,
            }}
          >
            {titulo}
          </Text>

          {!!descricao && (
            <Text
              style={{
                fontSize: 13,
                color: colors.textoSuave,
                lineHeight: 18,
                marginTop: 2,
              }}
            >
              {descricao}
            </Text>
          )}
        </View>

        {contagem !== undefined && (
          <View
            style={{
              minWidth: 30,
              paddingHorizontal: 9,
              paddingVertical: 4,
              borderRadius: 999,
              backgroundColor: cores.fundo,
              borderWidth: 1,
              borderColor: cores.icone,
              alignItems: "center",
            }}
          >
            <Text
              style={{ fontSize: 14, fontWeight: "900", color: cores.icone }}
            >
              {contagem}
            </Text>
          </View>
        )}

        <Ionicons
          name={aberta ? "chevron-up" : "chevron-down"}
          size={22}
          color={colors.textoMedio}
          accessible={false}
        />
      </Pressable>

      {aberta && (
        <View
          style={{
            paddingHorizontal: 16,
            paddingTop: 4,
            paddingBottom: 16,
            borderTopWidth: 1,
            borderTopColor: colors.borda,
          }}
        >
          <View style={{ height: 12 }} />
          {children}
        </View>
      )}
    </View>
  );
}
