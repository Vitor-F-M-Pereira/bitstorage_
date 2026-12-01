import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import { Platform, Pressable, Text, View, useWindowDimensions } from "react-native";

import { colors, metrics , useThemeRevision} from "../styles/globalStyles";

type Props<T> = {
  itens: T[];
  renderItem: (item: T, indice: number) => React.ReactNode;
  /** Quantos itens aparecem por vez (e quantos entram a cada "Ver mais"). */
  passo?: number;
  /** Mensagem quando a lista está vazia. */
  vazio?: string;
  /** Quando esse valor muda (ex.: filtro ou busca), a lista volta ao início. */
  chaveReset?: string | number;
  /** Dois cartões por linha em monitores grandes. */
  gradeDesktop?: boolean;
};

function Botao({
  rotulo,
  icone,
  onPress,
  destaque,
}: {
  rotulo: string;
  icone: React.ComponentProps<typeof Ionicons>["name"];
  onPress: () => void;
  destaque?: boolean;
}) {
  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: metrics.touch,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        paddingHorizontal: 12,
        borderRadius: metrics.radiusMd,
        borderWidth: 1.5,
        borderColor: colors.principal,
        backgroundColor: destaque ? colors.principal : colors.principalMuitoClaro,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Ionicons
        name={icone}
        size={18}
        color={destaque ? colors.textoClaro : colors.principalEscuro}
      />
      <Text
        style={{
          fontSize: 15,
          fontWeight: "900",
          color: destaque ? colors.textoClaro : colors.principalEscuro,
        }}
      >
        {rotulo}
      </Text>
    </Pressable>
  );
}

/**
 * Mostra os itens aos poucos: começa com `passo` itens e o botão "Ver mais"
 * revela os próximos. "Mostrar menos" volta ao início.
 */
export default function ListaProgressiva<T>({
  itens,
  renderItem,
  passo = 5,
  vazio = "Nenhum item encontrado.",
  chaveReset,
  gradeDesktop = false,
}: Props<T>) {
  useThemeRevision();
  const { width } = useWindowDimensions();
  const duasColunas = gradeDesktop && Platform.OS === "web" && width >= 1480;
  const [visiveis, setVisiveis] = useState(passo);

  useEffect(() => {
    setVisiveis(passo);
  }, [chaveReset, passo]);

  if (itens.length === 0) {
    return (
      <Text
        style={{
          textAlign: "center",
          color: colors.textoSuave,
          fontSize: 15,
          lineHeight: 22,
          paddingVertical: 14,
        }}
      >
        {vazio}
      </Text>
    );
  }

  const mostrados = Math.min(visiveis, itens.length);
  const restantes = itens.length - mostrados;

  return (
    <View>
      <View style={duasColunas ? { flexDirection: "row", flexWrap: "wrap", columnGap: 16 } : undefined}>
        {itens.slice(0, mostrados).map((item, i) =>
          <View key={i} style={duasColunas ? { width: "48%", flexGrow: 1, minWidth: 320 } : undefined}>
            {renderItem(item, i)}
          </View>
        )}
      </View>

      <Text
        accessibilityLiveRegion="polite"
        style={{
          textAlign: "center",
          color: colors.textoSuave,
          fontSize: 13,
          marginBottom: 8,
        }}
      >
        Mostrando {mostrados} de {itens.length}
      </Text>

      {(restantes > 0 || mostrados > passo) && (
        <View style={{ flexDirection: "row", gap: 10 }}>
          {restantes > 0 && (
            <Botao
              destaque
              icone="add-circle-outline"
              rotulo={`Ver mais (${Math.min(passo, restantes)})`}
              onPress={() => setVisiveis((v) => v + passo)}
            />
          )}

          {mostrados > passo && (
            <Botao
              icone="remove-circle-outline"
              rotulo="Mostrar menos"
              onPress={() => setVisiveis(passo)}
            />
          )}
        </View>
      )}
    </View>
  );
}
