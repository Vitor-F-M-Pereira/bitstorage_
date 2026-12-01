import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { onAuthStateChanged } from "firebase/auth";
import { collection, doc, getDoc, onSnapshot, query, where } from "firebase/firestore";
import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import PageHeader from "../../components/PageHeader";
import FiltrosRapidos from "../../components/FiltrosRapidos";
import { auth, db } from "../../services/firebaseConfig";
import { calcularAvisosOperacionais, type AvisoOperacional } from "../../services/avisosOperacionais";
import type { LoteEstoque } from "../../services/lotesEstoque";
import { colors, styles , useThemeRevision} from "../../styles/globalStyles";

const opções = [
  { label: "Todos", value: "todos" }, { label: "Vencidos", value: "vencido" },
  { label: "Vence hoje", value: "hoje" }, { label: "Vencem logo", value: "vencendo" },
  { label: "Estoque baixo", value: "baixo" }, { label: "Sem estoque", value: "zerado" },
  { label: "Doações", value: "pendente" },
];
export default function Avisos() {
  useThemeRevision();
  const [perfil, setPerfil] = useState("");
  const [carregandoPerfil, setCarregandoPerfil] = useState(true);
  const [carregando, setCarregando] = useState(true);
  const [lotes, setLotes] = useState<LoteEstoque[]>([]);
  const [pendentes, setPendentes] = useState<number | undefined>();
  const [filtro, setFiltro] = useState("todos");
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
    if (!autorizado) { setCarregando(false); return; }
    const parar = onSnapshot(collection(db, "alimentos"),
      (snap) => { setLotes(snap.docs.map((d) => ({ id: d.id, ...d.data() } as LoteEstoque))); setCarregando(false); setErro(""); },
      () => { setErro("Não foi possível consultar os avisos do estoque."); setCarregando(false); });
    return parar;
  }, [autorizado]);
  useEffect(() => {
    if (perfil !== "administrador") { setPendentes(undefined); return; }
    const parar = onSnapshot(query(collection(db, "intencoes_doacao"), where("status", "==", "pendente")),
      (snap) => setPendentes(snap.size), () => setPendentes(undefined));
    return parar;
  }, [perfil]);
  const avisos = useMemo(() => calcularAvisosOperacionais(lotes, new Date(), pendentes), [lotes, pendentes]);
  const selecionados = filtro === "todos" ? avisos : avisos.filter((a) => a.categoria === filtro);
  if (carregandoPerfil || (autorizado && carregando)) return <View style={[styles.container, { justifyContent: "center" }]}><ActivityIndicator color={colors.principal} size="large" /></View>;
  if (!autorizado) return <View style={styles.container}><PageHeader titulo="Acesso restrito" subtitulo="Área exclusiva da equipe." icone="lock-closed" tom="perigo" /></View>;
  const icone = (tipo: AvisoOperacional["categoria"]): React.ComponentProps<typeof Ionicons>["name"] =>
    tipo === "vencido" ? "alert-circle" : tipo === "hoje" ? "today" : tipo === "baixo" ? "trending-down" : tipo === "pendente" ? "heart" : "time";
  return <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 120 }}>
    <PageHeader titulo="Central de avisos" subtitulo="Atenção ao que precisa de ação hoje. Os avisos são atualizados a partir dos dados já cadastrados." icone="notifications" tom="principal" />
    <View style={{ borderRadius: 14, padding: 15, backgroundColor: colors.principalMuitoClaro, marginBottom: 14 }}>
      <Text style={{ fontWeight: "900", fontSize: 24, color: colors.principalEscuro }}>{avisos.length} aviso(s)</Text>
      <Text style={{ color: colors.textoSuave, marginTop: 4 }}>Avisos internos; não são notificações push.</Text>
    </View>
    <FiltrosRapidos label="Mostrar avisos" options={opções.filter((o) => perfil === "administrador" || o.value !== "pendente")} value={filtro} onChange={setFiltro} />
    {!!erro && <Text style={{ color: colors.perigo, marginVertical: 12 }}>{erro}</Text>}
    {selecionados.length === 0 && <View style={{ backgroundColor: colors.card, borderRadius: 16, padding: 22, borderWidth: 1, borderColor: colors.borda }}>
      <Ionicons name="checkmark-circle" size={28} color={colors.sucesso} />
      <Text style={{ color: colors.texto, fontWeight: "900", marginTop: 8 }}>Nenhum aviso encontrado</Text>
      <Text style={{ color: colors.textoSuave, marginTop: 5 }}>Não há ocorrências para esse filtro com os dados disponíveis.</Text>
    </View>}
    {selecionados.map((a) => <Pressable key={a.id} onPress={() => router.push(a.rota)} accessibilityRole="button"
      accessibilityLabel={`${a.titulo}. ${a.descricao}. Abrir área correspondente.`}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.card,
        borderWidth: 1, borderColor: a.categoria === "vencido" ? colors.perigo : colors.borda,
        padding: 16, borderRadius: 16, marginBottom: 10, opacity: pressed ? 0.8 : 1 })}>
      <Ionicons name={icone(a.categoria)} size={25} color={a.categoria === "vencido" ? colors.perigo : colors.principal} />
      <View style={{ flex: 1 }}><Text style={{ fontWeight: "900", color: colors.texto, fontSize: 15 }}>{a.titulo}</Text>
        <Text style={{ color: colors.textoSuave, fontSize: 13, lineHeight: 20, marginTop: 5 }}>{a.descricao}</Text></View>
      <Ionicons name="chevron-forward" size={20} color={colors.textoMedio} />
    </Pressable>)}
  </ScrollView>;
}
