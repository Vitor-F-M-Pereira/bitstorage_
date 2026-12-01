import ScrollFormulario from "../components/ScrollFormulario";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  reload,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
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

import CampoTexto from "../components/CampoTexto";
import LabelBotao from "../components/LabelBotao";
import { IconBadge } from "../components/PageHeader";
import SeletorTema from "../components/SeletorTema";
import { auth, db } from "../services/firebaseConfig";
import { formatarTelefone, limparTelefone } from "../services/formatadores";
import { colors, metrics, shadows, styles , useThemeRevision} from "../styles/globalStyles";

type Modo = "entrar" | "criar";

function traduzirErro(codigo?: string) {
  switch (codigo) {
    case "auth/email-already-in-use":
      return "Já existe uma conta com este e-mail. Use a aba Entrar.";
    case "auth/invalid-email":
      return "Digite um e-mail válido.";
    case "auth/weak-password":
      return "A senha precisa ter pelo menos 6 caracteres.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "E-mail ou senha incorretos.";
    case "auth/user-disabled":
      return "Esta conta está inativa. Procure a equipe da Casa da Criança para reativar.";
    case "auth/too-many-requests":
      return "Muitas tentativas seguidas. Aguarde um pouco e tente de novo.";
    case "auth/network-request-failed":
      return "Sem conexão. Verifique a internet e tente novamente.";
    default:
      return "Não foi possível concluir agora. Tente novamente.";
  }
}

