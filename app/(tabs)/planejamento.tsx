import ScrollFormulario from "../../components/ScrollFormulario";
import { Ionicons } from "@expo/vector-icons";
import { onAuthStateChanged } from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import PageHeader from "../../components/PageHeader";
import { auth, db } from "../../services/firebaseConfig";
import {
  analisarIngredientes,
  dataISOlocal,
  ItemDeEstoque,
  segundaDaSemana,
  verificarIngrediente,
} from "../../services/planejamentoUtils";
import { colors , useThemeRevision} from "../../styles/globalStyles";

type Refeicao = {
  id: string;
  data: string;
  semana: string;
  titulo: string;
  ingredientesTexto: string;
  observacoes: string;
  criadoPor?: string;
};

const DIAS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const dataHoje = () => dataISOlocal(new Date());
const inicioMes = (data: Date) => new Date(data.getFullYear(), data.getMonth(), 1);
const dataPeloISO = (valor: string) => {
  const [ano, mes, dia] = valor.split("-").map(Number);
  return new Date(ano, mes - 1, dia);
};
const dataPorExtenso = (valor: string) =>
  dataPeloISO(valor).toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

const campo = {
  backgroundColor: colors.card,
  borderWidth: 1,
  borderColor: colors.bordaCampo,
  borderRadius: 12,
  paddingHorizontal: 13,
  paddingVertical: 12,
  color: colors.texto,
  marginBottom: 12,
  minHeight: 48,
} as const;

