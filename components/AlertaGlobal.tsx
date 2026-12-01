import { obterRevisaoTema } from "../styles/themeRuntime";
import React, { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { concluirAlerta, observarAlertas, type PedidoAlerta } from "../services/alertaUniversal";
import { colors , useThemeRevision} from "../styles/globalStyles";

/** Janela universal: modal visual sem segunda janela nativa (compatível com Expo web e Android). */
export default function AlertaGlobal() {
  useThemeRevision();
  const [pedido, setPedido] = useState<PedidoAlerta | null>(null);
  const { width } = useWindowDimensions();

  useEffect(() => observarAlertas(setPedido), []);
  return (
    <Modal
      visible={!!pedido}
      transparent
      animationType="fade"
      onRequestClose={() => { if (pedido?.cancelavel) concluirAlerta(pedido.id, null); }}
      statusBarTranslucent={false}
    >
      {!!pedido && <View style={estilos.camada} accessibilityViewIsModal>
        <Pressable
          accessibilityLabel="Fundo da confirmação"
          onPress={() => pedido.cancelavel && concluirAlerta(pedido.id, null)}
          style={StyleSheet.absoluteFillObject}
        />
        <View style={[estilos.cartao, { width: Math.min(width - 32, 430) }]}>
          <Text accessibilityRole="header" style={estilos.titulo}>{pedido.titulo}</Text>
          {!!pedido.mensagem && (
            <ScrollView style={{ flexShrink: 1, maxHeight: 220 }} contentContainerStyle={{ paddingBottom: 3 }}>
              <Text style={estilos.mensagem}>{pedido.mensagem}</Text>
            </ScrollView>
          )}
          <View style={estilos.acoes}>
            {pedido.botoes.map((botao, indice) => {
              const perigo = botao.style === "destructive";
              const cancelar = botao.style === "cancel";
              return (
                <Pressable
                  key={`${pedido.id}-${indice}`}
                  accessibilityRole="button"
                  accessibilityLabel={botao.text || (cancelar ? "Cancelar" : "Confirmar")}
                  onPress={() => concluirAlerta(pedido.id, indice)}
                  style={({ pressed }) => [
                    estilos.botao,
                    { backgroundColor: perigo ? colors.perigo : cancelar ? colors.fundoAlternativo : colors.principal,
                      opacity: pressed ? 0.78 : 1 },
                  ]}
                >
                  <Text style={[estilos.textoBotao, { color: cancelar ? colors.principalEscuro : colors.textoClaro }]}>
                    {botao.text || "OK"}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>}
    </Modal>
  );
}

function criarEstilosLocais() { return StyleSheet.create({
  camada: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 10000,
    elevation: 10000,
    backgroundColor: "rgba(8, 35, 24, 0.63)",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  cartao: {
    maxWidth: "100%",
    maxHeight: "85%",
    padding: 22,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.borda,
    backgroundColor: colors.card,
    shadowColor: "#000",
    shadowOpacity: 0.22,
    shadowRadius: 18,
    elevation: 15,
  },
  titulo: { color: colors.principalEscuro, fontSize: 20, fontWeight: "900", marginBottom: 10 },
  mensagem: { color: colors.texto, fontSize: 15, lineHeight: 23 },
  acoes: { flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", gap: 10, marginTop: 20 },
  botao: { minHeight: 48, minWidth: 100, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 12, alignItems: "center", justifyContent: "center", flexGrow: 1 },
  textoBotao: { fontSize: 15, fontWeight: "800", textAlign: "center" },
}); }

// Os estilos são recriados ao alterar o tema, preservando as telas montadas.
let cacheEstilosLocais: ReturnType<typeof criarEstilosLocais> | null = null;
let revisaoEstilosLocais = -1;
const estilos = new Proxy({} as ReturnType<typeof criarEstilosLocais>, {
  get(_obj, chave) {
    const rev = obterRevisaoTema();
    if (!cacheEstilosLocais || revisaoEstilosLocais !== rev) {
      cacheEstilosLocais = criarEstilosLocais();
      revisaoEstilosLocais = rev;
    }
    return (cacheEstilosLocais as any)[chave];
  },
});

