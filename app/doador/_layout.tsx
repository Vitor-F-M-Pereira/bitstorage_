import { Alert } from "../../services/alertaUniversal";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Drawer } from "expo-router/drawer";
import { DrawerContentScrollView, DrawerItem, DrawerItemList } from "@react-navigation/drawer";
import { onAuthStateChanged, reload, signOut, User } from "firebase/auth";
import { doc, getDoc, onSnapshot } from "firebase/firestore";
import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Platform, Text, View, useWindowDimensions } from "react-native";

import SeletorTema from "../../components/SeletorTema";
import VerificarEmail from "../../components/VerificarEmail";
import { DoadorContext, PerfilDoador } from "../../services/DoadorContext";
import { auth, db } from "../../services/firebaseConfig";
import { colors , useThemeRevision} from "../../styles/globalStyles";

type Estado = "carregando" | "verificar" | "ok";

type NomeIcone = React.ComponentProps<typeof Ionicons>["name"];

function icone(ativo: NomeIcone, inativo: NomeIcone) {
  return ({ color, size, focused }: { color: string; size: number; focused: boolean }) => (
    <Ionicons name={focused ? ativo : inativo} size={size} color={color} />
  );
}

export default function DoadorLayout() {
  useThemeRevision();
  const { width } = useWindowDimensions();
  const desktop = Platform.OS === "web" && width >= 1120;
  const [estado, setEstado] = useState<Estado>("carregando");
  const [usuario, setUsuario] = useState<User | null>(null);
  const [perfil, setPerfil] = useState<PerfilDoador | null>(null);
  const [saindo, setSaindo] = useState(false);

  const sair = async () => {
    if (saindo) return;
    try {
      setSaindo(true);
      await signOut(auth);
      router.replace("/entrar-doador");
    } catch {
      setSaindo(false);
      Alert.alert("Erro", "Não foi possível sair da conta. Tente novamente.");
    }
  };

  useEffect(() => {
    let pararStatus: (() => void) | undefined;
    const cancelar = onAuthStateChanged(auth, async (u) => {
      pararStatus?.();
      pararStatus = undefined;
      if (!u) {
        router.replace("/entrar-doador");
        return;
      }

      try {
        const snap = await getDoc(doc(db, "usuarios", u.uid));

        if (!snap.exists()) {
          await signOut(auth);
          router.replace("/entrar-doador");
          return;
        }

        const dados = snap.data();
        const tipo = String(dados.tipoUsuario || "").toLowerCase();

        if (dados.ativo === false) {
          await signOut(auth);
          Alert.alert(
            "Conta desativada",
            "Fale com a equipe da Casa da Criança para reativar."
          );
          router.replace("/entrar-doador");
          return;
        }

        if (tipo !== "doador") {
          router.replace("/(tabs)");
          return;
        }

        setUsuario(u);
        setPerfil({
          uid: u.uid,
          nome: String(dados.nome || "Doador"),
          email: String(dados.email || u.email || ""),
          telefone: String(dados.telefone || ""),
        });
        await reload(u);
        setEstado(u.emailVerified ? "ok" : "verificar");
        // Se o administrador inativar a conta enquanto o doador já está logado,
        // retira o acesso visual imediatamente (sem aguardar novo login).
        pararStatus = onSnapshot(doc(db, "usuarios", u.uid), (atual) => {
          if (!atual.exists() || atual.data().ativo === false) {
            void signOut(auth).finally(() => router.replace("/entrar-doador"));
          }
        }, () => {});
      } catch (error) {
        console.log(error);
        router.replace("/entrar-doador");
      }
    });

    return () => { cancelar(); pararStatus?.(); };
  }, []);

  const valor = useMemo(
    () =>
      perfil
        ? {
            perfil,
            atualizarPerfil: (dados: Partial<PerfilDoador>) =>
              setPerfil((atual) => (atual ? { ...atual, ...dados } : atual)),
          }
        : null,
    [perfil]
  );

  if (estado === "carregando" || !perfil || !usuario || !valor) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.fundo,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <ActivityIndicator
          size="large"
          color={colors.principal}
          accessibilityLabel="Carregando área do doador"
        />
        <Text style={{ marginTop: 10, color: colors.textoSuave }}>Carregando...</Text>
      </View>
    );
  }

  if (estado === "verificar") {
    return (
      <VerificarEmail
        usuario={usuario}
        aoConfirmar={() => setEstado("ok")}
        aoSair={() => router.replace("/entrar-doador")}
      />
    );
  }

  return (
    <DoadorContext.Provider value={valor}>
      <Drawer
        drawerContent={(props) => (
          <DrawerContentScrollView {...props} contentContainerStyle={{ flexGrow: 1, backgroundColor: colors.fundo }}>
            <View style={{ margin: 12, marginTop: 18, borderRadius: 18, padding: 18, backgroundColor: colors.heroFundo }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <Ionicons name="person-circle-outline" size={42} color={colors.heroSuave} />
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{ fontSize: 18, color: colors.textoClaro, fontWeight: "900" }}>{perfil.nome}</Text>
                  <Text numberOfLines={1} style={{ color: colors.heroSuave, fontSize: 12, marginTop: 2 }}>{perfil.email}</Text>
                </View>
              </View>
              <Text style={{ marginTop: 12, color: colors.heroSuave, fontWeight: "800" }}>Área do Doador</Text>
            </View>
            <DrawerItemList {...props} />
            <View style={{ marginTop: "auto", borderTopWidth: 1, borderTopColor: colors.borda, marginHorizontal: 10, paddingTop: 8, paddingBottom: 12 }}>
              <SeletorTema />
              <DrawerItem
                label={saindo ? "Saindo..." : "Sair da conta"}
                icon={({ size }) => <Ionicons name="log-out-outline" size={size} color={colors.perigo} />}
                labelStyle={{ color: colors.perigo, fontWeight: "800", fontSize: 15 }}
                onPress={sair}
              />
            </View>
          </DrawerContentScrollView>
        )}
        screenOptions={{
          headerShown: !desktop,
          drawerType: desktop ? "permanent" : "front",
          swipeEnabled: !desktop,
          sceneStyle: { backgroundColor: colors.fundo },
          headerStyle: { backgroundColor: colors.card, borderBottomColor: colors.borda, borderBottomWidth: 1, elevation: 0, shadowOpacity: 0 },
          headerTintColor: colors.principalEscuro,
          headerTitleAlign: "center",
          headerTitleStyle: { color: colors.principalEscuro, fontSize: 18, fontWeight: "900" },
          drawerStyle: { backgroundColor: colors.fundo, width: desktop ? 275 : 290 },
          drawerActiveTintColor: colors.textoClaro,
          drawerActiveBackgroundColor: colors.principal,
          drawerInactiveTintColor: colors.textoMedio,
          drawerItemStyle: { borderRadius: 14, minHeight: 48, justifyContent: "center", marginHorizontal: 10, marginVertical: 4 },
          drawerLabelStyle: { fontSize: 15, fontWeight: "800" },
        }}
      >
        <Drawer.Screen name="index" options={{ title: "Início", drawerLabel: "Início", drawerIcon: icone("home", "home-outline") }} />
        <Drawer.Screen name="doar" options={{ title: "Nova doação", drawerLabel: "Fazer doação", drawerIcon: icone("heart", "heart-outline") }} />
        <Drawer.Screen name="historico" options={{ title: "Histórico de doações", drawerLabel: "Minhas doações", drawerIcon: icone("time", "time-outline") }} />
        <Drawer.Screen name="perfil" options={{ title: "Meu perfil", drawerLabel: "Meu perfil", drawerIcon: icone("person", "person-outline") }} />
        <Drawer.Screen name="analise" options={{ title: "Análise de doações", drawerItemStyle: { display: "none" } }} />
      </Drawer>
    </DoadorContext.Provider>
  );
}
