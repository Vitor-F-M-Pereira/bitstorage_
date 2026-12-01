import { sendEmailVerification, signOut, User } from "firebase/auth";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";

import { auth } from "../services/firebaseConfig";
import { colors, metrics, shadows, styles , useThemeRevision} from "../styles/globalStyles";
import LabelBotao from "./LabelBotao";
import { IconBadge } from "./PageHeader";

type Props = {
  usuario: User;
  /** Chamado quando o e-mail passa a constar como confirmado. */
  aoConfirmar: () => void;
  aoSair: () => void;
};

const ESPERA_REENVIO = 60;

/** Tela mostrada ao doador enquanto o e-mail não foi confirmado. */
export default function VerificarEmail({ usuario, aoConfirmar, aoSair }: Props) {
  useThemeRevision();
  const [verificando, setVerificando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [espera, setEspera] = useState(0);
  const [mensagem, setMensagem] = useState("");
  const [erro, setErro] = useState(false);

  useEffect(() => {
    if (espera <= 0) return;
    const t = setTimeout(() => setEspera((v) => v - 1), 1000);
    return () => clearTimeout(t);
  }, [espera]);

  const jaConfirmei = async () => {
    if (verificando) return;

    try {
      setVerificando(true);
      setMensagem("");
      await usuario.reload();

      if (auth.currentUser?.emailVerified) {
        // Atualiza o token para as regras do Firestore enxergarem email_verified.
        await auth.currentUser.getIdToken(true);
        aoConfirmar();
        return;
      }

      setErro(true);
      setMensagem(
        "Ainda não encontramos a confirmação. Abra o link do e-mail e tente de novo."
      );
    } catch (error) {
      console.log(error);
      setErro(true);
      setMensagem("Não foi possível verificar agora. Tente novamente.");
    } finally {
      setVerificando(false);
    }
  };

  const reenviar = async () => {
    if (enviando || espera > 0) return;

    try {
      setEnviando(true);
      setMensagem("");
      auth.languageCode = "pt-BR";
      await sendEmailVerification(usuario);
      setErro(false);
      setMensagem("E-mail enviado. Confira também a caixa de spam.");
      setEspera(ESPERA_REENVIO);
    } catch (error: any) {
      console.log(error);
      setErro(true);
      setMensagem(
        error?.code === "auth/too-many-requests"
          ? "Muitos pedidos seguidos. Aguarde alguns minutos."
          : "Não foi possível reenviar agora."
      );
    } finally {
      setEnviando(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.fundo }}
      contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 22 }}
    >
      <View
        style={{
          backgroundColor: colors.card,
          borderRadius: metrics.radiusLg,
          borderWidth: 1,
          borderColor: colors.borda,
          padding: 22,
          alignItems: "center",
          ...shadows.card,
        }}
      >
        <IconBadge nome="mail-unread" tom="principal" tamanho={72} />

        <Text
          accessibilityRole="header"
          style={{
            fontSize: 24,
            fontWeight: "900",
            color: colors.principalEscuro,
            marginTop: 16,
            textAlign: "center",
          }}
        >
          Confirme seu e-mail
        </Text>

        <Text
          style={{
            fontSize: 15,
            lineHeight: 22,
            color: colors.textoMedio,
            textAlign: "center",
            marginTop: 8,
          }}
        >
          Para continuar, confirme o e-mail abaixo. Se precisar de um novo link, toque em reenviar:
        </Text>

        <Text
          selectable
          style={{
            fontSize: 16,
            fontWeight: "900",
            color: colors.texto,
            textAlign: "center",
            marginTop: 4,
          }}
        >
          {usuario.email}
        </Text>

        <Text
          style={{
            fontSize: 14,
            lineHeight: 20,
            color: colors.textoSuave,
            textAlign: "center",
            marginTop: 10,
            marginBottom: 18,
          }}
        >
          Abra o e-mail, toque no link e volte aqui. Só depois da confirmação você
          poderá registrar doações.
        </Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Já confirmei meu e-mail"
          disabled={verificando}
          onPress={jaConfirmei}
          style={({ pressed }) => [
            styles.botaoSalvar,
            { alignSelf: "stretch", marginTop: 0, opacity: verificando || pressed ? 0.7 : 1 },
          ]}
        >
          {verificando ? (
            <ActivityIndicator color={colors.textoClaro} />
          ) : (
            <LabelBotao icone="checkmark-circle" estilo={styles.textoBotao}>
              Já confirmei
            </LabelBotao>
          )}
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            espera > 0
              ? `Reenviar e-mail, disponível em ${espera} segundos`
              : "Reenviar e-mail de confirmação"
          }
          accessibilityState={{ disabled: enviando || espera > 0 }}
          disabled={enviando || espera > 0}
          onPress={reenviar}
          style={({ pressed }) => [
            styles.botaoSecundario,
            {
              alignSelf: "stretch",
              marginTop: 10,
              opacity: enviando || espera > 0 ? 0.6 : pressed ? 0.8 : 1,
            },
          ]}
        >
          <LabelBotao icone="refresh" estilo={styles.textoCancelar}>
            {espera > 0 ? `Reenviar em ${espera}s` : "Reenviar e-mail"}
          </LabelBotao>
        </Pressable>

        {!!mensagem && (
          <Text
            accessibilityLiveRegion="polite"
            style={{
              marginTop: 14,
              textAlign: "center",
              fontSize: 14,
              lineHeight: 20,
              fontWeight: "800",
              color: erro ? colors.perigo : colors.sucesso,
            }}
          >
            {mensagem}
          </Text>
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sair e usar outro e-mail"
          onPress={async () => {
            await signOut(auth);
            aoSair();
          }}
          style={{ marginTop: 18, minHeight: 44, justifyContent: "center" }}
        >
          <Text style={{ color: colors.secundarioEscuro, fontWeight: "900", fontSize: 15 }}>
            Sair e usar outro e-mail
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
