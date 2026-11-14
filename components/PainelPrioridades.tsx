import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import React, { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { db } from "../services/firebaseConfig";
import { agruparProdutos, estoqueBaixoAgrupado } from "../services/lotesEstoque";
import { colors } from "../styles/globalStyles";

type Produto = { nome?: string; tipoQuantidade?: string; categoria?: string; quantidade?: number; validade?: string };
function diasParaVencer(data?: string): number | null {
  if (!data) return null;
  const partes = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(data);
  if (!partes) return null;
  const d = new Date(+partes[3], +partes[2] - 1, +partes[1]);
  if (d.getDate() !== +partes[1] || d.getMonth() !== +partes[2] - 1) return null;
  const agora = new Date(); agora.setHours(0,0,0,0);
  return Math.round((d.getTime() - agora.getTime()) / 86400000);
}
function Atalho({ titulo, descricao, icone, aoAbrir }: {titulo: string; descricao: string; icone: React.ComponentProps<typeof Ionicons>["name"]; aoAbrir: () => void}) {
  return <Pressable onPress={aoAbrir} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.borda, backgroundColor: colors.card, padding: 12, marginBottom: 8 }}>
    <Ionicons name={icone} size={23} color={colors.principal} />
    <View style={{ flex: 1 }}><Text style={{ fontWeight: "900", color: colors.texto }}>{titulo}</Text><Text style={{ color: colors.textoSuave, fontSize: 12, marginTop: 3 }}>{descricao}</Text></View>
    <Ionicons name="arrow-forward" color={colors.textoSuave} size={17}/>
  </Pressable>;
}
export default function PainelPrioridades({ alimentos, administrador }: { alimentos: Produto[]; administrador: boolean }) {
  const [pendentes, setPendentes] = useState<number | null>(null);
  useEffect(() => {
    if (!administrador) { setPendentes(null); return; }
    const q = query(collection(db, "intencoes_doacao"), where("status", "==", "pendente"));
    return onSnapshot(q, (snap) => setPendentes(snap.size), (erro) => { console.warn("Doações pendentes indisponíveis:", erro.code); setPendentes(null); });
  }, [administrador]);
  const dados = useMemo(() => {
    const grupos = agruparProdutos(alimentos.map((a, i) => ({ id: String((a as any).id || i), ...a })));
    const vencendo = grupos.reduce((n, g) => n + g.qtdLotesProximos, 0);
    const vencidos = grupos.reduce((n, g) => n + g.qtdLotesVencidos, 0);
    const baixos = grupos.filter(estoqueBaixoAgrupado);
    return { vencendo, vencidos, baixos };
  }, [alimentos]);
  return (
    <View style={{ marginTop: 16, marginBottom: 16 }}>
      <Text style={{ fontWeight: "900", fontSize: 20, color: colors.principalEscuro, marginBottom: 6 }}>O que preciso fazer hoje?</Text>
      <Text style={{ color: colors.textoSuave, marginBottom: 14 }}>Ações importantes e atalhos para a rotina da {administrador ? "administração" : "cozinha"}.</Text>
      <Atalho titulo={`${dados.vencendo} lote(s) próximos do vencimento`} descricao="Conferir alimentos que vencem nos próximos 7 dias" icone="time-outline" aoAbrir={() => router.push("/avisos")}/>
      {dados.vencidos > 0 && <Atalho titulo={`${dados.vencidos} lote(s) com validade vencida`} descricao="Separar e avaliar esses produtos; não utilizar" icone="warning-outline" aoAbrir={() => router.push("/avisos")}/>}
      <Atalho titulo={`${dados.baixos.length} produto(s) com estoque baixo`} descricao={dados.baixos.slice(0,3).map((x)=>x.nome).join(", ") || "Nenhuma baixa detectada"} icone="cube-outline" aoAbrir={() => router.push("/estoque")}/>
      {administrador && <Atalho titulo={pendentes === null ? "Avaliar doações" : `${pendentes} doação(ões) para avaliar`} descricao="Aprovar, recusar ou entrar em contato" icone="checkmark-circle-outline" aoAbrir={() => router.push("/solicitacoes_doacao")}/>}
      <Atalho titulo="Planejar a semana" descricao="Organizar refeições e verificar ingredientes" icone="calendar-outline" aoAbrir={() => router.push("/planejamento")}/>
      <Atalho titulo={administrador ? "Consultar correções e registros" : "Registrar consumo"} descricao={administrador ? "Histórico e correção de quantidade" : "Registrar saída de um alimento do estoque"} icone="reader-outline" aoAbrir={() => router.push(administrador ? "/historico" : "/estoque")}/>
    </View>
  );
}