export default function PlanejamentoCozinha() {
  useThemeRevision();
  const formularioRef = useRef<ScrollView>(null);
  const ajustarCampo = () => {
    const campoFocado = TextInput.State.currentlyFocusedInput?.();
    if (!campoFocado || Platform.OS === "web") return;
    requestAnimationFrame(() => {
      try { (formularioRef.current as any)?.scrollResponderScrollNativeHandleToKeyboard?.(campoFocado, 160, true); }
      catch { /* Se o calendário mudou durante o foco, não precisa rolar. */ }
    });
  };
  const [mes, setMes] = useState(() => inicioMes(new Date()));
  const [diaEscolhido, setDiaEscolhido] = useState(dataHoje);
  const [refeicoes, setRefeicoes] = useState<Refeicao[]>([]);
  const [estoque, setEstoque] = useState<ItemDeEstoque[]>([]);
  const [perfil, setPerfil] = useState("");
  const [verificandoPerfil, setVerificandoPerfil] = useState(true);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [editando, setEditando] = useState<string | null>(null);
  const [excluindo, setExcluindo] = useState<string | null>(null);
  const [titulo, setTitulo] = useState("");
  const [ingredientesTexto, setIngredientesTexto] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [mostrarDetalhes, setMostrarDetalhes] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const autorizada = perfil === "administrador" || perfil === "cozinheiro";
  const semanaEscolhida = dataISOlocal(segundaDaSemana(dataPeloISO(diaEscolhido)));
  const primeiroDiaMes = inicioMes(mes);
  const ultimoDiaMes = new Date(mes.getFullYear(), mes.getMonth() + 1, 0);
  const primeiraSemana = dataISOlocal(segundaDaSemana(primeiroDiaMes));
  const ultimaSemana = dataISOlocal(segundaDaSemana(ultimoDiaMes));

  // A coleção antiga é mantida. Uma consulta traz as 4–6 semanas que
  // atravessam o mês, inclusive as refeições nos dias das bordas.
  useEffect(() => {
    const cancelarAuth = onAuthStateChanged(auth, async (usuario) => {
      if (!usuario) {
        setPerfil("");
        setVerificandoPerfil(false);
        return;
      }
      try {
        const snapshot = await getDoc(doc(db, "usuarios", usuario.uid));
        setPerfil(snapshot.exists() && snapshot.data().ativo !== false
          ? String(snapshot.data().tipoUsuario || "").trim().toLowerCase()
          : "");
      } catch {
        setPerfil("");
      } finally {
        setVerificandoPerfil(false);
      }
    });
    return () => cancelarAuth();
  }, []);

  useEffect(() => {
    setCarregando(true);
    setErro("");
    const consulta = query(
      collection(db, "planejamento_cozinha"),
      where("semana", ">=", primeiraSemana),
      where("semana", "<=", ultimaSemana)
    );
    return onSnapshot(
      consulta,
      (snapshot) => {
        setRefeicoes(snapshot.docs.map((documento) => ({
          ...(documento.data() as Omit<Refeicao, "id">),
          id: documento.id,
        })));
        setCarregando(false);
      },
      (falha) => {
        console.warn("Erro ao consultar planejamento:", falha);
        setErro("Não foi possível consultar o planejamento. Verifique a conexão e as regras do Firestore.");
        setCarregando(false);
      }
    );
  }, [primeiraSemana, ultimaSemana]);

  useEffect(() => {
    return onSnapshot(
      collection(db, "alimentos"),
      (snapshot) => setEstoque(snapshot.docs.map((documento) => documento.data() as ItemDeEstoque)),
      (falha) => console.warn("Estoque indisponível no planejamento:", falha)
    );
  }, []);

  const calendario = useMemo(() => {
    const deslocamento = (primeiroDiaMes.getDay() + 6) % 7;
    const totalDias = ultimoDiaMes.getDate();
    const quantidadeCelulas = Math.ceil((deslocamento + totalDias) / 7) * 7;
    return Array.from({ length: quantidadeCelulas }, (_, indice) => {
      const dia = indice - deslocamento + 1;
      return dia >= 1 && dia <= totalDias
        ? { dia, data: dataISOlocal(new Date(mes.getFullYear(), mes.getMonth(), dia)) }
        : null;
    });
  }, [mes.getFullYear(), mes.getMonth()]);

  const refeicoesDia = useMemo(
    () => refeicoes.filter((refeicao) => refeicao.data === diaEscolhido)
      .sort((a, b) => a.titulo.localeCompare(b.titulo, "pt-BR")),
    [refeicoes, diaEscolhido]
  );
  const contagemDias = useMemo(() => {
    const mapa: Record<string, number> = {};
    refeicoes.forEach((refeicao) => { mapa[refeicao.data] = (mapa[refeicao.data] || 0) + 1; });
    return mapa;
  }, [refeicoes]);
  const ingredientes = useMemo(() => analisarIngredientes(ingredientesTexto), [ingredientesTexto]);

  const limparFormulario = () => {
    setEditando(null);
    setTitulo("");
    setIngredientesTexto("");
    setObservacoes("");
    setMostrarDetalhes(false);
    setExcluindo(null);
  };
  const escolherDia = (valor: string) => {
    setDiaEscolhido(valor);
    limparFormulario();
    setAviso("");
    setErro("");
  };
  const trocarMes = (deslocamento: number) => {
    const novoMes = new Date(mes.getFullYear(), mes.getMonth() + deslocamento, 1);
    setMes(novoMes);
    escolherDia(dataISOlocal(novoMes));
  };
  const irParaHoje = () => {
    const hoje = new Date();
    setMes(inicioMes(hoje));
    escolherDia(dataISOlocal(hoje));
  };

  const editar = (refeicao: Refeicao) => {
    setDiaEscolhido(refeicao.data);
    setEditando(refeicao.id);
    setTitulo(refeicao.titulo);
    setIngredientesTexto(refeicao.ingredientesTexto || "");
    setObservacoes(refeicao.observacoes || "");
    setMostrarDetalhes(Boolean(refeicao.ingredientesTexto || refeicao.observacoes));
    setExcluindo(null);
    setAviso("");
  };

  const salvar = async () => {
    if (!autorizada || salvando) return;
    setErro("");
    setAviso("");
    if (!titulo.trim()) {
      setErro("Escreva o que será servido nesse dia.");
      return;
    }
    if (titulo.length > 120 || ingredientesTexto.length > 3000 || observacoes.length > 600) {
      setErro("O texto informado está muito longo.");
      return;
    }
    if (ingredientes.some((item) => item.quantidade !== null && (!Number.isFinite(item.quantidade) || item.quantidade <= 0))) {
      setErro("As quantidades dos ingredientes devem ser maiores que zero.");
      return;
    }
    const dados = {
      data: diaEscolhido,
      semana: semanaEscolhida,
      titulo: titulo.trim(),
      ingredientesTexto: ingredientesTexto.trim(),
      observacoes: observacoes.trim(),
      atualizadoEm: serverTimestamp(),
      atualizadoPor: auth.currentUser?.uid || "",
    };
    try {
      setSalvando(true);
      if (editando) {
        await updateDoc(doc(db, "planejamento_cozinha", editando), dados);
      } else {
        await addDoc(collection(db, "planejamento_cozinha"), {
          ...dados,
          criadoEm: serverTimestamp(),
          criadoPor: auth.currentUser?.uid || "",
        });
      }
      limparFormulario();
      setAviso("Planejamento salvo com sucesso.");
    } catch (falha) {
      console.error("Erro ao salvar planejamento:", falha);
      setErro("Não foi possível salvar. Confira sua conexão e as permissões do Firestore.");
    } finally {
      setSalvando(false);
    }
  };

  const remover = async (refeicao: Refeicao) => {
    if (!autorizada || salvando) return;
    setSalvando(true);
    setErro("");
    try {
      await deleteDoc(doc(db, "planejamento_cozinha", refeicao.id));
      if (editando === refeicao.id) limparFormulario();
      setExcluindo(null);
      setAviso("Refeição excluída do planejamento.");
    } catch (falha) {
      console.error("Erro ao excluir refeição:", falha);
      setErro("Não foi possível excluir a refeição.");
    } finally {
      setSalvando(false);
    }
  };

  if (verificandoPerfil) {
    return <View style={{ flex: 1, justifyContent: "center" }}><ActivityIndicator color={colors.principal} /></View>;
  }
  if (!autorizada) {
    return <View style={{ flex: 1, backgroundColor: colors.fundo, padding: 24 }}>
      <Text style={{ color: colors.perigo, fontWeight: "700" }}>Acesso restrito à equipe da cozinha.</Text>
    </View>;
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.fundo }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
    <ScrollFormulario
      ref={formularioRef}
      style={{ flex: 1, backgroundColor: colors.fundo }}
      contentContainerStyle={{ padding: 18, paddingBottom: 160, maxWidth: 960, width: "100%", alignSelf: "center" }}
      keyboardShouldPersistTaps="handled"
    >
      <PageHeader
        titulo="Planejamento da cozinha"
        subtitulo="Escolha uma data no calendário e organize o que será servido."
        icone="calendar"
        tom="principal"
      />

      <View style={{ backgroundColor: colors.card, borderWidth: 1, borderColor: colors.borda, borderRadius: 20, padding: 14, marginBottom: 16 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Mês anterior"
            onPress={() => trocarMes(-1)}
            style={{ width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.menta }}
          >
            <Ionicons name="chevron-back" size={22} color={colors.principal} />
          </Pressable>
          <Text style={{ fontSize: 18, fontWeight: "900", color: colors.principalEscuro, textTransform: "capitalize" }}>
            {mes.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Próximo mês"
            onPress={() => trocarMes(1)}
            style={{ width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.menta }}
          >
            <Ionicons name="chevron-forward" size={22} color={colors.principal} />
          </Pressable>
        </View>

        <View style={{ flexDirection: "row" }}>
          {DIAS.map((nome) => <View key={nome} style={{ flex: 1, alignItems: "center", paddingVertical: 6 }}>
            <Text style={{ fontSize: 12, fontWeight: "800", color: colors.textoMedio }}>{nome}</Text>
          </View>)}
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {calendario.map((celula, indice) => {
            const selecionado = celula?.data === diaEscolhido;
            const hoje = celula?.data === dataHoje();
            const possuiRefeicao = celula ? (contagemDias[celula.data] || 0) > 0 : false;
            return (
              <View key={celula?.data || `vazio-${indice}`} style={{ width: `${100 / 7}%` as const, padding: 3 }}>
                {celula ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Dia ${celula.dia}${possuiRefeicao ? ", com refeições planejadas" : ""}`}
                    accessibilityState={{ selected: Boolean(selecionado) }}
                    onPress={() => escolherDia(celula.data)}
                    style={{
                      height: 50,
                      alignItems: "center",
                      justifyContent: "center",
                      borderRadius: 12,
                      backgroundColor: selecionado ? colors.principal : hoje ? colors.principalMuitoClaro : colors.card,
                      borderWidth: hoje && !selecionado ? 1 : 0,
                      borderColor: colors.principal,
                    }}
                  >
                    <Text style={{ fontSize: 15, fontWeight: selecionado || hoje ? "900" : "600", color: selecionado ? colors.textoClaro : colors.texto }}>
                      {celula.dia}
                    </Text>
                    <View style={{ marginTop: 4, width: 5, height: 5, borderRadius: 3, backgroundColor: possuiRefeicao ? (selecionado ? colors.textoClaro : colors.sucesso) : "transparent" }} />
                  </Pressable>
                ) : <View style={{ height: 50 }} />}
              </View>
            );
          })}
        </View>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingTop: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: colors.sucesso }} />
            <Text style={{ fontSize: 12, color: colors.textoSuave }}>Dia com refeição</Text>
          </View>
          <Pressable accessibilityRole="button" onPress={irParaHoje} style={{ paddingVertical: 8, paddingHorizontal: 12 }}>
            <Text style={{ color: colors.principal, fontWeight: "800" }}>Ir para hoje</Text>
          </Pressable>
        </View>
      </View>

      <View style={{ backgroundColor: colors.card, borderWidth: 1, borderColor: colors.borda, borderRadius: 18, padding: 16, marginBottom: 14 }}>
        <Text style={{ fontSize: 18, fontWeight: "900", color: colors.principalEscuro, textTransform: "capitalize" }}>
          {dataPorExtenso(diaEscolhido)}
        </Text>
        <Text style={{ fontSize: 13, color: colors.textoSuave, marginTop: 5, marginBottom: 14 }}>
          {refeicoesDia.length === 0 ? "Nenhuma refeição planejada para este dia." : `${refeicoesDia.length} refeição(ões) planejada(s)`}
        </Text>
        {carregando && <ActivityIndicator color={colors.principal} />}
        {refeicoesDia.map((refeicao) => (
          <View key={refeicao.id} style={{ backgroundColor: colors.cardSuave, borderRadius: 12, padding: 13, borderWidth: 1, borderColor: colors.borda, marginBottom: 10 }}>
            <Text style={{ fontWeight: "900", fontSize: 16, color: colors.texto }}>{refeicao.titulo}</Text>
            {analisarIngredientes(refeicao.ingredientesTexto || "").map((ingrediente, indice) => {
              const disponibilidade = verificarIngrediente(ingrediente, estoque);
              return <Text key={`${refeicao.id}-${indice}`} style={{ fontSize: 12, marginTop: 5, color: disponibilidade.estado === "disponivel" ? colors.sucesso : disponibilidade.estado === "ausente" ? colors.perigo : colors.alerta }}>
                {ingrediente.nome}{ingrediente.quantidade !== null ? ` (${ingrediente.quantidade} ${ingrediente.unidade})` : ""} · {disponibilidade.estado === "disponivel" ? "Disponível" : disponibilidade.estado === "insuficiente" ? "Quantidade insuficiente" : disponibilidade.estado === "conferir" ? "Conferir unidade/validade" : "Não encontrado"}
              </Text>;
            })}
            {!!refeicao.observacoes && <Text style={{ color: colors.textoSuave, fontSize: 13, marginTop: 6 }}>{refeicao.observacoes}</Text>}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 16, marginTop: 14, flexWrap: "wrap" }}>
              <Pressable accessibilityRole="button" disabled={salvando} onPress={() => editar(refeicao)} style={{ paddingVertical: 6 }}>
                <Text style={{ color: colors.principal, fontWeight: "800" }}>Editar</Text>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={salvando} onPress={() => setExcluindo(refeicao.id)} style={{ paddingVertical: 6 }}>
                <Text style={{ color: colors.perigo, fontWeight: "800" }}>Excluir</Text>
              </Pressable>
            </View>
            {excluindo === refeicao.id && <View style={{ marginTop: 10, borderTopWidth: 1, borderColor: colors.borda, paddingTop: 10 }}>
              <Text style={{ color: colors.textoMedio, marginBottom: 10 }}>Excluir esta refeição do planejamento?</Text>
              <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
                <Pressable onPress={() => remover(refeicao)} disabled={salvando} style={{ padding: 11, backgroundColor: colors.perigo, borderRadius: 10 }}>
                  <Text style={{ color: colors.textoClaro, fontWeight: "800" }}>Confirmar exclusão</Text>
                </Pressable>
                <Pressable onPress={() => setExcluindo(null)} style={{ padding: 11 }}>
                  <Text style={{ color: colors.textoMedio, fontWeight: "800" }}>Cancelar</Text>
                </Pressable>
              </View>
            </View>}
          </View>
        ))}
      </View>

      <View style={{ backgroundColor: colors.card, borderWidth: 1, borderColor: colors.borda, borderRadius: 18, padding: 16 }}>
        <Text style={{ fontSize: 18, fontWeight: "900", color: colors.principalEscuro, marginBottom: 6 }}>
          {editando ? "Editar o que será servido" : "Planejar o que será servido"}
        </Text>
        <Text style={{ color: colors.textoSuave, marginBottom: 14 }}>
          {diaEscolhido.split("-").reverse().join("/")}
        </Text>
        <Text style={{ color: colors.textoMedio, fontWeight: "700", marginBottom: 6 }}>O que será servido?</Text>
        <TextInput
          accessibilityLabel="O que será servido"
          placeholder="Ex.: Arroz, feijão, frango e salada"
          placeholderTextColor={colors.textoSuave}
          value={titulo}
          onChangeText={setTitulo}
          returnKeyType="done"
          style={campo}
          maxLength={120}
        />
        <Pressable accessibilityRole="button" onPress={() => setMostrarDetalhes(!mostrarDetalhes)} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 48, marginBottom: 6 }}>
          <Text style={{ color: colors.principal, fontWeight: "800" }}>Ingredientes e observações (opcional)</Text>
          <Ionicons name={mostrarDetalhes ? "chevron-up" : "chevron-down"} size={20} color={colors.principal} />
        </Pressable>
        {mostrarDetalhes && <View>
          <Text style={{ color: colors.textoMedio, marginBottom: 6 }}>Ingredientes (um por linha)</Text>
          <TextInput
            onFocus={ajustarCampo}
            value={ingredientesTexto}
            onChangeText={setIngredientesTexto}
            placeholder={"Arroz;2;kg\nFeijão;1;kg\nCenoura"}
            placeholderTextColor={colors.textoSuave}
            style={[campo, { height: 116, textAlignVertical: "top" }]}
            multiline
          />
          <Text style={{ fontSize: 12, color: colors.textoSuave, marginTop: -4, marginBottom: 12 }}>
            Use Produto;Quantidade;Unidade ou apenas o nome. As quantidades são verificadas, mas não são reservadas.
          </Text>
          {ingredientes.map((ingrediente, indice) => {
            const disponibilidade = verificarIngrediente(ingrediente, estoque);
            return <Text key={`${ingrediente.nome}-${indice}`} style={{ fontSize: 12, marginBottom: 5, color: disponibilidade.estado === "disponivel" ? colors.sucesso : colors.alerta }}>
              {ingrediente.nome}: {disponibilidade.estado === "disponivel" ? "disponível" : disponibilidade.estado === "ausente" ? "não encontrado" : disponibilidade.estado === "insuficiente" ? "quantidade insuficiente" : "conferir unidade/validade"}
            </Text>;
          })}
          <Text style={{ color: colors.textoMedio, marginTop: 10, marginBottom: 6 }}>Observações</Text>
          <TextInput
            onFocus={ajustarCampo}
            value={observacoes}
            onChangeText={setObservacoes}
            style={[campo, { minHeight: 64, textAlignVertical: "top" }]}
            multiline
            placeholder="Recados para a equipe"
            placeholderTextColor={colors.textoSuave}
            maxLength={600}
          />
        </View>}
        {!!erro && <Text accessibilityLiveRegion="polite" style={{ color: colors.perigo, marginBottom: 12 }}>{erro}</Text>}
        {!!aviso && <Text accessibilityLiveRegion="polite" style={{ color: colors.sucesso, marginBottom: 12 }}>{aviso}</Text>}
        <Pressable
          accessibilityRole="button"
          disabled={salvando}
          onPress={salvar}
          style={{ minHeight: 52, backgroundColor: colors.principal, borderRadius: 12, alignItems: "center", justifyContent: "center", opacity: salvando ? 0.6 : 1 }}
        >
          <Text style={{ color: colors.textoClaro, fontWeight: "900" }}>
            {salvando ? "Salvando..." : editando ? "Salvar alterações" : "Salvar refeição do dia"}
          </Text>
        </Pressable>
        {!!editando && <Pressable onPress={limparFormulario} style={{ padding: 13, alignItems: "center" }}>
          <Text style={{ color: colors.textoMedio, fontWeight: "800" }}>Cancelar edição</Text>
        </Pressable>}
      </View>
    </ScrollFormulario>
    </KeyboardAvoidingView>
  );
}
