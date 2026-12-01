import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Text, View } from "react-native";

import { colors, metrics, shadows , useThemeRevision} from "../styles/globalStyles";

type NomeIcone = React.ComponentProps<typeof Ionicons>["name"];

export type TomIcone =
  | "principal"
  | "secundario"
  | "destaque"
  | "sucesso"
  | "alerta"
  | "perigo"
  | "roxo";

// Pares fundo/ícone com contraste >= 4.5:1 (WCAG 1.4.3 / 1.4.11).
function criarTonsIcone(): Record<TomIcone, { fundo: string; icone: string }> { return {
  principal: { fundo: colors.principalClaro, icone: colors.principalEscuro },
  secundario: { fundo: colors.secundarioClaro, icone: colors.secundarioEscuro },
  destaque: { fundo: colors.destaqueClaro, icone: colors.destaque },
  sucesso: { fundo: colors.sucessoFundo, icone: colors.sucesso },
  alerta: { fundo: colors.alertaFundo, icone: colors.alerta },
  perigo: { fundo: colors.perigoFundo, icone: colors.perigo },
  roxo: { fundo: colors.roxoClaro, icone: colors.roxo },
}; }
export const tonsIcone = new Proxy({} as Record<TomIcone, { fundo: string; icone: string }>, {
  get(_obj, chave: TomIcone) { return criarTonsIcone()[chave]; },
});

type IconBadgeProps = {
  nome: NomeIcone;
  tom?: TomIcone;
  tamanho?: number;
};

/** Selo redondo com ícone. É decorativo: leitores de tela ignoram. */
export function IconBadge({ nome, tom = "principal", tamanho = 44 }: IconBadgeProps) {
  const cores = tonsIcone[tom];

  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={{
        width: tamanho,
        height: tamanho,
        borderRadius: tamanho / 2.8,
        backgroundColor: cores.fundo,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Ionicons name={nome} size={Math.round(tamanho * 0.52)} color={cores.icone} />
    </View>
  );
}

type PageHeaderProps = {
  titulo: string;
  subtitulo?: string;
  icone: NomeIcone;
  tom?: TomIcone;
};

/** Cabeçalho padrão das telas: cartão menta com ícone em destaque, título e descrição. */
export default function PageHeader({
  titulo,
  subtitulo,
  icone,
  tom = "principal",
}: PageHeaderProps) {
  useThemeRevision();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        backgroundColor: colors.menta,
        borderRadius: metrics.radiusLg,
        borderWidth: 1,
        borderColor: colors.bordaForte,
        padding: 16,
        marginBottom: 20,
      }}
    >
      <View
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        style={{
          width: 60,
          height: 60,
          borderRadius: 20,
          backgroundColor: colors.card,
          borderWidth: 2,
          borderColor: tonsIcone[tom].icone,
          alignItems: "center",
          justifyContent: "center",
          ...shadows.soft,
        }}
      >
        <Ionicons name={icone} size={30} color={tonsIcone[tom].icone} />
      </View>

      <View style={{ flex: 1 }}>
        <Text
          accessibilityRole="header"
          style={{
            fontSize: 24,
            fontWeight: "900",
            color: colors.principalEscuro,
            letterSpacing: -0.3,
          }}
        >
          {titulo}
        </Text>

        {!!subtitulo && (
          <Text
            style={{
              fontSize: 14,
              color: colors.textoMedio,
              lineHeight: 20,
              marginTop: 4,
            }}
          >
            {subtitulo}
          </Text>
        )}
      </View>
    </View>
  );
}
