import React from "react";
import { Text, View } from "react-native";

import { colors , useThemeRevision} from "../styles/globalStyles";

export type Fatia = { rotulo: string; valor: number; cor: string };

type Props = {
  fatias: Fatia[];
  tamanho?: number;
  espessura?: number;
  centroValor: string;
  centroRotulo: string;
  /** Texto lido por leitores de tela (o gráfico em si é decorativo). */
  descricao: string;
};

const SEGMENTOS = 96;

/**
 * Gráfico de rosca feito só com Views (sem biblioteca extra). Cada segmento é
 * um pequeno retângulo girado em volta do centro.
 */
export default function DonutChart({
  fatias,
  tamanho = 176,
  espessura = 28,
  centroValor,
  centroRotulo,
  descricao,
}: Props) {
  useThemeRevision();
  const total = fatias.reduce((soma, f) => soma + f.valor, 0);
  const raio = tamanho / 2;
  const largura = (2 * Math.PI * (raio - espessura / 2)) / SEGMENTOS + 1.5;

  const segmentos = Array.from({ length: SEGMENTOS }, (_, i) => {
    const fracao = (i + 0.5) / SEGMENTOS;
    let acumulado = 0;
    let cor = colors.cinza;

    if (total > 0) {
      for (const fatia of fatias) {
        acumulado += fatia.valor / total;
        if (fracao <= acumulado + 1e-9) {
          cor = fatia.cor;
          break;
        }
      }
    }

    return { angulo: fracao * 360, cor };
  });

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={descricao}
      style={{ width: tamanho, height: tamanho }}
    >
      {segmentos.map((segmento, i) => (
        <View
          key={i}
          style={{
            position: "absolute",
            left: raio - largura / 2,
            top: raio - espessura / 2,
            width: largura,
            height: espessura,
            backgroundColor: segmento.cor,
            transform: [
              { rotate: `${segmento.angulo}deg` },
              { translateY: -(raio - espessura / 2) },
            ],
          }}
        />
      ))}

      <View
        style={{
          position: "absolute",
          left: espessura,
          top: espessura,
          right: espessura,
          bottom: espessura,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text
          style={{
            fontSize: 30,
            fontWeight: "900",
            color: colors.principalEscuro,
          }}
        >
          {centroValor}
        </Text>
        <Text style={{ fontSize: 13, color: colors.textoSuave }}>
          {centroRotulo}
        </Text>
      </View>
    </View>
  );
}
