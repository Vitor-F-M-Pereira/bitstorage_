import React, { forwardRef, useCallback, useEffect, useRef } from "react";
import { Keyboard, Platform, ScrollView, type ScrollViewProps, TextInput } from "react-native";

/**
 * ScrollView que procura manter o campo em edição visível acima do teclado.
 * Complementa o adjustResize configurado no app.json; não altera dados dos formulários.
 */
const ScrollFormulario = forwardRef<ScrollView, ScrollViewProps>(function ScrollFormulario(props, forwardedRef) {
  const interno = useRef<ScrollView | null>(null);
  const ajustarAoCampo = useCallback(() => {
    if (Platform.OS === "web") return;
    const campo = TextInput.State.currentlyFocusedInput?.();
    if (!campo) return;
    requestAnimationFrame(() => {
      try {
        (interno.current as any)?.scrollResponderScrollNativeHandleToKeyboard?.(campo, 115, true);
      } catch { /* A tela pode ter sido desmontada enquanto o teclado abria. */ }
    });
  }, []);

  useEffect(() => {
    if (Platform.OS === "web") return;
    const subscriptions = [
      Keyboard.addListener("keyboardDidShow", ajustarAoCampo),
      Keyboard.addListener("keyboardDidChangeFrame", ajustarAoCampo),
    ];
    return () => subscriptions.forEach((listener) => listener.remove());
  }, [ajustarAoCampo]);

  return (
    <ScrollView
      {...props}
      ref={(node) => {
        interno.current = node;
        if (typeof forwardedRef === "function") forwardedRef(node);
        else if (forwardedRef) forwardedRef.current = node;
      }}
      keyboardShouldPersistTaps={props.keyboardShouldPersistTaps || "handled"}
      keyboardDismissMode={props.keyboardDismissMode || (Platform.OS === "ios" ? "interactive" : "on-drag")}
    />
  );
});
export default ScrollFormulario;
