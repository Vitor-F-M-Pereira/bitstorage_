import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { onAuthStateChanged } from "firebase/auth";
import { collection, doc, getDoc, onSnapshot } from "firebase/firestore";
import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import PageHeader from "../../components/PageHeader";
import { auth, db } from "../../services/firebaseConfig";
import { calcularIndicadores, type MovimentoIndicador } from "../../services/indicadoresOperacionais";
import { colors, styles , useThemeRevision} from "../../styles/globalStyles";

const meses = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const numero = (valor: number) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(valor);
function LinhaIndicador({ titulo, quantidade, maximo, cor }: { titulo: string; quantidade: number; maximo: number; cor: string }) {
  return <View style={{ marginTop: 12 }}>
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}><Text style={{ color: colors.texto, fontSize: 14 }}>{titulo}</Text>
      <Text style={{ color: colors.texto, fontWeight: "900" }}>{numero(quantidade)}</Text></View>
    <View style={{ marginTop: 6, height: 9, borderRadius: 9, overflow: "hidden", backgroundColor: colors.cinza }}>
      <View style={{ width: `${maximo > 0 ? Math.min(100, quantidade / maximo * 100) : 0}%`, height: 9, borderRadius: 9, backgroundColor: cor }} />
    </View>
  </View>;
}
export default function Indicadores() {
  useThemeRevision();
  const agora = new Date();
  const [ano, setAno] = useState(agora.getFullYear());
  const [mes, setMes] = useState(agora.getMonth() + 1);
  const [perfil, setPerfil] = useState("");
  const [carregandoPerfil, setCarregandoPerfil] = useState(true);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [movimentacoes, setMovimentacoes] = useState<MovimentoIndicador[]>([]);
  useEffect(() => onAuthStateChanged(auth, async (usuario) => {
    if (!usuario) { setPerfil(""); setCarregandoPerfil(false); return; }
    try {
      const snap = await getDoc(doc(db, "usuarios", usuario.uid));
      const dados = snap.exists() ? snap.data() : {};
      setPerfil(dados.ativo === false ? "" : String(dados.tipoUsuario || "").toLowerCase());
    } catch { setPerfil(""); }
    finally { setCarregandoPerfil(false); }
  }), []);
  useEffect(() => {
    if (perfil !== "administrador") { setCarregando(false); return; }
    const parar = onSnapshot(collection(db, "movimentacoes"), (snap) => {
      setMovimentacoes(snap.docs.map((d) => ({ id: d.id, ...d.data() } as MovimentoIndicador)));
      setCarregando(false); setErro("");
    }, () => { setCarregando(false); setErro("Não foi possível consultar os registros de movimentação."); });
    return parar;
  }, [perfil]);
  const dados = useMemo(() => calcularIndicadores(movimentacoes, ano, mes), [movimentacoes, ano, mes]);
  const mudarMes = (offset: number) => { const d = new Date(ano, mes - 1 + offset, 1); setAno(d.getFullYear()); setMes(d.getMonth() + 1); };
  if (carregandoPerfil || (perfil === "administrador" && carregando)) return <View style={styles.container}><ActivityIndicator color={colors.principal} /></View>;
  if (perfil !== "administrador") return <View style={styles.container}><PageHeader titulo="Acesso restrito" subtitulo="Indicadores disponíveis somente para administradores." icone="lock-closed" tom="perigo" /></View>;
  return <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 130 }}>
    <PageHeader titulo="Indicadores da despensa" subtitulo="Consumo e descarte registrados no Histórico, por mês e unidade." icone="bar-chart" tom="secundario" />
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 17, borderRadius: 14, backgroundColor: colors.card, padding: 12 }}>
      <Pressable accessibilityLabel="Mês anterior" accessibilityRole="button" onPress={() => mudarMes(-1)} style={{ minWidth: 48, minHeight: 48, justifyContent: "center", alignItems: "center" }}><Ionicons name="chevron-back" color={colors.principalEscuro} size={26} /></Pressable>
      <Text style={{ color: colors.principalEscuro, fontSize: 17, fontWeight: "900" }}>{meses[mes - 1]} de {ano}</Text>
      <Pressable accessibilityLabel="Próximo mês" accessibilityRole="button" onPress={() => mudarMes(1)} style={{ minWidth: 48, minHeight: 48, justifyContent: "center", alignItems: "center" }}><Ionicons name="chevron-forward" color={colors.principalEscuro} size={26} /></Pressable>
    </View>
    {!!erro && <Text style={{ color: colors.perigo, marginBottom: 12 }}>{erro}</Text>}
    <View style={{ padding: 16, borderRadius: 16, borderWidth: 1, borderColor: colors.borda, backgroundColor: colors.card, marginBottom: 14 }}>
      <Text style={{ color: colors.principalEscuro, fontWeight: "900", fontSize: 21 }}>{dados.descartesRegistrados} descarte(s) no período</Text>
      <Text style={{ color: colors.textoSuave, marginTop: 6 }}>{dados.totalRegistros} movimentação(ões) • {dados.registrosSimulados} dado(s) fictício(s) identificado(s)</Text>
    </View>
    {dados.grupos.length === 0 && <View style={{ backgroundColor: colors.card, borderRadius: 16, padding: 20 }}>
      <Text style={{ color: colors.texto, fontWeight: "800" }}>Nenhum registro no período</Text>
      <Text style={{ color: colors.textoSuave, marginTop: 6 }}>Os dados aparecerão após registrar movimentações neste mês.</Text>
    </View>}
    {dados.grupos.map((grupo) => {
      const limite = Math.max(grupo.entradas, grupo.consumos, grupo.descartes);
      return <View key={grupo.unidade} style={{ padding: 17, borderRadius: 16, borderWidth: 1, borderColor: colors.borda, backgroundColor: colors.card, marginBottom: 12 }}>
        <Text style={{ color: colors.principalEscuro, fontSize: 19, fontWeight: "900" }}>Valores em {grupo.unidade}</Text>
        <LinhaIndicador titulo="Entradas" quantidade={grupo.entradas} maximo={limite} cor={colors.sucesso} />
        <LinhaIndicador titulo="Consumo" quantidade={grupo.consumos} maximo={limite} cor={colors.secundario} />
        <LinhaIndicador titulo="Descarte" quantidade={grupo.descartes} maximo={limite} cor={colors.perigo} />
        <Text style={{ color: colors.textoSuave, fontSize: 12, marginTop: 9 }}>{grupo.lotesDescartados} lote(s) descartado(s). Barras comparáveis apenas dentro desta unidade.</Text>
      </View>;
    })}
    {dados.maioresDescartes.length > 0 && <View style={{ borderWidth: 1, borderColor: colors.borda, borderRadius: 16, backgroundColor: colors.card, padding: 17, marginBottom: 14 }}>
      <Text style={{ color: colors.principalEscuro, fontSize: 17, fontWeight: "900", marginBottom: 10 }}>Itens com descarte registrado</Text>
      {dados.maioresDescartes.map((x) => <Text key={`${x.nome}-${x.unidade}`} style={{ color: colors.texto, marginVertical: 5 }}>• {x.nome}: {numero(x.quantidade)} {x.unidade}</Text>)}
    </View>}
    <Text style={{ fontSize: 12, lineHeight: 19, color: colors.textoSuave, marginBottom: 16 }}>Os valores mostram movimentações registradas e podem não incluir perdas antigas ou não cadastradas. Não representam uma taxa total de desperdício. Não são somadas unidades diferentes.</Text>
    <Pressable accessibilityRole="button" accessibilityLabel="Abrir histórico de movimentações" onPress={() => router.push("/historico")} style={{ borderRadius: 14, backgroundColor: colors.principal, padding: 15, minHeight: 48, alignItems: "center" }}>
      <Text style={{ color: colors.textoClaro, fontWeight: "900" }}>Conferir Histórico</Text>
    </Pressable>
  </ScrollView>;
}