export default function EntrarDoador() {
  useThemeRevision();
  const [modo, setModo] = useState<Modo>("criar");
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");
  const [info, setInfo] = useState("");

  const trocarModo = (novo: Modo) => {
    setModo(novo);
    setErro("");
    setInfo("");
  };

  const validar = () => {
    const emailTratado = email.trim();

    if (modo === "criar") {
      if (nome.trim().length < 3) return "Informe seu nome com pelo menos 3 letras.";

      const tel = limparTelefone(telefone);
      if (tel.length < 10 || tel.length > 11) {
        return "Informe um telefone com DDD (10 ou 11 números).";
      }
    }

    if (!emailTratado.includes("@") || !emailTratado.includes(".")) {
      return "Digite um e-mail válido.";
    }

    if (!senha) return "Informe a senha.";

    if (modo === "criar") {
      if (senha.length < 6) return "A senha precisa ter pelo menos 6 caracteres.";
      if (senha !== confirmacao) return "As senhas não são iguais.";
    }

    return "";
  };

  const criarConta = async () => {
    const credencial = await createUserWithEmailAndPassword(
      auth,
      email.trim(),
      senha
    );

    try {
      await setDoc(doc(db, "usuarios", credencial.user.uid), {
        nome: nome.trim(),
        email: email.trim(),
        telefone: limparTelefone(telefone),
        tipoUsuario: "doador",
        ativo: true,
        criadoEm: serverTimestamp(),
        atualizadoEm: serverTimestamp(),
      });
    } catch (error) {
      // Sem o cadastro no Firestore a conta não serve: desfaz para o doador
      // poder tentar de novo com o mesmo e-mail.
      await credencial.user.delete().catch(() => signOut(auth));
      throw error;
    }

    auth.languageCode = "pt-BR";
    await sendEmailVerification(credencial.user).catch((e) => console.log(e));

    router.replace("/doador");
  };

  const entrar = async () => {
    const credencial = await signInWithEmailAndPassword(auth, email.trim(), senha);
    const snap = await getDoc(doc(db, "usuarios", credencial.user.uid));

    if (!snap.exists()) {
      await signOut(auth);
      setErro("Este acesso não possui cadastro. Crie uma conta de doador.");
      return;
    }

    const dados = snap.data();

    if (dados.ativo === false) {
      await signOut(auth);
      setErro("Esta conta está desativada. Fale com a equipe da Casa da Criança.");
      return;
    }

    const tipo = String(dados.tipoUsuario || "").trim().toLowerCase();
    if (tipo !== "doador") {
      await signOut(auth);
      setErro("Esta conta pertence à equipe interna. Entre pela tela inicial do BitStorage.");
      return;
    }
    await reload(credencial.user);
    router.replace("/doador");
  };

  const enviar = async () => {
    if (carregando) return;

    const problema = validar();
    setInfo("");

    if (problema) {
      setErro(problema);
      return;
    }

    try {
      setCarregando(true);
      setErro("");

      if (modo === "criar") await criarConta();
      else await entrar();
    } catch (error: any) {
      console.log(error);
      setErro(traduzirErro(error?.code));
    } finally {
      setCarregando(false);
    }
  };

  const esqueciSenha = async () => {
    if (!email.trim().includes("@")) {
      setErro("Digite seu e-mail acima para receber o link de nova senha.");
      return;
    }

    try {
      auth.languageCode = "pt-BR";
      await sendPasswordResetEmail(auth, email.trim());
      setErro("");
      setInfo("Se este e-mail tiver conta, enviamos um link para criar nova senha.");
    } catch (error: any) {
      setInfo("");
      setErro(traduzirErro(error?.code));
    }
  };

  const abas: { id: Modo; rotulo: string; icone: React.ComponentProps<typeof Ionicons>["name"] }[] = [
    { id: "criar", rotulo: "Criar conta", icone: "person-add" },
    { id: "entrar", rotulo: "Entrar", icone: "log-in" },
  ];

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.fundo }}
      behavior={Platform.OS === "ios" ? "padding" : Platform.OS === "android" ? "height" : undefined}
    >
      <ScrollFormulario
        contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 22, width: "100%", maxWidth: 600, alignSelf: "center" }}
        keyboardShouldPersistTaps="handled"
      >
        <SeletorTema compacto />
        <View
          style={{
            backgroundColor: colors.card,
            borderRadius: metrics.radiusLg,
            borderWidth: 1,
            borderColor: colors.borda,
            padding: 20,
            ...shadows.card,
          }}
        >
          <View style={{ alignItems: "center", marginBottom: 16 }}>
            <IconBadge nome="heart" tom="destaque" tamanho={64} />

            <Text
              accessibilityRole="header"
              style={{
                fontSize: 26,
                fontWeight: "900",
                color: colors.principalEscuro,
                marginTop: 12,
                textAlign: "center",
              }}
            >
              Área do Doador
            </Text>

            <Text
              style={{
                fontSize: 15,
                lineHeight: 22,
                color: colors.textoMedio,
                textAlign: "center",
                marginTop: 6,
              }}
            >
              Veja o que a Casa da Criança precisa e acompanhe suas doações.
            </Text>
          </View>

          <View
            accessibilityRole="tablist"
            style={{
              flexDirection: "row",
              backgroundColor: colors.menta,
              borderRadius: metrics.radiusMd,
              padding: 4,
              marginBottom: 16,
            }}
          >
            {abas.map((aba) => {
              const ativa = modo === aba.id;

              return (
                <Pressable
                  key={aba.id}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: ativa }}
                  accessibilityLabel={aba.rotulo}
                  onPress={() => trocarModo(aba.id)}
                  style={{
                    flex: 1,
                    minHeight: 46,
                    flexDirection: "row",
                    gap: 6,
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: 12,
                    backgroundColor: ativa ? colors.principal : "transparent",
                  }}
                >
                  <Ionicons
                    name={aba.icone}
                    size={18}
                    color={ativa ? colors.textoClaro : colors.principalEscuro}
                  />
                  <Text
                    style={{
                      fontWeight: "900",
                      fontSize: 15,
                      color: ativa ? colors.textoClaro : colors.principalEscuro,
                    }}
                  >
                    {aba.rotulo}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {modo === "criar" && (
            <>
              <Text style={styles.label}>Nome completo</Text>
              <CampoTexto
                icone="person-outline"
                accessibilityLabel="Nome completo"
                placeholder="Como devemos chamar você?"
                value={nome}
                editable={!carregando}
                onChangeText={setNome}
                autoCapitalize="words"
                autoComplete="name"
                style={styles.input}
              />

              <Text style={styles.label}>Telefone ou WhatsApp</Text>
              <CampoTexto
                icone="call-outline"
                accessibilityLabel="Telefone ou WhatsApp com DDD"
                placeholder="(00) 00000-0000"
                value={telefone}
                editable={!carregando}
                onChangeText={(v) => setTelefone(formatarTelefone(v))}
                keyboardType="phone-pad"
                autoComplete="tel"
                style={styles.input}
              />
            </>
          )}

          <Text style={styles.label}>E-mail</Text>
          <CampoTexto
            icone="mail-outline"
            accessibilityLabel="E-mail"
            placeholder="seu@email.com"
            value={email}
            editable={!carregando}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            style={styles.input}
          />

          <Text style={styles.label}>Senha</Text>
          <View>
            <CampoTexto
              icone="lock-closed-outline"
              accessibilityLabel="Senha"
              placeholder={modo === "criar" ? "Mínimo de 6 caracteres" : "Sua senha"}
              value={senha}
              editable={!carregando}
              onChangeText={setSenha}
              secureTextEntry={!mostrarSenha}
              autoCapitalize="none"
              style={styles.input}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
              onPress={() => setMostrarSenha((v) => !v)}
              style={{
                position: "absolute",
                right: 4,
                top: 2,
                width: 48,
                height: 48,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons
                name={mostrarSenha ? "eye-off-outline" : "eye-outline"}
                size={22}
                color={colors.principalEscuro}
              />
            </Pressable>
          </View>

          {modo === "criar" && (
            <>
              <Text style={styles.label}>Confirmar senha</Text>
              <CampoTexto
                icone="lock-closed-outline"
                accessibilityLabel="Confirmar senha"
                placeholder="Repita a senha"
                value={confirmacao}
                editable={!carregando}
                onChangeText={setConfirmacao}
                secureTextEntry={!mostrarSenha}
                autoCapitalize="none"
                style={styles.input}
              />
            </>
          )}

          {!!erro && (
            <View
              accessibilityLiveRegion="polite"
              style={{
                flexDirection: "row",
                gap: 8,
                alignItems: "flex-start",
                backgroundColor: colors.perigoFundo,
                borderColor: colors.perigo,
                borderWidth: 1,
                borderRadius: 14,
                padding: 12,
                marginBottom: 6,
              }}
            >
              <Ionicons name="alert-circle" size={20} color={colors.perigo} />
              <Text style={{ flex: 1, color: colors.perigo, fontWeight: "800", lineHeight: 20 }}>
                {erro}
              </Text>
            </View>
          )}

          {!!info && (
            <Text
              accessibilityLiveRegion="polite"
              style={{ color: colors.sucesso, fontWeight: "800", lineHeight: 20, marginBottom: 6 }}
            >
              {info}
            </Text>
          )}

          {modo === "criar" && (
            <Text style={{ fontSize: 13, lineHeight: 19, color: colors.textoSuave, marginTop: 4 }}>
              Vamos enviar um link para confirmar seu e-mail. Seu telefone é usado
              só para a equipe combinar a entrega.
            </Text>
          )}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={modo === "criar" ? "Criar conta de doador" : "Entrar na área do doador"}
            disabled={carregando}
            onPress={enviar}
            style={({ pressed }) => [
              styles.botaoSalvar,
              { minHeight: 56, opacity: carregando || pressed ? 0.7 : 1 },
            ]}
          >
            {carregando ? (
              <ActivityIndicator color={colors.textoClaro} />
            ) : (
              <LabelBotao
                icone={modo === "criar" ? "person-add" : "log-in-outline"}
                estilo={styles.textoBotao}
              >
                {modo === "criar" ? "Criar conta" : "Entrar"}
              </LabelBotao>
            )}
          </Pressable>

          {modo === "entrar" && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Esqueci minha senha"
              onPress={esqueciSenha}
              style={{ minHeight: 48, justifyContent: "center", alignItems: "center", marginTop: 6 }}
            >
              <Text style={{ color: colors.secundarioEscuro, fontWeight: "900", fontSize: 15 }}>
                Esqueci minha senha
              </Text>
            </Pressable>
          )}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Voltar para o login da equipe"
            onPress={() => router.replace("/login")}
            style={{ minHeight: 48, justifyContent: "center", alignItems: "center", marginTop: 4 }}
          >
            <Text style={{ color: colors.textoMedio, fontWeight: "800", fontSize: 14 }}>
              Sou da equipe da Casa da Criança
            </Text>
          </Pressable>
        </View>
      </ScrollFormulario>
    </KeyboardAvoidingView>
  );
}
