import { createContext, useContext } from "react";

export type PerfilDoador = {
  uid: string;
  nome: string;
  email: string;
  telefone: string;
};

type Valor = {
  perfil: PerfilDoador;
  atualizarPerfil: (dados: Partial<PerfilDoador>) => void;
};

export const DoadorContext = createContext<Valor | null>(null);

export function useDoador() {
  const valor = useContext(DoadorContext);

  if (!valor) {
    throw new Error("useDoador precisa estar dentro de app/doador/_layout");
  }

  return valor;
}
