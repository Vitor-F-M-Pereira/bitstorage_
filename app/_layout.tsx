import { Stack } from "expo-router";
import React, { useEffect, useState } from "react";
import "react-native-reanimated";
import { ActivityIndicator, Platform, Text, View } from "react-native";
import { browserSessionPersistence, inMemoryPersistence, onAuthStateChanged, setPersistence } from "firebase/auth";
import { auth } from "../services/firebaseConfig";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { apagarConversaWeb } from "../services/AssistenteSessao";
import AlertaGlobal from "../components/AlertaGlobal";
import FeedbackGlobal from "../components/FeedbackGlobal";

export default function RootLayout() {
  const [sessaoPronta, setSessaoPronta] = useState(Platform.OS !== "web");
  const [erroSessao, setErroSessao] = useState(false);
  useEffect(() => {
    if (Platform.OS !== "web") return;
    let ativo = true;
    setPersistence(auth, browserSessionPersistence)
      .catch(async (erro) => {
        console.error("Sessão de aba indisponível; tentando sessão apenas em memória:", erro);
        try { await setPersistence(auth, inMemoryPersistence); }
        catch (falha) { console.error("Não foi possível inicializar sessão segura:", falha); if (ativo) setErroSessao(true); }
      })
      .finally(() => { if (ativo) setSessaoPronta(true); });
    return () => { ativo = false; };
  }, []);
  useEffect(() => {
    const parar = onAuthStateChanged(auth, (usuario) => { if (!usuario) apagarConversaWeb(); });
    return () => parar();
  }, []);
  if (!sessaoPronta) return <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}><ActivityIndicator /></View>;
  if (erroSessao) return <View style={{ flex: 1, justifyContent: "center", padding: 24 }}><Text>Não foi possível iniciar uma sessão segura. Feche e abra o aplicativo novamente.</Text></View>;
  return (
    <SafeAreaProvider>
    <SafeAreaView style={{ flex: 1 }} edges={["bottom", "left", "right"]}>
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="login" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="entrar-doador" />
      <Stack.Screen name="doador" />
    </Stack>
    <AlertaGlobal />
    <FeedbackGlobal />
    </SafeAreaView>
    </SafeAreaProvider>
  );
}