import ScrollFormulario from "../../components/ScrollFormulario";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { signOut } from "firebase/auth";
import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";

import CampoTexto from "../../components/CampoTexto";
import LabelBotao from "../../components/LabelBotao";
import { useDoador } from "../../services/DoadorContext";
import { auth, db } from "../../services/firebaseConfig";
import { formatarTelefone, limparTelefone } from "../../services/formatadores";
import { colors, metrics, shadows, styles , useThemeRevision} from "../../styles/globalStyles";

export default function PerfilDoador() {
  useThemeRevision();
  const { perfil, atualizarPerfil } = useDoador();
  const [nome, setNome] = useState(perfil.nome);
  const [telefone, setTelefone] = useState(formatarTelefone(perfil.telefone));
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState("");
  const [erro, setErro] = useState(false);

  const salvar = async () => {
    if (salvando) return;

    const tel = limparTelefone(telefone);

    if (nome.trim().length < 3) {
      setErro(true);
      setMensagem("Informe seu nome com pelo menos 3 letras.");
      return;
    }

    if (tel.length < 10 || tel.length > 11) {
      setErro(true);
      setMensagem("Informe um telefone com DDD (10 ou 11 números).");
      return;
    }

    try {
      setSalvando(true);
      await updateDoc(doc(db, "usuarios", perfil.uid), {
        nome: nome.trim(),
        telefone: tel,
        atualizadoEm: serverTimestamp(),
      });
      atualizarPerfil({ nome: nome.trim(), telefone: tel });
      setErro(false);
      setMensagem("Dados atualizados.");
    } catch (error) {
      console.log(error);
      setErro(true);
      setMensagem("Não foi possível salvar agora. Tente novamente.");
    } finally {
      setSalvando(false);
    }
  };

  const sair = async () => {
    await signOut(auth);
    router.replace("/entrar-doador");
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.fundo }}
      behavior={Platform.OS === "ios" ? "padding" : Platform.OS === "android" ? "height" : undefined}
    >
      <ScrollFormulario
        style={styles.container}
        contentContainerStyle={{ paddingBottom: 100, maxWidth: 960, width: "100%", alignSelf: "center" }}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={{
            backgroundColor: colors.heroFundo,
            borderRadius: metrics.radiusLg,
            padding: 20,
            alignItems: "center",
            marginBottom: 16,
            ...shadows.card,
          }}
        >
          <View
            accessible={false}
            style={{
              width: 76,
              height: 76,
              borderRadius: 26,
              backgroundColor: colors.principalClaro,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name="person" size={40} color={colors.principalEscuro} />
          </View>

          <Text
            accessibilityRole="header"
            style={{ fontSize: 22, fontWeight: "900", color: colors.textoClaro, marginTop: 12 }}
          >
            {perfil.nome}
          </Text>
          <Text style={{ fontSize: 14, color: colors.heroSuave, marginTop: 2 }}>
            {perfil.email}
          </Text>

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              backgroundColor: colors.sucessoFundo,
              borderRadius: 999,
              paddingVertical: 4,
              paddingHorizontal: 12,
              marginTop: 10,
            }}
          >
            <Ionicons name="shield-checkmark" size={14} color={colors.sucesso} />
            <Text style={{ fontSize: 12, fontWeight: "900", color: colors.sucesso }}>
              E-mail confirmado
            </Text>
          </View>
        </View>

        <View
          style={{
            backgroundColor: colors.card,
            borderRadius: metrics.radiusLg,
            borderWidth: 1,
            borderColor: colors.borda,
            padding: 16,
            ...shadows.soft,
          }}
        >
          <Text accessibilityRole="header" style={[styles.subtitulo, { marginTop: 0 }]}>
            Meus dados
          </Text>

          <Text style={styles.label}>Nome completo</Text>
          <CampoTexto
            icone="person-outline"
            accessibilityLabel="Nome completo"
            value={nome}
            editable={!salvando}
            onChangeText={setNome}
            autoCapitalize="words"
            style={styles.input}
          />

          <Text style={styles.label}>Telefone ou WhatsApp</Text>
          <CampoTexto
            icone="call-outline"
            accessibilityLabel="Telefone ou WhatsApp com DDD"
            value={telefone}
            editable={!salvando}
            onChangeText={(v) => setTelefone(formatarTelefone(v))}
            keyboardType="phone-pad"
            style={styles.input}
          />

          <Text style={styles.label}>E-mail</Text>
          <CampoTexto
            icone="mail-outline"
            accessibilityLabel="E-mail (não pode ser alterado)"
            value={perfil.email}
            editable={false}
            style={styles.input}
          />

          {!!mensagem && (
            <Text
              accessibilityLiveRegion="polite"
              style={{
                fontWeight: "800",
                lineHeight: 20,
                marginBottom: 6,
                color: erro ? colors.perigo : colors.sucesso,
              }}
            >
              {mensagem}
            </Text>
          )}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Salvar alterações"
            disabled={salvando}
            onPress={salvar}
            style={({ pressed }) => [
              styles.botaoSalvar,
              { opacity: salvando || pressed ? 0.7 : 1 },
            ]}
          >
            {salvando ? (
              <ActivityIndicator color={colors.textoClaro} />
            ) : (
              <LabelBotao icone="save" estilo={styles.textoBotao}>
                Salvar alterações
              </LabelBotao>
            )}
          </Pressable>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sair da conta"
          onPress={sair}
          style={({ pressed }) => [
            styles.botaoSecundario,
            {
              marginTop: 16,
              backgroundColor: colors.perigoFundo,
              borderColor: colors.perigo,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <LabelBotao icone="log-out-outline" estilo={[styles.textoCancelar, { color: colors.perigo }]}>
            Sair da conta
          </LabelBotao>
        </Pressable>
      </ScrollFormulario>
    </KeyboardAvoidingView>
  );
}
