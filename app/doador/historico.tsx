import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";

import CampoSelecao from "../../components/CampoSelecao";
import LinhaDoacao from "../../components/LinhaDoacao";
import ListaProgressiva from "../../components/ListaProgressiva";
import SecaoRecolhivel from "../../components/SecaoRecolhivel";
import { useDoador } from "../../services/DoadorContext";
import {
  filtrarPorPeriodo,
  gruposCategoria,
  opcoesPeriodo,
  PeriodoAnalise,
  useMinhasDoacoes,
} from "../../services/doadorService";
import { colors, metrics, styles , useThemeRevision} from "../../styles/globalStyles";

export default function HistoricoDoador() {
  useThemeRevision();
  const { perfil } = useDoador();
  const { doacoes, carregando, erro } = useMinhasDoacoes(perfil.uid);
  const [periodo, setPeriodo] = useState<PeriodoAnalise>("todos");
  const [categoria, setCategoria] = useState("Todas");

  const filtradas = useMemo(() => {
    const noPeriodo = filtrarPorPeriodo(doacoes, periodo);
    return categoria === "Todas"
      ? noPeriodo
      : noPeriodo.filter((d) => d.categoriaGeral === categoria);
  }, [doacoes, periodo, categoria]);

  const recebidas = doacoes.filter((d) => d.status === "recebido").length;

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }}>
      <View
        accessible
        accessibilityLabel={`${doacoes.length} doações registradas, ${recebidas} recebidas.`}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
          backgroundColor: colors.menta,
          borderRadius: metrics.radiusLg,
          borderWidth: 1,
          borderColor: colors.bordaForte,
          padding: 16,
          marginBottom: 16,
        }}
      >
        <Ionicons name="time" size={40} color={colors.principalEscuro} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 30, fontWeight: "900", color: colors.principalEscuro }}>
            {doacoes.length}
          </Text>
          <Text style={{ fontSize: 14, color: colors.textoMedio }}>
            doações registradas · {recebidas} recebidas
          </Text>
        </View>
      </View>

      <SecaoRecolhivel
        titulo="Filtros"
        descricao="Período e categoria."
        icone="options"
        tom="principal"
      >
        <CampoSelecao
          label="Período"
          value={periodo}
          onChange={(v) => setPeriodo(v as PeriodoAnalise)}
          options={opcoesPeriodo}
        />
        <CampoSelecao
          label="Categoria"
          value={categoria}
          onChange={setCategoria}
          options={[
            { label: "Todas", value: "Todas" },
            ...gruposCategoria.map((g) => ({ label: g, value: g })),
          ]}
        />
      </SecaoRecolhivel>

      {carregando ? (
        <ActivityIndicator
          size="large"
          color={colors.principal}
          accessibilityLabel="Carregando histórico"
          style={{ marginTop: 20 }}
        />
      ) : erro ? (
        <Text style={[styles.listaVazia, { color: colors.perigo }]}>{erro}</Text>
      ) : (
        <ListaProgressiva
          itens={filtradas}
          passo={5}
          chaveReset={`${periodo}|${categoria}`}
          vazio={
            doacoes.length === 0
              ? "Você ainda não registrou nenhuma doação. Toque em Doar para começar."
              : "Nenhuma doação encontrada com esses filtros."
          }
          renderItem={(doacao) => <LinhaDoacao key={doacao.id} doacao={doacao} />}
        />
      )}
    </ScrollView>
  );
}
