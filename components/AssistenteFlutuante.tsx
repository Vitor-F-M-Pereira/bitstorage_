import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, Text, useWindowDimensions, View } from "react-native";
import { colors , useThemeRevision} from "../styles/globalStyles";
import AssistenteConversa from "./AssistenteConversa";

/** Preso ao layout interno: acessível em todas as telas do administrador/cozinheiro. */
export default function AssistenteFlutuante() {
  useThemeRevision();
  const [aberto, setAberto] = useState(false);
  const { width, height } = useWindowDimensions();
  return (
    <>
      <View pointerEvents="box-none" style={{ position: "absolute", bottom: 20, right: 18, zIndex: 200, elevation: 20 }}>
        <Pressable
          accessibilityRole="button" accessibilityLabel="Abrir assistente da cozinha"
          onPress={() => setAberto(true)}
          style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, minWidth: 58, height: 58, paddingHorizontal: 16, borderRadius: 30, backgroundColor: colors.heroFundo, borderColor: colors.principalClaro, borderWidth: 1, elevation: 8, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: 3 } }}
        >
          <Ionicons name="chatbubbles" color={colors.textoClaro} size={25} />
          {width >= 700 && <Text style={{ color: colors.textoClaro, fontWeight: "800", fontSize: 14 }}>Precisa de ajuda?</Text>}
        </Pressable>
      </View>
      {aberto && <Modal visible animationType="fade" transparent onRequestClose={() => setAberto(false)} statusBarTranslucent={false}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : Platform.OS === "android" ? "height" : undefined} style={{ flex: 1, justifyContent: "flex-end", alignItems: width >= 700 ? "flex-end" : "center", paddingHorizontal: 12, paddingBottom: Platform.OS === "web" ? 14 : 22 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Fechar assistente" onPress={() => setAberto(false)} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.38)" }} />
          <View style={{ width: Math.min(width - 24, 460), height: Math.min(height * 0.85, 660), maxHeight: height - 36, backgroundColor: colors.fundo, borderRadius: 22, overflow: "hidden", borderWidth: 1, borderColor: colors.borda, elevation: 16, shadowColor: "#000", shadowOpacity: 0.22, shadowRadius: 18, shadowOffset: { width: 0, height: 4 } }}>
            <AssistenteConversa compacto onFechar={() => setAberto(false)} />
          </View>
        </KeyboardAvoidingView>
      </Modal>}
    </>
  );
}
