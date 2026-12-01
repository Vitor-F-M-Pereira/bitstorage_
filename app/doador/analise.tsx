import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import { ScrollView, Text, View } from "react-native";

import CampoSelecao from "../../components/CampoSelecao";
import CategoriaBadge, { corGrafico, iconeCategoria } from "../../components/CategoriaBadge";
import DonutChart from "../../components/DonutChart";
import { IconBadge } from "../../components/PageHeader";
import { useDoador } from "../../services/DoadorContext";
import {
  filtrarPorPeriodo,
  opcoesPeriodo,
  PeriodoAnalise,
  resumirDoacoes,
  useMinhasDoacoes,
} from "../../services/doadorService";
import { formatarNumero } from "../../services/formatadores";
import { colors, metrics, shadows, styles , useThemeRevision} from "../../styles/globalStyles";

export default function AnaliseDoador() {
  useThemeRevision();
  const { perfil } = useDoador();
  const { doacoes } = useMinhasDoacoes(perfil.uid);
  const [periodo, setPeriodo] = useState<PeriodoAnalise>("90");

  const resumo = useMemo(
    () => resumirDoacoes(filtrarPorPeriodo(doacoes, periodo)),
    [doacoes, periodo]
  );

  const anterior = useMemo(
    () => resumirDoacoes(filtrarPorPeriodo(doacoes, periodo, periodo === "todos" ? 0 : Number(periodo))),
    [doacoes, periodo]
  );

  const variacao =
    periodo !== "todos" && anterior.media > 0 && resumo.media > 0
      ? Math.round(((resumo.media - anterior.media) / anterior.media) * 100)
      : null;

  const fatias = resumo.categorias.map((c) => ({
    rotulo: c.grupo,
    valor: c.itens,
    cor: corGrafico(c.grupo),
  }));

  const descricaoGrafico = resumo.categorias.length
    ? `Distribuição das suas doações: ${resumo.categorias
        .map((c) => `${c.grupo} ${c.percentual}%`)
        .join(", ")}.`
    : "Sem doações no período.";

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }}>
      <CampoSelecao
        label="Período"
        value={periodo}
        onChange={(v) => setPeriodo(v as PeriodoAnalise)}
        options={opcoesPeriodo}
      />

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
          marginBottom: 14,
        }}
      >
        <IconBadge nome="stats-chart" tom="principal" tamanho={52} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 13, color: colors.textoMedio, fontWeight: "700" }}>
            Média de doações no período
          </Text>
          <Text style={{ fontSize: 32, fontWeight: "900", color: colors.principalEscuro }}>
            {formatarNumero(Math.round(resumo.media * 10) / 10)}
          </Text>
          <Text style={{ fontSize: 13, color: colors.textoMedio }}>itens por doação</Text>
        </View>

        {variacao !== null && (
          <View
            accessible
            accessibilityLabel={`${variacao >= 0 ? "Aumento" : "Queda"} de ${Math.abs(variacao)} por cento em relação ao período anterior`}
            style={{ alignItems: "center", gap: 4, maxWidth: 96 }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                backgroundColor: variacao >= 0 ? colors.sucessoFundo : colors.perigoFundo,
                borderRadius: 999,
                paddingVertical: 4,
                paddingHorizontal: 10,
              }}
            >
              <Ionicons
                name={variacao >= 0 ? "arrow-up" : "arrow-down"}
                size={14}
                color={variacao >= 0 ? colors.sucesso : colors.perigo}
              />
              <Text
                style={{
                  fontWeight: "900",
                  color: variacao >= 0 ? colors.sucesso : colors.perigo,
                }}
              >
                {Math.abs(variacao)}%
              </Text>
            </View>
            <Text style={{ fontSize: 11, color: colors.textoMedio, textAlign: "center" }}>
              em relação ao período anterior
            </Text>
          </View>
        )}
      </View>

      <Text accessibilityRole="header" style={styles.subtitulo}>
        Seu perfil de doação
      </Text>

      <View
        style={{
          backgroundColor: colors.card,
          borderRadius: metrics.radiusLg,
          borderWidth: 1,
          borderColor: colors.borda,
          padding: 16,
          marginBottom: 14,
          ...shadows.soft,
        }}
      >
        {resumo.predominante ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <IconBadge
              nome={iconeCategoria(resumo.predominante)}
              tom="destaque"
              tamanho={56}
            />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ fontSize: 13, color: colors.textoSuave }}>
                Seu perfil predominante é
              </Text>
              <Text style={{ fontSize: 24, fontWeight: "900", color: colors.principalEscuro }}>
                {resumo.predominante}
              </Text>
              <Text style={{ fontSize: 14, lineHeight: 20, color: colors.textoMedio }}>
                Você costuma doar mais itens da categoria{" "}
                {resumo.predominante.toLowerCase()}.
              </Text>
            </View>
          </View>
        ) : (
          <Text style={{ fontSize: 15, lineHeight: 22, color: colors.textoMedio }}>
            Ainda não há doações neste período para calcular seu perfil. Registre
            uma doação ou escolha outro período.
          </Text>
        )}
      </View>

      <Text accessibilityRole="header" style={styles.subtitulo}>
        Distribuição das suas doações
      </Text>

      <View
        style={{
          backgroundColor: colors.card,
          borderRadius: metrics.radiusLg,
          borderWidth: 1,
          borderColor: colors.borda,
          padding: 16,
          marginBottom: 14,
          ...shadows.soft,
        }}
      >
        <View style={{ alignItems: "center", marginBottom: 16 }}>
          <DonutChart
            fatias={fatias}
            centroValor={formatarNumero(resumo.totalItens)}
            centroRotulo="itens"
            descricao={descricaoGrafico}
          />
        </View>

        {resumo.categorias.map((c) => (
          <View
            key={c.grupo}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              paddingVertical: 8,
              borderTopWidth: 1,
              borderTopColor: colors.borda,
            }}
          >
            <View
              accessible={false}
              style={{ width: 16, height: 16, borderRadius: 4, backgroundColor: corGrafico(c.grupo) }}
            />
            <View style={{ flex: 1 }}>
              <CategoriaBadge grupo={c.grupo} />
            </View>
            <Text style={{ fontSize: 13, color: colors.textoSuave }}>
              {formatarNumero(c.itens)} itens
            </Text>
            <Text
              style={{
                fontSize: 16,
                fontWeight: "900",
                color: colors.principalEscuro,
                minWidth: 48,
                textAlign: "right",
              }}
            >
              {c.percentual}%
            </Text>
          </View>
        ))}
      </View>

      <View
        style={{
          flexDirection: "row",
          gap: 10,
          alignItems: "flex-start",
          backgroundColor: colors.informacaoFundo,
          borderColor: colors.informacao,
          borderWidth: 1,
          borderRadius: metrics.radiusMd,
          padding: 14,
        }}
      >
        <Ionicons name="information-circle" size={22} color={colors.secundarioEscuro} />
        <Text style={{ flex: 1, fontSize: 14, lineHeight: 20, color: colors.texto }}>
          Estas informações ajudam a Casa da Criança a planejar melhor o uso dos
          itens recebidos. A equipe também usa o K-Means para agrupar perfis de
          doadores parecidos. Os totais somam as quantidades de todas as unidades
          (kg, litros e unidades) e não contam doações canceladas.
        </Text>
      </View>
    </ScrollView>
  );
}
