import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { observarFeedback, type MensagemFeedback } from "../services/feedbackUI";
import { colors , useThemeRevision} from "../styles/globalStyles";

/** Mensagens discretas e acessíveis para operações concluídas; confirmações continuam no AlertaGlobal. */
export default function FeedbackGlobal() {
  useThemeRevision();
  const [mensagem, setMensagem] = useState<MensagemFeedback | null>(null);
  useEffect(() => observarFeedback(setMensagem), []);
  useEffect(() => {
    if (!mensagem) return;
    const timer = setTimeout(() => setMensagem((anterior) => anterior?.id === mensagem.id ? null : anterior), 4200);
    return () => clearTimeout(timer);
  }, [mensagem]);
  if (!mensagem) return null;
  const perigo = mensagem.tipo === "erro";
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", bottom: 86, left: 16, right: 16, zIndex: 2000, alignItems: "center" }}>
      <Pressable accessibilityRole="alert" accessibilityLabel={`${perigo ? "Erro" : "Aviso"}: ${mensagem.texto}. Toque para fechar.`}
        onPress={() => setMensagem(null)}
        style={{ maxWidth: 570, width: "100%", minHeight: 52, flexDirection: "row", alignItems: "center", gap: 12,
          padding: 13, borderRadius: 14, borderWidth: 1, borderColor: perigo ? colors.perigo : colors.bordaForte,
          backgroundColor: perigo ? colors.perigoFundo : colors.principalMuitoClaro, elevation: 6 }}>
        <Ionicons name={perigo ? "alert-circle" : mensagem.tipo === "sucesso" ? "checkmark-circle" : "information-circle"}
          color={perigo ? colors.perigo : colors.principalEscuro} size={23} />
        <Text style={{ flex: 1, fontWeight: "700", color: colors.texto, fontSize: 14 }}>{mensagem.texto}</Text>
        <Ionicons name="close" color={colors.textoMedio} size={19} />
      </Pressable>
    </View>
  );
}
