import React, { createContext, forwardRef, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Keyboard, Platform, ScrollView, StyleSheet, type ScrollViewProps, TextInput } from "react-native";

/**
 * ScrollView que procura manter o campo em edição visível acima do teclado.
 * Complementa o adjustResize configurado no app.json; não altera dados dos formulários.
 */
const ContextoFocoFormulario = createContext<() => void>(() => {});
export const useFocoFormulario = () => useContext(ContextoFocoFormulario);

const ScrollFormulario = forwardRef<ScrollView, ScrollViewProps>(function ScrollFormulario(props, forwardedRef) {
  const interno = useRef<ScrollView | null>(null);
  const [alturaTeclado, setAlturaTeclado] = useState(0);
  const paddingOriginal = StyleSheet.flatten(props.contentContainerStyle)?.paddingBottom;
  const paddingBase = typeof paddingOriginal === "number" ? paddingOriginal : 28;
  const ajustarAoCampo = useCallback(() => {
    if (Platform.OS === "web") return;
    const campo = TextInput.State.currentlyFocusedInput?.();
    if (!campo) return;
    // Dois passes: após foco e após a animação do teclado (sobretudo Android).
    const rolar = () => {
      try { (interno.current as any)?.scrollResponderScrollNativeHandleToKeyboard?.(campo, 160, true); }
      catch { /* O componente pode ter sido desmontado. */ }
    };
    requestAnimationFrame(rolar);
    setTimeout(rolar, 180);
  }, []);

  useEffect(() => {
    if (Platform.OS === "web") return;
    const subscriptions = [
      Keyboard.addListener("keyboardDidShow", (evento) => {
        setAlturaTeclado(evento.endCoordinates?.height || 0);
        ajustarAoCampo();
      }),
      Keyboard.addListener("keyboardDidChangeFrame", (evento) => {
        setAlturaTeclado(evento.endCoordinates?.height || 0);
        ajustarAoCampo();
      }),
      Keyboard.addListener("keyboardDidHide", () => setAlturaTeclado(0)),
    ];
    return () => subscriptions.forEach((listener) => listener.remove());
  }, [ajustarAoCampo]);

  return (
    <ContextoFocoFormulario.Provider value={ajustarAoCampo}>
    <ScrollView
      {...props}
      ref={(node) => {
        interno.current = node;
        if (typeof forwardedRef === "function") forwardedRef(node);
        else if (forwardedRef) forwardedRef.current = node;
      }}
      contentContainerStyle={[props.contentContainerStyle, {
        // Área rolável extra para campos próximos ao rodapé. Em Android com adjustResize
        // a altura do teclado é intencionalmente limitada para não duplicar todo o espaço.
        paddingBottom: paddingBase + (Platform.OS === "android" ? Math.min(alturaTeclado, 180) : 0),
      }]}
      keyboardShouldPersistTaps={props.keyboardShouldPersistTaps || "handled"}
      keyboardDismissMode={props.keyboardDismissMode || (Platform.OS === "ios" ? "interactive" : "on-drag")}
    />
    </ContextoFocoFormulario.Provider>
  );
});
export default ScrollFormulario;
