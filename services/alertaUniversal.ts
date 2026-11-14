import type { AlertButton, AlertOptions } from "react-native";

/**
 * Substitui Alert.alert por uma confirmação idêntica na web e no celular.
 * As ações só são executadas depois do toque explícito no botão correspondente.
 * Não use window.confirm nem Alert.alert diretamente nas telas.
 */
export type PedidoAlerta = {
  id: number;
  titulo: string;
  mensagem: string;
  botoes: AlertButton[];
  cancelavel: boolean;
  aoDispensar?: () => void;
};

let proximoId = 0;
const fila: PedidoAlerta[] = [];
const observadores = new Set<(pedido: PedidoAlerta | null) => void>();

function avisar() {
  const atual = fila[0] || null;
  observadores.forEach((ouvir) => ouvir(atual));
}

export function observarAlertas(ouvir: (pedido: PedidoAlerta | null) => void) {
  observadores.add(ouvir);
  ouvir(fila[0] || null);
  return () => { observadores.delete(ouvir); };
}

export function concluirAlerta(id: number, indice: number | null) {
  const pedido = fila[0];
  if (!pedido || pedido.id !== id) return;
  if (indice === null && !pedido.cancelavel) return;
  const acao = indice === null ? undefined : pedido.botoes[indice]?.onPress;
  fila.shift();
  avisar();
  if (indice === null) pedido.aoDispensar?.();
  // Ação de exclusão/inativação só acontece após confirmação.
  acao?.();
}

export const Alert = {
  alert(titulo: string, mensagem?: string, botoes?: AlertButton[], opcoes?: AlertOptions) {
    const botoesFinais = botoes?.length ? botoes : [{ text: "Entendi", style: "default" as const }];
    const pedido: PedidoAlerta = {
      id: ++proximoId,
      titulo: String(titulo || "Aviso"),
      mensagem: String(mensagem || ""),
      botoes: botoesFinais,
      cancelavel: opcoes?.cancelable ?? false,
      aoDispensar: opcoes?.onDismiss,
    };
    // Evita que erros repetidos de rede enfileirem várias janelas idênticas.
    if (fila.some((pendente) => pendente.titulo === pedido.titulo && pendente.mensagem === pedido.mensagem)) return;
    // Se o layout ainda não estiver montado, a mensagem aguarda na fila.
    fila.push(pedido);
    avisar();
  },
};
