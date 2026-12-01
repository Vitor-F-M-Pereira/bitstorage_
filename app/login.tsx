import ScrollFormulario from "../components/ScrollFormulario";
import { Alert } from "../services/alertaUniversal";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { signInWithEmailAndPassword, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import React, { useState } from "react";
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

import SeletorTema from "../components/SeletorTema";
import { auth, db } from "../services/firebaseConfig";
import { IconBadge } from "../components/PageHeader";
import { colors, shadows, styles , useThemeRevision} from "../styles/globalStyles";
import CampoTexto from "../components/CampoTexto";

export default function Login() {
  useThemeRevision();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [erroAcesso, setErroAcesso] = useState("");

  const validarCampos = () => {
    if (!email.trim()) {
      Alert.alert("Atenção", "Informe o e-mail de acesso.");
      return false;
    }

    if (!email.includes("@")) {
      Alert.alert("Atenção", "Digite um e-mail válido.");
      return false;
    }

    if (!senha.trim()) {
      Alert.alert("Atenção", "Informe a senha.");
      return false;
    }

    return true;
  };

  const entrar = async () => {
    if (carregando) return;

    if (!validarCampos()) return;

    // Evita desmontar/alterar views do login durante router.replace no Android Fabric.
    setErroAcesso("");
    let navegou = false;
    try {
      setCarregando(true);

      const credencial = await signInWithEmailAndPassword(
        auth,
        email.trim(),
        senha
      );

      const usuarioRef = doc(db, "usuarios", credencial.user.uid);
      const usuarioSnap = await getDoc(usuarioRef);

      if (!usuarioSnap.exists()) {
        await signOut(auth);

        Alert.alert(
          "Acesso não encontrado",
          "Este usuário não possui cadastro no sistema. Procure um administrador."
        );

        return;
      }

      const dados = usuarioSnap.data();
      const usuarioAtivo = dados.ativo !== false;

      if (!usuarioAtivo) {
        await signOut(auth);

        Alert.alert(
          "Acesso bloqueado",
          "Seu usuário está desativado. Procure um administrador."
        );

        return;
      }

      const perfil = String(dados.tipoUsuario || "").trim().toLowerCase();
      if (perfil === "doador") {
        // O login interno não autentica o acesso de doadores.
        await signOut(auth);
        setErroAcesso("Esta conta é de doador. Use o botão Área do Doador abaixo para entrar.");
        return;
      }
      if (perfil !== "administrador" && perfil !== "cozinheiro") {
        await signOut(auth);
        setErroAcesso("Perfil de acesso não reconhecido. Procure um administrador.");
        return;
      }

      router.replace("/(tabs)");
      navegou = true;
    } catch (error: any) {
      console.log(error);

      let mensagem =
        "Não foi possível entrar. Verifique o e-mail e a senha e tente novamente.";

      if (error?.code === "auth/invalid-credential") {
        mensagem = "E-mail ou senha incorretos. Confira os dados e tente novamente.";
      }

      if (error?.code === "auth/user-not-found") {
        mensagem = "Usuário não encontrado.";
      }

      if (error?.code === "auth/wrong-password") {
        mensagem = "Senha incorreta.";
      }

      if (error?.code === "auth/too-many-requests") {
        mensagem =
          "Muitas tentativas seguidas. Aguarde um pouco antes de tentar novamente.";
      }

      Alert.alert("Erro ao entrar", mensagem);
    } finally {
      // Ao navegar com sucesso, mantenha o estado visual ate a tela desmontar.
      // Mudar spinner, opacidade e filhos do botao no mesmo commit que o
      // replace() pode causar IllegalStateException/addViewAt no Fabric.
      if (!navegou) setCarregando(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{
        flex: 1,
        backgroundColor: colors.fundo,
      }}
      behavior={Platform.OS === "ios" ? "padding" : Platform.OS === "android" ? "height" : undefined}
    >
      <ScrollFormulario
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          padding: 22,
          width: "100%",
          maxWidth: 540,
          alignSelf: "center",
        }}
        keyboardShouldPersistTaps="handled"
      >
        <SeletorTema compacto />
        <View
          accessible
          accessibilityRole="summary"
          accessibilityLabel="Tela de acesso ao sistema da despensa."
          style={{
            backgroundColor: colors.card,
            borderRadius: 24,
            padding: 22,
            borderWidth: 1,
            borderColor: colors.borda,

            shadowColor: colors.sombra,
            shadowOffset: { width: 0, height: 3 },
            shadowOpacity: 0.08,
            shadowRadius: 8,
            elevation: 3,
          }}
        >
          <View
            accessible={false}
            importantForAccessibility="no-hide-descendants"
            style={{
              alignSelf: "center",
              width: 76,
              height: 76,
              borderRadius: 26,
              backgroundColor: colors.principal,
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 14,
              ...shadows.card,
            }}
          >
            <Ionicons name="nutrition" size={40} color={colors.textoClaro} />
          </View>

          <Text
            accessibilityRole="header"
            style={{
              fontSize: 30,
              fontWeight: "900",
              color: colors.principalEscuro,
              marginBottom: 8,
              textAlign: "center",
            }}
          >
            Casa da Criança
          </Text>

          <Text
            style={{
              fontSize: 17,
              fontWeight: "800",
              color: colors.texto,
              textAlign: "center",
              marginBottom: 8,
            }}
          >
            Controle da despensa
          </Text>

          <Text
            style={{
              fontSize: 15,
              color: colors.textoSuave,
              textAlign: "center",
              lineHeight: 22,
              marginBottom: 22,
            }}
          >
            Acesse com o e-mail e a senha cadastrados pelo administrador.
          </Text>

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              backgroundColor: colors.principalClaro,
              borderColor: colors.principal,
              borderWidth: 1,
              borderRadius: 18,
              padding: 14,
              marginBottom: 18,
            }}
          >
            <IconBadge nome="shield-checkmark" tom="principal" tamanho={42} />

            <View style={{ flex: 1 }}>
              <Text
                style={{
                  color: colors.principalEscuro,
                  fontSize: 15,
                  fontWeight: "800",
                  lineHeight: 21,
                }}
              >
                Acesso interno
              </Text>

              <Text
                style={{
                  color: colors.textoMedio,
                  fontSize: 14,
                  lineHeight: 20,
                  marginTop: 2,
                }}
              >
                Esta área é usada pela equipe responsável pela cozinha e pelo
                estoque.
              </Text>
            </View>
          </View>

          <Text style={styles.label}>E-mail</Text>

          <CampoTexto
            accessible
            accessibilityLabel="E-mail de acesso"
            accessibilityHint="Digite o e-mail cadastrado pelo administrador."
            style={[
              styles.input,
              {
                minHeight: 54,
                fontSize: 16,
              },
            ]}
            placeholder="Digite seu e-mail"
            value={email}
            editable={!carregando}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />

          <Text style={styles.label}>Senha</Text>

          <CampoTexto
            accessible
            accessibilityLabel="Senha de acesso"
            accessibilityHint="Digite sua senha."
            style={[
              styles.input,
              {
                minHeight: 54,
                fontSize: 16,
              },
            ]}
            placeholder="Digite sua senha"
            value={senha}
            editable={!carregando}
            onChangeText={setSenha}
            secureTextEntry
          />

          <Pressable
            accessible
            accessibilityRole="button"
            accessibilityLabel="Entrar no sistema"
            accessibilityHint="Valida seu acesso e abre o aplicativo."
            disabled={carregando}
            style={({ pressed }) => [
              styles.botaoSalvar,
              {
                minHeight: 56,
                marginTop: 10,
                opacity: carregando || pressed ? 0.65 : 1,
              },
            ]}
            onPress={entrar}
          >
            <View
              collapsable={false}
              style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
            >
              {carregando ? (
                <ActivityIndicator color={colors.textoClaro} />
              ) : (
                <Ionicons
                  name="log-in-outline"
                  size={22}
                  color={colors.textoClaro}
                />
              )}
              <Text style={styles.textoBotao}>
                {carregando ? "Entrando..." : "Entrar"}
              </Text>
            </View>
          </Pressable>

          {!!erroAcesso && (
            <View style={{ backgroundColor: colors.perigoFundo, borderRadius: 12, padding: 12, marginTop: 12 }}>
              <Text accessibilityLiveRegion="polite" style={{ color: colors.perigo, fontWeight: "700", lineHeight: 20 }}>
                {erroAcesso}
              </Text>
            </View>
          )}

          {carregando && (
            <Text
              accessibilityLiveRegion="polite"
              style={{
                textAlign: "center",
                marginTop: 12,
                color: colors.textoSuave,
              }}
            >
              Entrando no sistema...
            </Text>
          )}

          <Text
            style={{
              textAlign: "center",
              color: colors.textoSuave,
              fontSize: 13,
              lineHeight: 19,
              marginTop: 18,
            }}
          >
            Se não conseguir acessar, peça ajuda para um administrador.
          </Text>

          <View
            style={{
              borderTopWidth: 1,
              borderTopColor: colors.borda,
              marginTop: 18,
              paddingTop: 18,
            }}
          >
            <Text
              style={{
                textAlign: "center",
                color: colors.textoMedio,
                fontSize: 15,
                fontWeight: "800",
                marginBottom: 10,
              }}
            >
              Deseja ajudar a Casa da Criança?
            </Text>

            <Pressable
              accessible
              accessibilityRole="button"
              accessibilityLabel="Área do Doador"
              accessibilityHint="Abre a entrada e o cadastro de doadores."
              disabled={carregando}
              onPress={() => router.push("/entrar-doador")}
              style={({ pressed }) => [
                styles.botaoSecundario,
                {
                  flexDirection: "row",
                  gap: 8,
                  backgroundColor: colors.destaqueClaro,
                  borderColor: colors.destaque,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
            >
              <Ionicons name="heart" size={20} color={colors.destaque} />
              <Text style={[styles.textoCancelar, { color: colors.destaque }]}>
                Área do Doador
              </Text>
            </Pressable>


          </View>
        </View>
      </ScrollFormulario>
    </KeyboardAvoidingView>
  );
}