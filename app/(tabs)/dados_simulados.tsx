import { Alert } from "../../services/alertaUniversal";
import { onAuthStateChanged } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  writeBatch,
} from "firebase/firestore";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,

  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";

import { auth, db } from "../../services/firebaseConfig";
import { colors, styles , useThemeRevision} from "../../styles/globalStyles";
import PageHeader from "../../components/PageHeader";
import LabelBotao from "../../components/LabelBotao";

export default function DadosSimulados() {
  useThemeRevision();
  const [tipoUsuario, setTipoUsuario] = useState("");
  const [carregandoPerfil, setCarregandoPerfil] = useState(true);
  const [carregando, setCarregando] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (usuario) => {
      if (!usuario) {
        setTipoUsuario("");
        setCarregandoPerfil(false);
        return;
      }

      try {
        const usuarioSnap = await getDoc(doc(db, "usuarios", usuario.uid));
        const dados = usuarioSnap.exists() ? usuarioSnap.data() : null;
        setTipoUsuario(String(dados?.tipoUsuario || "").toLowerCase());
      } catch (error) {
        console.log(error);
        setTipoUsuario("");
      } finally {
        setCarregandoPerfil(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const doadoresSimulados = [
    {
      id: "mercado-solidario",
      nome: "Mercado Solidário",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "mercado@email.com",
    },
    {
      id: "mercearia-sao-jose",
      nome: "Mercearia São José",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "mercearia@email.com",
    },
    {
      id: "laticinios-esperanca",
      nome: "Laticínios Esperança",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "laticinios@email.com",
    },
    {
      id: "sitio-boa-colheita",
      nome: "Sítio Boa Colheita",
      tipoDoador: "Produtor rural",
      cidade: "Itapira",
      contato: "sitio@email.com",
    },
    {
      id: "limpeza-amiga",
      nome: "Limpeza Amiga",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "limpeza@email.com",
    },
    {
      id: "casa-limpa-distribuidora",
      nome: "Casa Limpa Distribuidora",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "casalimpa@email.com",
    },
    {
      id: "farmacia-popular",
      nome: "Farmácia Popular",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "farmacia@email.com",
    },
    {
      id: "comunidade-esperanca",
      nome: "Comunidade Esperança",
      tipoDoador: "Grupo comunitário",
      cidade: "Itapira",
      contato: "comunidade@email.com",
    },
  ];

  const doacoesSimuladas = [
    {
      id: "doacao-simulada-001",
      doadorId: "mercado-solidario",
      nomeDoador: "Mercado Solidário",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "mercado@email.com",
      produto: "Arroz",
      categoriaGeral: "Alimentos",
      categoria: "Grãos e cereais",
      quantidade: 30,
      tipoQuantidade: "kg",
      data: new Date(2025, 2, 8),
    },
    {
      id: "doacao-simulada-002",
      doadorId: "mercado-solidario",
      nomeDoador: "Mercado Solidário",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "mercado@email.com",
      produto: "Feijão",
      categoriaGeral: "Alimentos",
      categoria: "Grãos e cereais",
      quantidade: 24,
      tipoQuantidade: "kg",
      data: new Date(2025, 4, 12),
    },
    {
      id: "doacao-simulada-003",
      doadorId: "mercado-solidario",
      nomeDoador: "Mercado Solidário",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "mercado@email.com",
      produto: "Arroz",
      categoriaGeral: "Alimentos",
      categoria: "Grãos e cereais",
      quantidade: 28,
      tipoQuantidade: "kg",
      data: new Date(2025, 7, 10),
    },
    {
      id: "doacao-simulada-004",
      doadorId: "mercado-solidario",
      nomeDoador: "Mercado Solidário",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "mercado@email.com",
      produto: "Macarrão",
      categoriaGeral: "Alimentos",
      categoria: "Massas",
      quantidade: 35,
      tipoQuantidade: "unidades",
      data: new Date(2025, 10, 6),
    },
    {
      id: "doacao-simulada-005",
      doadorId: "mercado-solidario",
      nomeDoador: "Mercado Solidário",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "mercado@email.com",
      produto: "Arroz",
      categoriaGeral: "Alimentos",
      categoria: "Grãos e cereais",
      quantidade: 32,
      tipoQuantidade: "kg",
      data: new Date(2026, 0, 18),
    },
    {
      id: "doacao-simulada-006",
      doadorId: "mercado-solidario",
      nomeDoador: "Mercado Solidário",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "mercado@email.com",
      produto: "Feijão",
      categoriaGeral: "Alimentos",
      categoria: "Grãos e cereais",
      quantidade: 26,
      tipoQuantidade: "kg",
      data: new Date(2026, 4, 5),
    },

    {
      id: "doacao-simulada-007",
      doadorId: "mercearia-sao-jose",
      nomeDoador: "Mercearia São José",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "mercearia@email.com",
      produto: "Arroz",
      categoriaGeral: "Alimentos",
      categoria: "Grãos e cereais",
      quantidade: 18,
      tipoQuantidade: "kg",
      data: new Date(2025, 3, 16),
    },
    {
      id: "doacao-simulada-008",
      doadorId: "mercearia-sao-jose",
      nomeDoador: "Mercearia São José",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "mercearia@email.com",
      produto: "Farinha",
      categoriaGeral: "Alimentos",
      categoria: "Grãos e cereais",
      quantidade: 16,
      tipoQuantidade: "kg",
      data: new Date(2025, 6, 20),
    },
    {
      id: "doacao-simulada-009",
      doadorId: "mercearia-sao-jose",
      nomeDoador: "Mercearia São José",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "mercearia@email.com",
      produto: "Macarrão",
      categoriaGeral: "Alimentos",
      categoria: "Massas",
      quantidade: 24,
      tipoQuantidade: "unidades",
      data: new Date(2025, 9, 9),
    },
    {
      id: "doacao-simulada-010",
      doadorId: "mercearia-sao-jose",
      nomeDoador: "Mercearia São José",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "mercearia@email.com",
      produto: "Feijão",
      categoriaGeral: "Alimentos",
      categoria: "Grãos e cereais",
      quantidade: 20,
      tipoQuantidade: "kg",
      data: new Date(2026, 2, 14),
    },

    {
      id: "doacao-simulada-011",
      doadorId: "laticinios-esperanca",
      nomeDoador: "Laticínios Esperança",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "laticinios@email.com",
      produto: "Leite",
      categoriaGeral: "Alimentos",
      categoria: "Leites e derivados",
      quantidade: 40,
      tipoQuantidade: "litros",
      data: new Date(2025, 1, 22),
    },
    {
      id: "doacao-simulada-012",
      doadorId: "laticinios-esperanca",
      nomeDoador: "Laticínios Esperança",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "laticinios@email.com",
      produto: "Leite",
      categoriaGeral: "Alimentos",
      categoria: "Leites e derivados",
      quantidade: 45,
      tipoQuantidade: "litros",
      data: new Date(2025, 5, 15),
    },
    {
      id: "doacao-simulada-013",
      doadorId: "laticinios-esperanca",
      nomeDoador: "Laticínios Esperança",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "laticinios@email.com",
      produto: "Queijo",
      categoriaGeral: "Alimentos",
      categoria: "Leites e derivados",
      quantidade: 12,
      tipoQuantidade: "kg",
      data: new Date(2025, 8, 12),
    },
    {
      id: "doacao-simulada-014",
      doadorId: "laticinios-esperanca",
      nomeDoador: "Laticínios Esperança",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "laticinios@email.com",
      produto: "Leite",
      categoriaGeral: "Alimentos",
      categoria: "Leites e derivados",
      quantidade: 50,
      tipoQuantidade: "litros",
      data: new Date(2026, 1, 21),
    },
    {
      id: "doacao-simulada-015",
      doadorId: "laticinios-esperanca",
      nomeDoador: "Laticínios Esperança",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "laticinios@email.com",
      produto: "Iogurte",
      categoriaGeral: "Alimentos",
      categoria: "Leites e derivados",
      quantidade: 30,
      tipoQuantidade: "unidades",
      data: new Date(2026, 4, 28),
    },

    {
      id: "doacao-simulada-016",
      doadorId: "sitio-boa-colheita",
      nomeDoador: "Sítio Boa Colheita",
      tipoDoador: "Produtor rural",
      cidade: "Itapira",
      contato: "sitio@email.com",
      produto: "Banana",
      categoriaGeral: "Alimentos",
      categoria: "Hortifruti",
      quantidade: 35,
      tipoQuantidade: "kg",
      data: new Date(2025, 3, 25),
    },
    {
      id: "doacao-simulada-017",
      doadorId: "sitio-boa-colheita",
      nomeDoador: "Sítio Boa Colheita",
      tipoDoador: "Produtor rural",
      cidade: "Itapira",
      contato: "sitio@email.com",
      produto: "Batata",
      categoriaGeral: "Alimentos",
      categoria: "Hortifruti",
      quantidade: 42,
      tipoQuantidade: "kg",
      data: new Date(2025, 7, 18),
    },
    {
      id: "doacao-simulada-018",
      doadorId: "sitio-boa-colheita",
      nomeDoador: "Sítio Boa Colheita",
      tipoDoador: "Produtor rural",
      cidade: "Itapira",
      contato: "sitio@email.com",
      produto: "Tomate",
      categoriaGeral: "Alimentos",
      categoria: "Hortifruti",
      quantidade: 28,
      tipoQuantidade: "kg",
      data: new Date(2026, 3, 4),
    },

    {
      id: "doacao-simulada-019",
      doadorId: "limpeza-amiga",
      nomeDoador: "Limpeza Amiga",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "limpeza@email.com",
      produto: "Detergente",
      categoriaGeral: "Limpeza",
      categoria: "Produtos de limpeza",
      quantidade: 55,
      tipoQuantidade: "unidades",
      data: new Date(2025, 1, 17),
    },
    {
      id: "doacao-simulada-020",
      doadorId: "limpeza-amiga",
      nomeDoador: "Limpeza Amiga",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "limpeza@email.com",
      produto: "Sabão em pó",
      categoriaGeral: "Limpeza",
      categoria: "Produtos de limpeza",
      quantidade: 30,
      tipoQuantidade: "kg",
      data: new Date(2025, 4, 20),
    },
    {
      id: "doacao-simulada-021",
      doadorId: "limpeza-amiga",
      nomeDoador: "Limpeza Amiga",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "limpeza@email.com",
      produto: "Desinfetante",
      categoriaGeral: "Limpeza",
      categoria: "Produtos de limpeza",
      quantidade: 42,
      tipoQuantidade: "litros",
      data: new Date(2025, 7, 13),
    },
    {
      id: "doacao-simulada-022",
      doadorId: "limpeza-amiga",
      nomeDoador: "Limpeza Amiga",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "limpeza@email.com",
      produto: "Água sanitária",
      categoriaGeral: "Limpeza",
      categoria: "Produtos de limpeza",
      quantidade: 36,
      tipoQuantidade: "litros",
      data: new Date(2026, 0, 26),
    },
    {
      id: "doacao-simulada-023",
      doadorId: "limpeza-amiga",
      nomeDoador: "Limpeza Amiga",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "limpeza@email.com",
      produto: "Detergente",
      categoriaGeral: "Limpeza",
      categoria: "Produtos de limpeza",
      quantidade: 60,
      tipoQuantidade: "unidades",
      data: new Date(2026, 4, 9),
    },

    {
      id: "doacao-simulada-024",
      doadorId: "casa-limpa-distribuidora",
      nomeDoador: "Casa Limpa Distribuidora",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "casalimpa@email.com",
      produto: "Sabão em barra",
      categoriaGeral: "Limpeza",
      categoria: "Produtos de limpeza",
      quantidade: 70,
      tipoQuantidade: "unidades",
      data: new Date(2025, 2, 10),
    },
    {
      id: "doacao-simulada-025",
      doadorId: "casa-limpa-distribuidora",
      nomeDoador: "Casa Limpa Distribuidora",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "casalimpa@email.com",
      produto: "Esponja",
      categoriaGeral: "Limpeza",
      categoria: "Produtos de limpeza",
      quantidade: 80,
      tipoQuantidade: "unidades",
      data: new Date(2025, 6, 22),
    },
    {
      id: "doacao-simulada-026",
      doadorId: "casa-limpa-distribuidora",
      nomeDoador: "Casa Limpa Distribuidora",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "casalimpa@email.com",
      produto: "Detergente",
      categoriaGeral: "Limpeza",
      categoria: "Produtos de limpeza",
      quantidade: 45,
      tipoQuantidade: "unidades",
      data: new Date(2026, 2, 18),
    },

    {
      id: "doacao-simulada-027",
      doadorId: "farmacia-popular",
      nomeDoador: "Farmácia Popular",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "farmacia@email.com",
      produto: "Sabonete",
      categoriaGeral: "Higiene",
      categoria: "Higiene pessoal",
      quantidade: 65,
      tipoQuantidade: "unidades",
      data: new Date(2025, 0, 30),
    },
    {
      id: "doacao-simulada-028",
      doadorId: "farmacia-popular",
      nomeDoador: "Farmácia Popular",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "farmacia@email.com",
      produto: "Pasta de dente",
      categoriaGeral: "Higiene",
      categoria: "Higiene pessoal",
      quantidade: 52,
      tipoQuantidade: "unidades",
      data: new Date(2025, 4, 6),
    },
    {
      id: "doacao-simulada-029",
      doadorId: "farmacia-popular",
      nomeDoador: "Farmácia Popular",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "farmacia@email.com",
      produto: "Escova de dente",
      categoriaGeral: "Higiene",
      categoria: "Higiene pessoal",
      quantidade: 48,
      tipoQuantidade: "unidades",
      data: new Date(2025, 8, 16),
    },
    {
      id: "doacao-simulada-030",
      doadorId: "farmacia-popular",
      nomeDoador: "Farmácia Popular",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "farmacia@email.com",
      produto: "Absorvente",
      categoriaGeral: "Higiene",
      categoria: "Higiene pessoal",
      quantidade: 70,
      tipoQuantidade: "unidades",
      data: new Date(2026, 1, 8),
    },
    {
      id: "doacao-simulada-031",
      doadorId: "farmacia-popular",
      nomeDoador: "Farmácia Popular",
      tipoDoador: "Empresa",
      cidade: "Itapira",
      contato: "farmacia@email.com",
      produto: "Sabonete",
      categoriaGeral: "Higiene",
      categoria: "Higiene pessoal",
      quantidade: 58,
      tipoQuantidade: "unidades",
      data: new Date(2026, 4, 24),
    },

    {
      id: "doacao-simulada-032",
      doadorId: "comunidade-esperanca",
      nomeDoador: "Comunidade Esperança",
      tipoDoador: "Grupo comunitário",
      cidade: "Itapira",
      contato: "comunidade@email.com",
      produto: "Sabonete",
      categoriaGeral: "Higiene",
      categoria: "Higiene pessoal",
      quantidade: 30,
      tipoQuantidade: "unidades",
      data: new Date(2025, 2, 19),
    },
    {
      id: "doacao-simulada-033",
      doadorId: "comunidade-esperanca",
      nomeDoador: "Comunidade Esperança",
      tipoDoador: "Grupo comunitário",
      cidade: "Itapira",
      contato: "comunidade@email.com",
      produto: "Pasta de dente",
      categoriaGeral: "Higiene",
      categoria: "Higiene pessoal",
      quantidade: 25,
      tipoQuantidade: "unidades",
      data: new Date(2025, 6, 11),
    },
    {
      id: "doacao-simulada-034",
      doadorId: "comunidade-esperanca",
      nomeDoador: "Comunidade Esperança",
      tipoDoador: "Grupo comunitário",
      cidade: "Itapira",
      contato: "comunidade@email.com",
      produto: "Lenço umedecido",
      categoriaGeral: "Higiene",
      categoria: "Higiene pessoal",
      quantidade: 34,
      tipoQuantidade: "unidades",
      data: new Date(2025, 10, 23),
    },
    {
      id: "doacao-simulada-035",
      doadorId: "comunidade-esperanca",
      nomeDoador: "Comunidade Esperança",
      tipoDoador: "Grupo comunitário",
      cidade: "Itapira",
      contato: "comunidade@email.com",
      produto: "Absorvente",
      categoriaGeral: "Higiene",
      categoria: "Higiene pessoal",
      quantidade: 45,
      tipoQuantidade: "unidades",
      data: new Date(2026, 3, 25),
    },
  ];

  const itensPrioritariosSimulados = [
    {
      id: "item-prioritario-arroz",
      nome: "Arroz",
      categoria: "Grãos e cereais",
      categoriaGeral: "Alimentos",
      motivo:
        "Item essencial para as refeições diárias. Deve recomendar doadores com histórico em Grãos e cereais.",
      tipoQuantidade: "kg",
      nivelPrioridadeDoacao: "alta",
      campanha: true,
    },
    {
      id: "item-prioritario-leite",
      nome: "Leite",
      categoria: "Leites e derivados",
      categoriaGeral: "Alimentos",
      motivo:
        "Item recorrente no cardápio das crianças. Deve recomendar doadores com histórico em Leites e derivados.",
      tipoQuantidade: "litros",
      nivelPrioridadeDoacao: "alta",
      campanha: true,
    },
    {
      id: "item-prioritario-detergente",
      nome: "Detergente",
      categoria: "Produtos de limpeza",
      categoriaGeral: "Limpeza",
      motivo:
        "Produto necessário para limpeza da cozinha e utensílios. Deve recomendar doadores de limpeza.",
      tipoQuantidade: "unidades",
      nivelPrioridadeDoacao: "media",
      campanha: true,
    },
    {
      id: "item-prioritario-sabonete",
      nome: "Sabonete",
      categoria: "Higiene pessoal",
      categoriaGeral: "Higiene",
      motivo:
        "Item importante para higiene das crianças. Deve recomendar doadores de higiene pessoal.",
      tipoQuantidade: "unidades",
      nivelPrioridadeDoacao: "media",
      campanha: true,
    },
    {
      id: "item-prioritario-banana",
      nome: "Banana",
      categoria: "Hortifruti",
      categoriaGeral: "Alimentos",
      motivo:
        "Item de consumo rápido e útil para lanches. Deve recomendar doadores com histórico em Hortifruti.",
      tipoQuantidade: "kg",
      nivelPrioridadeDoacao: "baixa",
      campanha: false,
    },
  ];

  const inserirDadosSimulados = async () => {
    if (carregando) return;

    Alert.alert(
      "Inserir dados simulados",
      "Essa ação vai adicionar uma nova base fictícia mais organizada para testar a IA, os grupos de doadores e as recomendações dos itens prioritários.",
      [
        {
          text: "Cancelar",
          style: "cancel",
        },
        {
          text: "Inserir",
          onPress: salvarDadosSimulados,
        },
      ]
    );
  };

  const salvarDadosSimulados = async () => {
    try {
      setCarregando(true);

      const batch = writeBatch(db);
      const agora = new Date();

      doadoresSimulados.forEach((doador) => {
        const doadorRef = doc(db, "doadores", doador.id);

        batch.set(
          doadorRef,
          {
            ...doador,
            criadoEm: agora,
            atualizadoEm: agora,
            dadoSimulado: true,
          },
          { merge: true }
        );
      });

      doacoesSimuladas.forEach((doacao) => {
        const doacaoRef = doc(db, "doacoes", doacao.id);
        const mes = String(doacao.data.getMonth() + 1).padStart(2, "0");
        const ano = String(doacao.data.getFullYear());

        batch.set(
          doacaoRef,
          {
            ...doacao,
            origem: "Doação",
            mes,
            ano,
            criadoEm: agora,
            atualizadoEm: agora,
            dadoSimulado: true,
          },
          { merge: true }
        );
      });

      itensPrioritariosSimulados.forEach((item) => {
        const itemRef = doc(db, "itensPrioritarios", item.id);

        batch.set(
          itemRef,
          {
            ...item,
            prioridadeDoacao: true,
            manual: true,
            criadoEm: agora,
            atualizadoEm: agora,
            dadoSimulado: true,
          },
          { merge: true }
        );
      });

      await batch.commit();

      Alert.alert("Sucesso", "Dados simulados inseridos com sucesso!");
    } catch (error) {
      console.log(error);
      Alert.alert("Erro", "Não foi possível inserir os dados simulados.");
    } finally {
      setCarregando(false);
    }
  };

  const apagarDadosSimulados = async () => {
    if (carregando) return;

    Alert.alert(
      "Apagar dados simulados",
      "Essa ação vai excluir apenas documentos marcados como dadoSimulado: true nas coleções doadores, doacoes e itensPrioritarios.",
      [
        {
          text: "Cancelar",
          style: "cancel",
        },
        {
          text: "Apagar",
          style: "destructive",
          onPress: excluirDadosSimulados,
        },
      ]
    );
  };

  const excluirDadosSimulados = async () => {
    try {
      setCarregando(true);

      const consultaDoadores = query(
        collection(db, "doadores"),
        where("dadoSimulado", "==", true)
      );

      const consultaDoacoes = query(
        collection(db, "doacoes"),
        where("dadoSimulado", "==", true)
      );

      const consultaItensPrioritarios = query(
        collection(db, "itensPrioritarios"),
        where("dadoSimulado", "==", true)
      );

      const [snapshotDoadores, snapshotDoacoes, snapshotItensPrioritarios] =
        await Promise.all([
          getDocs(consultaDoadores),
          getDocs(consultaDoacoes),
          getDocs(consultaItensPrioritarios),
        ]);

      const exclusoes: Promise<void>[] = [];

      snapshotDoadores.forEach((documento) => {
        exclusoes.push(deleteDoc(doc(db, "doadores", documento.id)));
      });

      snapshotDoacoes.forEach((documento) => {
        exclusoes.push(deleteDoc(doc(db, "doacoes", documento.id)));
      });

      snapshotItensPrioritarios.forEach((documento) => {
        exclusoes.push(deleteDoc(doc(db, "itensPrioritarios", documento.id)));
      });

      await Promise.all(exclusoes);

      Alert.alert("Sucesso", "Dados simulados apagados com sucesso!");
    } catch (error) {
      console.log(error);
      Alert.alert("Erro", "Não foi possível apagar os dados simulados.");
    } finally {
      setCarregando(false);
    }
  };

  if (carregandoPerfil) {
    return (
      <View
        style={[
          styles.container,
          {
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
          },
        ]}
      >
        <ActivityIndicator size="large" color={colors.principal} />
        <Text style={{ marginTop: 10 }}>Carregando permissões...</Text>
      </View>
    );
  }

  if (tipoUsuario !== "administrador") {
    return (
      <View style={styles.container}>
        <PageHeader titulo="Acesso restrito" subtitulo="Somente administradores podem acessar Dados Simulados." icone="lock-closed" tom="perigo" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <PageHeader titulo="Dados Simulados" subtitulo="Área temporária para inserir e remover dados fictícios usados no teste da IA, dos grupos de doadores e das recomendações dos itens prioritários." icone="flask" tom="roxo" />

      <View style={styles.card}>
        <Text style={styles.nome}>Base de teste da IA</Text>

        <Text
          style={{
            color: colors.textoSuave,
            lineHeight: 22,
            marginBottom: 12,
          }}
        >
          Esta tela insere uma base fictícia mais limpa, criada para demonstrar
          que a API K-Means consegue separar perfis de doadores e apoiar as
          recomendações dos itens prioritários.
        </Text>

        <Text style={{ color: colors.textoSuave, lineHeight: 22 }}>
          Perfil 1: doadores de alimentos básicos, como arroz, feijão, massas,
          leite, derivados e hortifruti.
        </Text>

        <Text style={{ color: colors.textoSuave, lineHeight: 22 }}>
          Perfil 2: doadores de produtos de limpeza, como detergente, sabão,
          desinfetante, água sanitária e esponja.
        </Text>

        <Text style={{ color: colors.textoSuave, lineHeight: 22 }}>
          Perfil 3: doadores de higiene pessoal, como sabonete, pasta de dente,
          escova, absorvente e lenço umedecido.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.nome}>O que será criado</Text>

        <Text style={{ color: colors.textoSuave, lineHeight: 22 }}>
          • {doadoresSimulados.length} doadores fictícios
        </Text>

        <Text style={{ color: colors.textoSuave, lineHeight: 22 }}>
          • {doacoesSimuladas.length} doações fictícias
        </Text>

        <Text style={{ color: colors.textoSuave, lineHeight: 22 }}>
          • {itensPrioritariosSimulados.length} itens prioritários fictícios
        </Text>

        <Text style={{ color: colors.textoSuave, lineHeight: 22 }}>
          • Dados marcados com dadoSimulado: true
        </Text>

        <Text style={{ color: colors.textoSuave, lineHeight: 22 }}>
          • Período: de 2025 até 2026
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.nome}>Testes esperados</Text>

        <Text style={{ color: colors.textoSuave, lineHeight: 22 }}>
          • Arroz deve recomendar Mercado Solidário e Mercearia São José.
        </Text>

        <Text style={{ color: colors.textoSuave, lineHeight: 22 }}>
          • Leite deve recomendar Laticínios Esperança.
        </Text>

        <Text style={{ color: colors.textoSuave, lineHeight: 22 }}>
          • Detergente deve recomendar Limpeza Amiga e Casa Limpa Distribuidora.
        </Text>

        <Text style={{ color: colors.textoSuave, lineHeight: 22 }}>
          • Sabonete deve recomendar Farmácia Popular e Comunidade Esperança.
        </Text>
      </View>

      <Pressable
        disabled={carregando}
        style={[styles.botaoSalvar, carregando && { opacity: 0.6 }]}
        onPress={inserirDadosSimulados}
      >
        {carregando ? (
          <ActivityIndicator color={colors.textoClaro} />
        ) : (
          <LabelBotao icone="flask" estilo={styles.textoBotao}>Inserir dados simulados</LabelBotao>
        )}
      </Pressable>

      <Pressable
        disabled={carregando}
        style={[
          styles.botaoCancelar,
          {
            borderColor: colors.perigo,
            marginTop: 14,
          },
          carregando && { opacity: 0.6 },
        ]}
        onPress={apagarDadosSimulados}
      >
        <Text
          style={[
            styles.textoCancelar,
            {
              color: colors.perigo,
            },
          ]}
        >
          Apagar dados simulados
        </Text>
      </Pressable>

      {carregando && (
        <Text style={{ textAlign: "center", marginTop: 12 }}>
          Processando dados...
        </Text>
      )}

      <View style={{ height: 30 }} />
    </ScrollView>
  );
}
