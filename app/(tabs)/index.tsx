import { router } from "expo-router";
import { onAuthStateChanged } from "firebase/auth";
import { collection, doc, getDoc, onSnapshot } from "firebase/firestore";
import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";

import HeroCard from "../../components/HeroCard";
import PainelPrioridades from "../../components/PainelPrioridades";
import StatTile from "../../components/StatTile";
import { auth, db } from "../../services/firebaseConfig";
import { agruparProdutos, diasAteVencer, estoqueBaixoAgrupado, loteDescartado } from "../../services/lotesEstoque";
import { colors, styles, useThemeRevision } from "../../styles/globalStyles";
import ModoCozinha from "./modo-cozinha";

type Produto = { id: string; nome?: string; quantidade?: number; validade?: string; situacaoLote?: string;[chave: string]: any };

/**
 * Uma entrada única para cada perfil:
 * - Cozinheiro: painel prático da cozinha, sem rota extra ou cardápio administrativo.
 * - Administrador: visão sucinta do estoque e ações administrativas relevantes.
 */
export default function Inicio() {
  useThemeRevision();
  const [tipoUsuario, setTipoUsuario] = useState("");
  const [nomeUsuario, setNomeUsuario] = useState("");
  const [carregandoPerfil, setCarregandoPerfil] = useState(true);
  const [carregandoEstoque, setCarregandoEstoque] = useState(true);
  const [alimentos, setAlimentos] = useState<Produto[]>([]);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let montado = true;
    const parar = onAuthStateChanged(auth, async (usuario) => {
      if (!usuario) {
        if (montado) { setTipoUsuario(""); setCarregandoPerfil(false); }
        router.replace("/login");
        return;
      }
      try {
        const documento = await getDoc(doc(db, "usuarios", usuario.uid));
        if (!montado) return;
        const dados = documento.exists() ? documento.data() : {};
        setNomeUsuario(String(dados.nome || "Usuário"));
        setTipoUsuario(dados.ativo === false ? "" : String(dados.tipoUsuario || "").toLowerCase());
      } catch (erroConsulta) {
        if (montado) setErro("Não foi possível identificar o perfil. Entre novamente.");
        console.warn("Falha ao consultar perfil do início:", erroConsulta);
      } finally {
        if (montado) setCarregandoPerfil(false);
      }
    });
    return () => { montado = false; parar(); };
  }, []);

  useEffect(() => {
    // O cozinheiro tem sua própria consulta na tela inicial simplificada.
    // Não duplicar listeners ou carregar históricos desnecessários.
    if (tipoUsuario !== "administrador") return;
    setCarregandoEstoque(true);
    const parar = onSnapshot(collection(db, "alimentos"), (snapshot) => {
      setAlimentos(snapshot.docs.map((documento) => ({ id: documento.id, ...documento.data() })));
      setCarregandoEstoque(false);
      setErro("");
    }, () => {
      setCarregandoEstoque(false);
      setErro("Não foi possível consultar o estoque no momento.");
    });
    return () => parar();
  }, [tipoUsuario]);

  const resumo = useMemo(() => {
    const grupos = agruparProdutos(alimentos);
    const itensAtivos = alimentos.filter((item) => !loteDescartado(item) && Number(item.quantidade || 0) > 0);
    const vencidosOuProximos = itensAtivos.filter((item) => {
      const dias = diasAteVencer(item.validade);
      return dias !== null && dias <= 7;
    });
    const baixos = grupos.filter(estoqueBaixoAgrupado);
    return {
      produtos: grupos.length,
      alertas: vencidosOuProximos.length + baixos.length,
    };
  }, [alimentos]);

  if (carregandoPerfil) return <View style={[styles.container, { justifyContent: "center", alignItems: "center" }]}>
    <ActivityIndicator size="large" color={colors.principal} />
  </View>;

  // Substitui a antiga opção "Modo Cozinha" do menu.
  if (tipoUsuario === "cozinheiro") return <ModoCozinha comoInicio />;

  if (tipoUsuario !== "administrador") return <View style={[styles.container, { justifyContent: "center", padding: 24 }]}>
    <Text style={{ color: colors.perigo }}>{erro || "Seu perfil não tem acesso a esta área."}</Text>
  </View>;

  return <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 54 }}>
    <HeroCard
      titulo={`Olá, ${nomeUsuario}!`}
      subtitulo="Visão geral da despensa e das tarefas administrativas de hoje."
      icone="leaf"
    />
    {carregandoEstoque ? (
      <ActivityIndicator size="large" color={colors.principal} style={{ marginVertical: 28 }} />
    ) : (
      <>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 16 }}>
          <StatTile rotulo="Produtos no estoque" valor={resumo.produtos}
            icone="cube" tom="principal" onPress={() => router.push("/estoque")} />
          <StatTile rotulo="Pontos de atenção" valor={resumo.alertas}
            icone="alert-circle" tom={resumo.alertas ? "alerta" : "sucesso"}
            onPress={() => router.push("/avisos")} />
        </View>
        {!!erro && <Text style={{ color: colors.perigo, marginVertical: 10 }}>{erro}</Text>}
        <PainelPrioridades alimentos={alimentos} administrador />
      </>
    )}
  </ScrollView>;
}
