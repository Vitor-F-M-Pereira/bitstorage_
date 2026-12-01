import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useMemo } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";

import CategoriaBadge, { iconeCategoria } from "../../components/CategoriaBadge";
import HeroCard from "../../components/HeroCard";
import LabelBotao from "../../components/LabelBotao";
import ListaProgressiva from "../../components/ListaProgressiva";
import { IconBadge } from "../../components/PageHeader";
import SecaoRecolhivel from "../../components/SecaoRecolhivel";
import StatTile from "../../components/StatTile";
import { useDoador } from "../../services/DoadorContext";
import {
  ItemNecessario,
  resumirDoacoes,
  useItensNecessarios,
  useMinhasDoacoes,
} from "../../services/doadorService";
import { formatarDataCurta } from "../../services/formatadores";
import { colors, metrics, shadows, styles , useThemeRevision} from "../../styles/globalStyles";

function LinhaNecessidade({ item }: { item: ItemNecessario }) {
  const alta = item.nivel === "alta";

  return (
    <View
      key={item.id}
      style={{
        backgroundColor: colors.card,
        borderRadius: metrics.radiusMd,
        borderWidth: 1,
        borderColor: colors.borda,
        padding: 14,
        marginBottom: 10,
      }}
    >
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ fontSize: 17, fontWeight: "900", color: colors.texto }}>
            {item.nome}
          </Text>
          <Text style={{ fontSize: 13, color: colors.textoSuave }}>{item.motivo}</Text>
          <CategoriaBadge grupo={item.categoriaGeral} />
        </View>

        <View
          style={{
            alignSelf: "flex-start",
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
            backgroundColor: alta ? colors.perigoFundo : colors.alertaFundo,
            borderRadius: 999,
            paddingVertical: 4,
            paddingHorizontal: 10,
          }}
        >
          <Ionicons
            name={alta ? "alert-circle" : "time"}
            size={13}
            color={alta ? colors.perigo : colors.alerta}
          />
          <Text
            style={{
              fontSize: 12,
              fontWeight: "900",
              color: alta ? colors.perigo : colors.alerta,
            }}
          >
            {alta ? "Alta prioridade" : "Média prioridade"}
          </Text>
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Quero doar ${item.nome}`}
        onPress={() =>
          router.push({
            pathname: "/doador/doar",
            params: {
              item: item.nome,
              categoria: item.categoriaGeral,
              unidade: item.tipoQuantidade,
            },
          })
        }
        style={({ pressed }) => ({
          marginTop: 12,
          minHeight: 46,
          borderRadius: 14,
          backgroundColor: colors.principal,
          flexDirection: "row",
          gap: 8,
          alignItems: "center",
          justifyContent: "center",
          opacity: pressed ? 0.8 : 1,
        })}
      >
        <Ionicons name="heart" size={18} color={colors.textoClaro} />
        <Text style={{ color: colors.textoClaro, fontWeight: "900", fontSize: 15 }}>
          Quero doar este item
        </Text>
      </Pressable>
    </View>
  );
}

export default function InicioDoador() {
  useThemeRevision();
  const { perfil } = useDoador();
  const { doacoes, carregando } = useMinhasDoacoes(perfil.uid);
  const { itens, carregando: carregandoItens } = useItensNecessarios();

  const resumo = useMemo(() => resumirDoacoes(doacoes), [doacoes]);
  const primeiroNome = perfil.nome.trim().split(" ")[0] || "doador";
  const ultima = doacoes[0]?.criadoEm || null;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 32 }}
    >
      <HeroCard
        titulo={`Olá, ${primeiroNome}!`}
        subtitulo="Obrigado por fazer parte dessa causa!"
        icone="heart"
      />

      {carregando ? (
        <ActivityIndicator
          size="large"
          color={colors.principal}
          accessibilityLabel="Carregando suas doações"
          style={{ marginVertical: 24 }}
        />
      ) : (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 16 }}>
          <StatTile
            rotulo="Total de doações"
            valor={doacoes.length}
            icone="heart"
            tom="principal"
            onPress={() => router.push("/doador/historico")}
          />
          <StatTile
            rotulo="Última doação"
            valor={ultima ? formatarDataCurta(ultima) : "—"}
            icone="calendar"
            tom="secundario"
          />
          <StatTile
            rotulo="Categoria mais doada"
            valor={resumo.predominante || "—"}
            icone={resumo.predominante ? iconeCategoria(resumo.predominante) : "pricetag"}
            tom="destaque"
          />
        </View>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cadastrar nova doação"
        accessibilityHint="Abre o formulário de doação."
        onPress={() => router.push("/doador/doar")}
        style={({ pressed }) => [
          styles.botaoSalvar,
          { minHeight: 58, marginTop: 0, marginBottom: 16, opacity: pressed ? 0.8 : 1 },
        ]}
      >
        <LabelBotao icone="add-circle" estilo={styles.textoBotao}>
          Cadastrar nova doação
        </LabelBotao>
      </Pressable>

      <SecaoRecolhivel
        titulo="Itens mais necessários"
        descricao="O que a Casa da Criança precisa agora."
        icone="megaphone"
        tom="destaque"
        contagem={itens.length}
        inicialAberta
      >
        {carregandoItens ? (
          <ActivityIndicator color={colors.principal} />
        ) : (
          <ListaProgressiva
            itens={itens}
            passo={3}
            vazio="No momento não há itens urgentes. Obrigado por querer ajudar!"
            renderItem={(item) => <LinhaNecessidade key={item.id} item={item} />}
          />
        )}
      </SecaoRecolhivel>

      <View
        style={{
          backgroundColor: colors.menta,
          borderRadius: metrics.radiusLg,
          borderWidth: 1,
          borderColor: colors.bordaForte,
          padding: 16,
          marginBottom: 14,
        }}
      >
        <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
          <IconBadge nome="trending-up" tom="principal" tamanho={44} />
          <View style={{ flex: 1 }}>
            <Text
              accessibilityRole="header"
              style={{ fontSize: 17, fontWeight: "900", color: colors.principalEscuro }}
            >
              Sua contribuição faz a diferença!
            </Text>
            <Text style={{ fontSize: 14, lineHeight: 20, color: colors.textoMedio, marginTop: 2 }}>
              {resumo.predominante
                ? `Você contribui principalmente com ${resumo.predominante.toLowerCase()}.`
                : "Faça sua primeira doação para ver seu perfil de contribuição."}
            </Text>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ver análise completa"
          onPress={() => router.push("/doador/analise")}
          style={({ pressed }) => ({
            marginTop: 12,
            minHeight: 50,
            backgroundColor: colors.card,
            borderRadius: 14,
            paddingHorizontal: 14,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            opacity: pressed ? 0.8 : 1,
            ...shadows.soft,
          })}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Ionicons name="stats-chart" size={20} color={colors.principalEscuro} />
            <Text style={{ fontWeight: "900", color: colors.principalEscuro, fontSize: 15 }}>
              Ver análise completa
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textoMedio} />
        </Pressable>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Histórico de doações. Confira todas as suas doações."
        onPress={() => router.push("/doador/historico")}
        style={({ pressed }) => ({
          backgroundColor: colors.card,
          borderRadius: metrics.radiusMd,
          borderWidth: 1,
          borderColor: colors.borda,
          padding: 14,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          opacity: pressed ? 0.8 : 1,
          ...shadows.soft,
        })}
      >
        <IconBadge nome="time" tom="roxo" tamanho={44} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 16, fontWeight: "900", color: colors.texto }}>
            Histórico de doações
          </Text>
          <Text style={{ fontSize: 13, color: colors.textoSuave }}>
            Confira todas as suas doações
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.textoMedio} />
      </Pressable>
    </ScrollView>
  );
}
