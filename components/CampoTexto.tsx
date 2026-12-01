import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  StyleSheet,
  TextInput,
  TextInputProps,
  View,
} from "react-native";

import { colors, styles , useThemeRevision} from "../styles/globalStyles";
import { iconePorTexto, NomeIcone } from "./iconesCampo";

type Props = TextInputProps & { icone?: NomeIcone };

/**
 * Campo de texto com ícone à esquerda. Mantém o estilo antigo (styles.input)
 * e aceita as mesmas props do TextInput. O ícone é escolhido pelo rótulo de
 * acessibilidade ou pelo placeholder quando `icone` não é informado.
 */
export default function CampoTexto({
  icone,
  style,
  onFocus,
  onBlur,
  ...resto
}: Props) {
  useThemeRevision();
  const [focado, setFocado] = useState(false);
  const plano = (StyleSheet.flatten(style) || {}) as Record<string, any>;
  const multilinha = !!resto.multiline;
  const nome =
    icone ||
    iconePorTexto(
      resto.accessibilityLabel,
      typeof resto.placeholder === "string" ? resto.placeholder : undefined
    );

  return (
    <View
      style={[
        styles.input,
        {
          flexDirection: "row",
          alignItems: multilinha ? "flex-start" : "center",
          gap: 10,
          paddingVertical: 0,
          paddingHorizontal: 14,
          minHeight: plano.minHeight ?? 52,
          marginBottom: plano.marginBottom ?? 12,
          marginTop: plano.marginTop,
          flex: plano.flex,
          flexGrow: plano.flexGrow,
          flexShrink: plano.flexShrink,
          width: plano.width,
          minWidth: 0,
          opacity: resto.editable === false ? 0.6 : 1,
        },
        focado && styles.inputFocado,
      ]}
    >
      <Ionicons
        name={nome}
        size={20}
        color={focado ? colors.foco : colors.textoSuave}
        style={{ marginTop: multilinha ? 14 : 0 }}
        accessible={false}
      />

      <TextInput
        placeholderTextColor={colors.textoSuave}
        {...resto}
        onFocus={(e) => {
          setFocado(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocado(false);
          onBlur?.(e);
        }}
        style={{
          flex: 1,
          fontSize: plano.fontSize ?? 16,
          color: plano.color ?? colors.texto,
          paddingVertical: multilinha ? 14 : 12,
          textAlignVertical: multilinha ? "top" : "center",
        }}
      />
    </View>
  );
}
