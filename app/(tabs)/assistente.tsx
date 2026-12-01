import React from "react";
import { View } from "react-native";
import AssistenteConversa from "../../components/AssistenteConversa";
import { colors , useThemeRevision} from "../../styles/globalStyles";

/** A tela completa compartilha a mesma lógica do botão flutuante. */
export default function AssistenteBitStorage() {
  useThemeRevision();
  return <View style={{ flex: 1, backgroundColor: colors.fundo }}><AssistenteConversa /></View>;
}
