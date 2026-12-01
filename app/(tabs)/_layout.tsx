import { Alert } from "../../services/alertaUniversal";
import { Ionicons } from "@expo/vector-icons";
import {
  DrawerContentScrollView,
  DrawerItem,
} from "@react-navigation/drawer";
import { router } from "expo-router";
import { Drawer } from "expo-router/drawer";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Platform, Text, View, useWindowDimensions } from "react-native";

import { auth, db } from "../../services/firebaseConfig";
import { colors , useThemeRevision} from "../../styles/globalStyles";
import SeletorTema from "../../components/SeletorTema";
import AssistenteFlutuante from "../../components/AssistenteFlutuante";
import { AssistenteSessaoProvider } from "../../services/AssistenteSessao";

export default function DrawerLayout() {
  useThemeRevision();
  const { width } = useWindowDimensions();
  const desktop = Platform.OS === "web" && width >= 1120;
  const [tipoUsuario, setTipoUsuario] = useState("");
  const [nomeUsuario, setNomeUsuario] = useState("");
  const [emailUsuario, setEmailUsuario] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [saindo, setSaindo] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (usuario) => {
      if (!usuario) {
        router.replace("/login");
        setCarregando(false);
        return;
      }

      try {
        const usuarioRef = doc(db, "usuarios", usuario.uid);
        const usuarioSnap = await getDoc(usuarioRef);

        if (!usuarioSnap.exists()) {
          await signOut(auth);
          router.replace("/login");
          setCarregando(false);
          return;
        }

        const dados = usuarioSnap.data();
        const estaAtivo = dados.ativo !== false;

        if (!estaAtivo) {
          await signOut(auth);

          Alert.alert(
            "Acesso bloqueado",
            "Seu usuário está desativado. Procure um administrador."
          );

          router.replace("/login");
          setCarregando(false);
          return;
        }

        if (String(dados.tipoUsuario || "").toLowerCase() === "doador") {
          router.replace("/doador");
          setCarregando(false);
          return;
        }

        setNomeUsuario(dados.nome || "Usuário");
        setEmailUsuario(dados.email || usuario.email || "");
        setTipoUsuario(String(dados.tipoUsuario || "cozinheiro").toLowerCase());
      } catch (error) {
        console.log(error);
        await signOut(auth);
        router.replace("/login");
      } finally {
        setCarregando(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const sair = async () => {
    if (saindo) return;

    let navegou = false;
    try {
      setSaindo(true);
      await signOut(auth);
      router.replace("/login");
      navegou = true;
    } catch (error) {
      console.log(error);
      Alert.alert("Erro", "Não foi possível sair da conta.");
    } finally {
      // Evita mudar a hierarquia visual do drawer durante sua desmontagem.
      if (!navegou) setSaindo(false);
    }
  };

  if (carregando) {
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
          accessibilityLabel="Carregando sistema"
        />

        <Text
          style={{
            marginTop: 10,
            color: colors.textoSuave,
          }}
        >
          Carregando...
        </Text>
      </View>
    );
  }

  const ehAdministrador = tipoUsuario === "administrador";
  const ehCozinheiro = tipoUsuario === "cozinheiro";
  const podeAcessarAreaInterna = ehAdministrador || ehCozinheiro;
  const perfilFormatado = ehAdministrador ? "Administrador" : "Cozinheiro";

  const ocultarDoMenu = {
    display: "none" as const,
  };

  const CustomDrawerContent = (props: any) => {
    return (
      <DrawerContentScrollView
        {...props}
        contentContainerStyle={{
          flexGrow: 1,
          backgroundColor: colors.fundo,
        }}
      >
        <View
          accessible
          accessibilityRole="summary"
          accessibilityLabel={`Usuário conectado: ${nomeUsuario}. Perfil: ${perfilFormatado}.`}
          style={{
            backgroundColor: colors.heroFundo,
            borderRadius: 22,
            padding: 16,
            marginHorizontal: 12,
            marginTop: 10,
            marginBottom: 12,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              marginBottom: 12,
            }}
          >
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: 16,
                backgroundColor: colors.principalClaro,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons
                name="person"
                size={26}
                color={colors.principalEscuro}
              />
            </View>

            <View style={{ flex: 1 }}>
              <Text
                numberOfLines={1}
                style={{
                  fontSize: 18,
                  fontWeight: "900",
                  color: colors.textoClaro,
                  marginBottom: 2,
                }}
              >
                {nomeUsuario || "Usuário"}
              </Text>

              <Text
                numberOfLines={1}
                style={{
                  fontSize: 13,
                  color: colors.heroSuave,
                  lineHeight: 18,
                }}
              >
                {emailUsuario || "E-mail não informado"}
              </Text>
            </View>
          </View>

          <View
            style={{
              alignSelf: "flex-start",
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              backgroundColor: colors.principalClaro,
              borderRadius: 999,
              paddingVertical: 6,
              paddingHorizontal: 12,
            }}
          >
            <Ionicons
              name={ehAdministrador ? "shield-checkmark" : "restaurant"}
              size={15}
              color={colors.principalEscuro}
            />
            <Text
              style={{
                color: colors.principalEscuro,
                fontWeight: "900",
                fontSize: 13,
              }}
            >
              {perfilFormatado}
            </Text>
          </View>
        </View>

        {/* Grupos explícitos: facilitam entender o que é compartilhado e o que exige perfil ADM. */}
        {(() => {
          const rotaAtual = String(props.state?.routeNames?.[props.state?.index] || "index");
          type ItemMenu = { nome: string; rotulo: string; icone: React.ComponentProps<typeof Ionicons>["name"] };
          const compartilhados: ItemMenu[] = [
            { nome: "index", rotulo: ehCozinheiro ? "Início da cozinha" : "Início", icone: "home-outline" },
            { nome: "cadastro", rotulo: "Cadastro de produtos", icone: "add-circle-outline" },
            { nome: "estoque", rotulo: "Estoque", icone: "cube-outline" },
            { nome: "doacoes", rotulo: "Itens prioritários", icone: "heart-outline" },
            { nome: "planejamento", rotulo: "Planejamento semanal", icone: "calendar-outline" },
            { nome: "avisos", rotulo: "Central de avisos", icone: "notifications-outline" },
          ];
          const administrativos: ItemMenu[] = [
            { nome: "solicitacoes_doacao", rotulo: "Avaliar doações", icone: "checkmark-circle-outline" },
            { nome: "historico", rotulo: "Histórico e relatórios", icone: "time-outline" },
            { nome: "analise", rotulo: "Análise IA", icone: "analytics-outline" },
            { nome: "usuarios", rotulo: "Gerenciar usuários", icone: "people-outline" },
            { nome: "indicadores", rotulo: "Indicadores de desperdício", icone: "bar-chart-outline" },
            { nome: "dados_simulados", rotulo: "Dados simulados", icone: "flask-outline" },
          ];
          const secao = (titulo: string, itens: ItemMenu[]) => (
            <View key={titulo} style={{ marginBottom: 12 }}>
              <Text accessibilityRole="header" style={{ marginHorizontal: 22, marginTop: 8, marginBottom: 8,
                color: colors.textoSuave, fontSize: 12, fontWeight: "900", letterSpacing: 0.6 }}>
                {titulo}
              </Text>
              {itens.map((item) => (
                <DrawerItem key={item.nome} label={item.rotulo}
                  focused={rotaAtual === item.nome}
                  activeBackgroundColor={colors.principal}
                  activeTintColor={colors.textoClaro}
                  inactiveTintColor={colors.textoMedio}
                  labelStyle={{ fontSize: 14, fontWeight: "800" }}
                  style={{ borderRadius: 12, marginHorizontal: 10, marginVertical: 1, minHeight: 44 }}
                  icon={({ size, color }) => <Ionicons name={item.icone} size={size} color={color} />}
                  onPress={() => {
                    props.navigation.navigate(item.nome);
                    if (!desktop) props.navigation.closeDrawer();
                  }}
                />
              ))}
            </View>
          );
          return <>
            {secao("ADMINISTRADOR E COZINHEIRO", compartilhados)}
            {ehAdministrador && secao("EXCLUSIVO DO ADMINISTRADOR", administrativos)}
          </>;
        })()}

        <View
          style={{
            marginTop: "auto",
            borderTopWidth: 1,
            borderTopColor: colors.borda,
            paddingTop: 10,
            marginHorizontal: 10,
            marginBottom: 10,
          }}
        >
          <SeletorTema />
          <DrawerItem
            label={saindo ? "Saindo..." : "Sair da conta"}
            accessibilityLabel="Sair da conta"
            icon={({ color, size }) =>
              saindo ? (
                <ActivityIndicator size="small" color={colors.perigo} />
              ) : (
                <Ionicons name="log-out-outline" size={size} color={color} />
              )
            }
            labelStyle={{
              fontSize: 15,
              fontWeight: "900",
              color: colors.perigo,
            }}
            style={{
              borderRadius: 14,
            }}
            inactiveTintColor={colors.perigo}
            onPress={sair}
          />
        </View>
      </DrawerContentScrollView>
    );
  };

  return (
    <AssistenteSessaoProvider>
    <View style={{ flex: 1 }}>
    <Drawer
      drawerContent={(props) => <CustomDrawerContent {...props} />}
      screenOptions={{
        headerShown: !desktop,
        drawerType: desktop ? "permanent" : "front",
        swipeEnabled: !desktop,
        sceneStyle: { backgroundColor: colors.fundo },

        headerStyle: {
          backgroundColor: colors.card,
          borderBottomWidth: 1,
          borderBottomColor: colors.borda,
          elevation: 0,
          shadowOpacity: 0,
        },

        headerTintColor: colors.principalEscuro,
        headerTitleAlign: "center",

        headerTitleStyle: {
          fontWeight: "900",
          fontSize: 18,
          color: colors.principalEscuro,
        },

        drawerActiveTintColor: colors.textoClaro,
        drawerInactiveTintColor: colors.textoMedio,

        drawerActiveBackgroundColor: colors.principal,
        drawerInactiveBackgroundColor: "transparent",

        drawerStyle: {
          backgroundColor: colors.fundo,
          width: desktop ? 275 : 290,
        },

        drawerLabelStyle: {
          fontSize: 15,
          fontWeight: "800",
        },

        drawerItemStyle: {
          borderRadius: 14,
          marginHorizontal: 10,
          marginVertical: 4,
          minHeight: 48,
          justifyContent: "center",
        },
      }}
    >
      <Drawer.Screen
        name="index"
        options={{
          title: "Início",
          drawerLabel: "Início",
          drawerIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? "home" : "home-outline"} size={size} color={color} />
          ),
        }}
      />


      <Drawer.Screen
        name="doacoes"
        options={{
          title: "Itens Prioritários",
          drawerLabel: "Itens Prioritários",
          drawerItemStyle: podeAcessarAreaInterna ? undefined : ocultarDoMenu,
          drawerIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? "heart" : "heart-outline"} size={size} color={color} />
          ),
        }}
      />

      <Drawer.Screen
  name="solicitacoes_doacao"
  options={{
    title: "Avaliar doações",
    drawerLabel: "Avaliar doações",
    drawerItemStyle: ehAdministrador ? undefined : ocultarDoMenu,
    drawerIcon: ({ color, size, focused }) => (
      <Ionicons
        name={
          focused
            ? "checkmark-circle"
            : "checkmark-circle-outline"
        }
        size={size}
        color={color}
      />
    ),
  }}
