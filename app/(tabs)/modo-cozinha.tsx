import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { onAuthStateChanged } from "firebase/auth";
import { collection, doc, getDoc, onSnapshot } from "firebase/firestore";
import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import PageHeader from "../../components/PageHeader";
import { auth, db } from "../../services/firebaseConfig";
import { agruparProdutos, diasAteVencer, loteDescartado, type LoteEstoque } from "../../services/lotesEstoque";
import { colors, styles } from "../../styles/globalStyles";

const tarefas: { titulo: string; descricao: string; icone: React.ComponentProps<typeof Ionicons>["name"]; rota: "/estoque" | "/avisos" | "/planejamento" | "/assistente" }[] = [
  { titulo: "Consultar estoque", descricao: "Ver quantidades e lotes", icone: "cube-outline", rota: "/estoque" },
  { titulo: "Registrar consumo", descricao: "Abrir o estoque e escolher o produto", icone: "remove-circle-outline", rota: "/estoque" },
  { titulo: "Conferir vencimentos", descricao: "Confira o que merece atenção", icone: "calendar-outline", rota: "/avisos" },
  { titulo: "Planejar refeições", descricao: "Escolher o dia no calendário", icone: "restaurant-outline", rota: "/planejamento" },
  { titulo: "Perguntar ao assistente", descricao: "Consultar dados e receber orientação", icone: "chatbubbles-outline", rota: "/assistente" },
];
export default function ModoCozinha() {
  const { width } = useWindowDimensions();
  const compacto = width < 680;
  const [perfil, setPerfil] = useState("");
  const [carregandoPerfil, setCarregandoPerfil] = useState(true);
  const [lotes, setLotes] = useState<LoteEstoque[]>([]);
  const [carregandoEstoque, setCarregandoEstoque] = useState(true);
  const [erro, setErro] = useState("");
  useEffect(() => onAuthStateChanged(auth, async (usuario) => {
    if (!usuario) { setPerfil(""); setCarregandoPerfil(false); return; }
    try {
      const snap = await getDoc(doc(db, "usuarios", usuario.uid));
      const dados = snap.exists() ? snap.data() : {};
      setPerfil(dados.ativo === false ? "" : String(dados.tipoUsuario || "").toLowerCase());
    } catch { setPerfil(""); }
    finally { setCarregandoPerfil(false); }
  }), []);
  const autorizado = perfil === "cozinheiro" || perfil === "administrador";
  useEffect(() => {
    if (!autorizado) return;
    const parar = onSnapshot(collection(db, "alimentos"),
      (snap) => { setLotes(snap.docs.map((d) => ({ id: d.id, ...d.data() } as LoteEstoque))); setErro(""); setCarregandoEstoque(false); },
      () => { setErro("A consulta ao estoque não está disponível no momento."); setCarregandoEstoque(false); });
    return parar;
  }, [autorizado]);
  const resumo = useMemo(() => {
    const produtos = agruparProdutos(lotes);
    const vencendo = lotes.filter((l) => !loteDescartado(l) && Number(l.quantidade || 0) > 0 && (() => { const d = diasAteVencer(l.validade); return d !== null && d >= 0 && d <= 7; })());
    const baixos = produtos.filter((p) => p.totalDisponivel > 0 && p.totalDisponivel < 10);
    return { produtos: produtos.length, vencendo: vencendo.length, baixos: baixos.length };
  }, [lotes]);
  if (carregandoPerfil) return <View style={styles.container}><ActivityIndicator color={colors.principal} /></View>;
  if (!autorizado) return <View style={styles.container}><PageHeader titulo="Acesso restrito" subtitulo="Área exclusiva da equipe da cozinha." icone="lock-closed" tom="perigo" /></View>;
  return (
    <ScrollView style={styles.container} keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: 130, paddingTop: 6 }}>
      <PageHeader titulo="Modo cozinha" subtitulo="As tarefas do dia, de forma simples e rápida." icone="restaurant" tom="principal" />

      <View style={{ backgroundColor: colors.principalEscuro, padding: 22, borderRadius: 22, marginBottom: 18 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ backgroundColor: "rgba(255,255,255,0.15)", padding: 12, borderRadius: 16 }}>
            <Ionicons name="restaurant-outline" size={28} color={colors.textoClaro} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.textoClaro, fontSize: 22, fontWeight: "900" }}>Bom trabalho na cozinha!</Text>
            <Text style={{ color: colors.textoClaro, opacity: .85, marginTop: 5, lineHeight: 20 }}>Consulte o que temos e registre o que foi utilizado.</Text>
          </View>
        </View>
        <Pressable accessibilityRole="button" onPress={() => router.push("/estoque")}
          style={({ pressed }) => ({ minHeight: 55, backgroundColor: colors.card, borderRadius: 15,
            justifyContent: "center", alignItems: "center", flexDirection: "row", gap: 10, marginTop: 20,
            opacity: pressed ? .8 : 1 })}>
          <Ionicons name="remove-circle-outline" color={colors.principalEscuro} size={24} />
          <Text style={{ color: colors.principalEscuro, fontSize: 16, fontWeight: "900" }}>Registrar consumo</Text>
          <Ionicons name="arrow-forward" color={colors.principalEscuro} size={18} />
        </Pressable>
      </View>

      <Text style={{ fontSize: 17, fontWeight: "900", color: colors.texto, marginBottom: 12 }}>Resumo da despensa</Text>
      {carregandoEstoque ? <ActivityIndicator color={colors.principal} style={{ marginVertical: 20 }} /> : (
        <View style={{ flexDirection: "row", gap: 9, flexWrap: "wrap", marginBottom: 16 }}>
          {[
            { nome: "Produtos", numero: resumo.produtos, icone: "cube-outline" as const },
            { nome: "Vencem em 7 dias", numero: resumo.vencendo, icone: "calendar-outline" as const },
            { nome: "Estoque baixo", numero: resumo.baixos, icone: "trending-down-outline" as const },
          ].map((item) => <View key={item.nome} style={{ flex: 1, minWidth: compacto ? 95 : 145, padding: 13,
            backgroundColor: colors.card, borderColor: colors.borda, borderWidth: 1, borderRadius: 16 }}>
            <Ionicons name={item.icone} color={colors.principal} size={22} />
            <Text style={{ fontWeight: "900", fontSize: 25, color: colors.principalEscuro, marginTop: 8 }}>{item.numero}</Text>
            <Text style={{ fontSize: 12, color: colors.textoSuave, marginTop: 3, lineHeight: 17 }}>{item.nome}</Text>
          </View>)}
        </View>
      )}
      {!!erro && <Text style={{ color: colors.perigo, marginBottom: 14 }}>{erro}</Text>}
      <Text style={{ fontSize: 17, fontWeight: "900", color: colors.texto, marginBottom: 12 }}>O que você quer fazer?</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
        {tarefas.filter((t) => t.titulo !== "Registrar consumo").map((t) => (
          <Pressable key={t.titulo} accessibilityRole="button" accessibilityLabel={t.titulo}
            onPress={() => router.push(t.rota)} style={({ pressed }) => ({
              width: compacto ? "100%" : "48%", flexGrow: compacto ? 0 : 1,
              flexDirection: "row", alignItems: "center", minHeight: 94,
              padding: 16, borderRadius: 18, borderWidth: 1, borderColor: colors.borda,
              backgroundColor: colors.card, opacity: pressed ? .8 : 1, gap: 14,
            })}>
            <View style={{ width: 52, height: 52, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: colors.principalMuitoClaro }}>
              <Ionicons name={t.icone} size={26} color={colors.principalEscuro} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 16, fontWeight: "900", color: colors.texto }}>{t.titulo}</Text>
              <Text style={{ fontSize: 13, color: colors.textoSuave, marginTop: 5, lineHeight: 18 }}>{t.descricao}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textoSuave} />
          </Pressable>
        ))}
      </View>
      <Pressable accessibilityRole="button" onPress={() => router.push("/(tabs)")}
        style={{ minHeight: 56, alignItems: "center", justifyContent: "center", marginTop: 14 }}>
        <Text style={{ color: colors.principal, fontWeight: "800" }}>Voltar à visão completa</Text>
      </Pressable>
    </ScrollView>
  );
}