/>

      <Drawer.Screen
        name="planejamento"
        options={{
          title: "Planejamento semanal",
          drawerLabel: "Planejamento semanal",
          drawerItemStyle: podeAcessarAreaInterna ? undefined : ocultarDoMenu,
          drawerIcon: ({color, size, focused}) => <Ionicons name={focused ? "calendar" : "calendar-outline"} color={color} size={size} />,
        }}
      />
      <Drawer.Screen
        name="modo-cozinha"
        options={{ title: "Início da cozinha", drawerLabel: "Início da cozinha",
          drawerItemStyle: ocultarDoMenu,
          drawerIcon: ({ color, size }) => <Ionicons name="restaurant-outline" size={size} color={color} /> }}
      />
      <Drawer.Screen
        name="avisos"
        options={{ title: "Central de avisos", drawerLabel: "Central de avisos",
          drawerItemStyle: podeAcessarAreaInterna ? undefined : ocultarDoMenu,
          drawerIcon: ({ color, size }) => <Ionicons name="notifications-outline" size={size} color={color} /> }}
      />
      <Drawer.Screen
        name="indicadores"
        options={{ title: "Indicadores da despensa", drawerLabel: "Indicadores de desperdício",
          drawerItemStyle: ehAdministrador ? undefined : ocultarDoMenu,
          drawerIcon: ({ color, size }) => <Ionicons name="bar-chart-outline" size={size} color={color} /> }}
      />
      <Drawer.Screen
        name="assistente"
        options={{
          title: "Assistente BitStorage",
          drawerLabel: "Assistente da cozinha",
          drawerItemStyle: ocultarDoMenu,
          drawerIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? "chatbubbles" : "chatbubbles-outline"} color={color} size={size} />
          ),
        }}
      />
      <Drawer.Screen
        name="cadastro"
        options={{
          title: "Cadastro",
          drawerLabel: "Cadastro",
          drawerItemStyle: podeAcessarAreaInterna ? undefined : ocultarDoMenu,
          drawerIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? "add-circle" : "add-circle-outline"} size={size} color={color} />
          ),
        }}
      />

      <Drawer.Screen
        name="estoque"
        options={{
          title: "Estoque",
          drawerLabel: "Estoque",
          drawerItemStyle: podeAcessarAreaInterna ? undefined : ocultarDoMenu,
          drawerIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? "cube" : "cube-outline"} size={size} color={color} />
          ),
        }}
      />

      <Drawer.Screen name="alertas" options={{ drawerItemStyle: { display: "none" }, title: "Central de avisos" }} />

      <Drawer.Screen
        name="historico"
        options={{
          title: "Histórico",
          drawerLabel: "Histórico",
          drawerItemStyle: ehAdministrador ? undefined : ocultarDoMenu,
          drawerIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? "time" : "time-outline"} size={size} color={color} />
          ),
        }}
      />

      <Drawer.Screen
        name="analise"
        options={{
          title: "Análise IA",
          drawerLabel: "Análise IA",
          drawerItemStyle: ehAdministrador ? undefined : ocultarDoMenu,
          drawerIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? "analytics" : "analytics-outline"} size={size} color={color} />
          ),
        }}
      />

      <Drawer.Screen
        name="usuarios"
        options={{
          title: "Usuários",
          drawerLabel: "Usuários",
          drawerItemStyle: ehAdministrador ? undefined : ocultarDoMenu,
          drawerIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? "people" : "people-outline"} size={size} color={color} />
          ),
        }}
      />

      <Drawer.Screen
        name="dados_simulados"
        options={{
          title: "Dados Simulados",
          drawerLabel: "Dados Simulados",
          drawerItemStyle: ehAdministrador ? undefined : ocultarDoMenu,
          drawerIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? "flask" : "flask-outline"} size={size} color={color} />
          ),
        }}
      />
</Drawer>
    {podeAcessarAreaInterna && <AssistenteFlutuante />}
    </View>
    </AssistenteSessaoProvider>
  );
}