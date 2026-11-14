import json
import math
import re
import unicodedata
from collections import Counter
from datetime import datetime, timezone

import azure.functions as func
import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.preprocessing import StandardScaler

app = func.FunctionApp(http_auth_level=func.AuthLevel.ANONYMOUS)


MESES_PT = {
    1: "Janeiro",
    2: "Fevereiro",
    3: "Março",
    4: "Abril",
    5: "Maio",
    6: "Junho",
    7: "Julho",
    8: "Agosto",
    9: "Setembro",
    10: "Outubro",
    11: "Novembro",
    12: "Dezembro",
}


ORDEM_GRUPOS = {
    "Higiene": 1,
    "Limpeza": 2,
    "Alimentos": 3,
    "Outros": 4,
}


CATEGORIAS_POR_GRUPO = {
    "Alimentos": [
        "Grãos e cereais",
        "Graos e cereais",
        "Massas",
        "Enlatados e conservas",
        "Leites e derivados",
        "Carnes e proteínas",
        "Carnes e proteinas",
        "Hortifruti",
        "Bebidas",
        "Óleos",
        "Oleos",
    ],
    "Limpeza": [
        "Produtos de limpeza",
        "Limpeza",
    ],
    "Higiene": [
        "Higiene pessoal",
    ],
}


def converter_json(valor):
    if isinstance(valor, (np.integer,)):
        return int(valor)
    if isinstance(valor, (np.floating,)):
        return float(valor)
    if isinstance(valor, (np.ndarray,)):
        return valor.tolist()
    if isinstance(valor, (datetime,)):
        return valor.isoformat()
    return str(valor)


def limpar_para_json(valor):
    """
    Remove valores que quebram o JSON no React Native, como NaN, Infinity,
    numpy.float64('nan') e objetos do pandas/numpy.
    """
    if valor is None:
        return None

    if isinstance(valor, dict):
        return {str(chave): limpar_para_json(conteudo) for chave, conteudo in valor.items()}

    if isinstance(valor, list):
        return [limpar_para_json(item) for item in valor]

    if isinstance(valor, tuple):
        return [limpar_para_json(item) for item in valor]

    if isinstance(valor, (np.integer,)):
        return int(valor)

    if isinstance(valor, (np.floating, float)):
        try:
            if math.isnan(float(valor)) or math.isinf(float(valor)):
                return None
        except Exception:
            return None

        return float(valor)

    if isinstance(valor, (np.ndarray,)):
        return limpar_para_json(valor.tolist())

    if isinstance(valor, (datetime,)):
        return valor.isoformat()

    try:
        if pd.isna(valor):
            return None
    except Exception:
        pass

    return valor


def gerar_json(dados):
    dados_limpos = limpar_para_json(dados)
    return json.dumps(
        dados_limpos,
        ensure_ascii=False,
        default=converter_json,
        allow_nan=False,
    )


def normalizar_texto(valor):
    texto = str(valor or "").strip().lower()
    texto = unicodedata.normalize("NFD", texto)
    texto = "".join(ch for ch in texto if unicodedata.category(ch) != "Mn")
    texto = re.sub(r"\s+", " ", texto)
    return texto


def texto(valor, padrao=""):
    valor = str(valor or "").strip()
    return valor if valor else padrao


def numero(valor):
    try:
        if valor is None:
            return 0.0

        valor = str(valor).replace(",", ".").strip()
        convertido = float(valor)

        if math.isnan(convertido) or convertido < 0:
            return 0.0

        return convertido
    except Exception:
        return 0.0


def definir_categoria_geral(categoria, categoria_geral=""):
    categoria_geral_normalizada = normalizar_texto(categoria_geral)

    if categoria_geral_normalizada in ["alimento", "alimentos"]:
        return "Alimentos"

    if categoria_geral_normalizada in ["limpeza", "produtos de limpeza"]:
        return "Limpeza"

    if categoria_geral_normalizada in ["higiene", "higiene pessoal"]:
        return "Higiene"

    categoria_normalizada = normalizar_texto(categoria)

    for grupo, categorias in CATEGORIAS_POR_GRUPO.items():
        categorias_normalizadas = [normalizar_texto(item) for item in categorias]

        if categoria_normalizada in categorias_normalizadas:
            return grupo

    return texto(categoria_geral, "Outros")


def obter_data(valor):
    if not valor:
        return None

    if isinstance(valor, datetime):
        return valor.replace(tzinfo=None)

    if isinstance(valor, (int, float)):
        try:
            return datetime.fromtimestamp(valor / 1000 if valor > 10_000_000_000 else valor)
        except Exception:
            return None

    valor = str(valor).strip()

    formatos = [
        "%Y-%m-%dT%H:%M:%S.%f%z",
        "%Y-%m-%dT%H:%M:%S%z",
        "%Y-%m-%dT%H:%M:%S.%fZ",
        "%Y-%m-%dT%H:%M:%S",
        "%Y-%m-%d",
        "%d/%m/%Y",
        "%d/%m/%y",
    ]

    for formato in formatos:
        try:
            data = datetime.strptime(valor, formato)
            return data.replace(tzinfo=None)
        except Exception:
            pass

    try:
        data = pd.to_datetime(valor, errors="coerce")
        if pd.isna(data):
            return None
        return data.to_pydatetime().replace(tzinfo=None)
    except Exception:
        return None


def obter_mes(linha):
    mes = texto(linha.get("mes"))

    if mes.isdigit():
        mes_int = int(mes)
        if 1 <= mes_int <= 12:
            return mes_int

    data = linha.get("data_obj")

    if data:
        return int(data.month)

    return None


def nome_mes(numero_mes):
    try:
        return MESES_PT.get(int(numero_mes), "Mês não informado")
    except Exception:
        return "Mês não informado"


def lista_mais_frequente(valores, limite=8):
    valores_limpos = [texto(valor) for valor in valores if texto(valor)]
    return [item for item, _ in Counter(valores_limpos).most_common(limite)]


def meses_mais_frequentes(meses, limite=6):
    meses_validos = []

    for mes in meses:
        try:
            mes_int = int(mes)
            if 1 <= mes_int <= 12:
                meses_validos.append(mes_int)
        except Exception:
            pass

    return [
        {
            "numero": int(mes),
            "nome": nome_mes(mes),
            "total": int(total),
        }
        for mes, total in Counter(meses_validos).most_common(limite)
    ]


def calcular_regularidade(datas):
    datas_validas = sorted([data for data in datas if data is not None])

    if len(datas_validas) <= 1:
        return "Baixa", None, 0

    diferencas = []

    for indice in range(1, len(datas_validas)):
        diferenca = (datas_validas[indice] - datas_validas[indice - 1]).days

        if diferenca >= 0:
            diferencas.append(diferenca)

    if not diferencas:
        return "Baixa", None, 0

    media = sum(diferencas) / len(diferencas)

    if media <= 35:
        return "Alta", round(media, 1), 3

    if media <= 75:
        return "Média", round(media, 1), 2

    return "Baixa", round(media, 1), 1


def resposta_erro(mensagem, status_code=400):
    return func.HttpResponse(
        gerar_json({"erro": mensagem}),
        status_code=status_code,
        mimetype="application/json; charset=utf-8",
    )


def montar_perfil(grupo_dominante, categorias, frequencia_total, quantidade_total, regularidade):
    categoria_principal = categorias[0] if categorias else "categorias variadas"

    if grupo_dominante == "Higiene":
        return f"Doadores com perfil predominante de higiene pessoal, com maior presença em {categoria_principal}."

    if grupo_dominante == "Limpeza":
        return f"Doadores com perfil predominante de produtos de limpeza, com maior presença em {categoria_principal}."

    if grupo_dominante == "Alimentos":
        return f"Doadores com perfil predominante de alimentos, com maior presença em {categoria_principal}."

    if frequencia_total >= 6 and quantidade_total >= 50:
        return f"Doadores recorrentes de alto volume, com destaque para {categoria_principal}."

    if regularidade == "Alta":
        return f"Doadores regulares, com histórico frequente em {categoria_principal}."

    return "Doadores ocasionais ou com comportamento variado."


def gerar_recomendacao(grupo_dominante, categorias, meses, regularidade):
    categoria_principal = categorias[0] if categorias else grupo_dominante
    meses_texto = ", ".join([item["nome"] for item in meses[:3]]) if meses else "períodos com maior histórico"

    if grupo_dominante == "Higiene":
        return (
            f"Grupo mais indicado para pedidos de higiene pessoal, especialmente {categoria_principal}. "
            f"Usar como apoio em campanhas nos meses de {meses_texto}."
        )

    if grupo_dominante == "Limpeza":
        return (
            f"Grupo mais indicado para pedidos de produtos de limpeza, especialmente {categoria_principal}. "
            f"Usar como apoio em campanhas nos meses de {meses_texto}."
        )

    if grupo_dominante == "Alimentos":
        return (
            f"Grupo mais indicado para pedidos de alimentos, especialmente {categoria_principal}. "
            f"Para itens específicos, priorizar doadores que já doaram a mesma categoria."
        )

    return (
        f"Grupo compatível com pedidos de {categoria_principal}. "
        f"Usar como apoio em campanhas nos meses de {meses_texto}."
    )


def calcular_pureza_grupo(grupos_gerais):
    if not grupos_gerais:
        return "Outros", 0.0

    contagem = Counter(grupos_gerais)
    grupo_dominante, total_dominante = contagem.most_common(1)[0]
    pureza = total_dominante / max(1, len(grupos_gerais))
    return grupo_dominante, round(pureza, 2)


@app.route(route="analisar-doacoes", methods=["POST"])
def analisar_doacoes(req: func.HttpRequest) -> func.HttpResponse:
    try:
        dados = req.get_json()

        if isinstance(dados, dict):
            doacoes = dados.get("doacoes") or dados.get("dados") or dados.get("items") or []
        else:
            doacoes = dados

        if not isinstance(doacoes, list) or len(doacoes) == 0:
            return resposta_erro("Envie uma lista de doações para análise.")

        linhas = []

        for item in doacoes:
            if not isinstance(item, dict):
                continue

            categoria = texto(item.get("categoria"), "Categoria não informada")
            categoria_geral = definir_categoria_geral(categoria, item.get("categoriaGeral"))
            data_obj = obter_data(item.get("dataEntrada") or item.get("data") or item.get("criadoEm"))

            linha = {
                "nome": texto(item.get("nome") or item.get("produto"), "Item não informado"),
                "categoria": categoria,
                "categoriaNormalizada": normalizar_texto(categoria),
                "categoriaGeral": categoria_geral,
                "quantidade": numero(item.get("quantidade")),
                "unidade": texto(item.get("unidade") or item.get("tipoQuantidade"), "unidades"),
                "origem": texto(item.get("origem"), "doacao"),
                "doadorId": texto(item.get("doadorId")),
                "nomeDoador": texto(item.get("nomeDoador"), "Doador não informado"),
                "cidade": texto(item.get("cidade") or item.get("cidadeDoador"), "Cidade não informada"),
                "contato": texto(item.get("contato") or item.get("contatoDoador"), "Contato não informado"),
                "mes": texto(item.get("mes")),
                "ano": texto(item.get("ano")),
                "dataEntrada": texto(item.get("dataEntrada")),
                "data_obj": data_obj,
            }

            linha["mesNumero"] = obter_mes(linha)

            if linha["quantidade"] > 0:
                linhas.append(linha)

        df = pd.DataFrame(linhas)

        if df.empty:
            return resposta_erro("Não há doações válidas para análise.")

        df["chaveDoador"] = df.apply(
            lambda row: row["doadorId"] or f"{row['nomeDoador']}|{row['contato']}",
            axis=1,
        )

        hoje = datetime.now(timezone.utc).replace(tzinfo=None)
        resumo_doadores = []

        for chave, grupo in df.groupby("chaveDoador"):
            datas = [data for data in grupo["data_obj"].tolist() if data is not None]
            ultima_data = max(datas) if datas else None
            dias_desde_ultima = (hoje - ultima_data).days if ultima_data else 999
            regularidade, media_dias, regularidade_score = calcular_regularidade(datas)

            frequencia = int(len(grupo))
            quantidade_total = float(grupo["quantidade"].sum())
            quantidade_media = float(grupo["quantidade"].mean())

            grupos_gerais = grupo["categoriaGeral"].tolist()
            grupo_dominante, pureza = calcular_pureza_grupo(grupos_gerais)

            primeira = grupo.iloc[0]

            resumo_doadores.append({
                "chaveDoador": chave,
                "nome": primeira["nomeDoador"],
                "cidade": primeira["cidade"],
                "contato": primeira["contato"],
                "frequencia": frequencia,
                "quantidade_total": round(quantidade_total, 2),
                "quantidade_media": round(quantidade_media, 2),
                "dias_desde_ultima_doacao": int(dias_desde_ultima),
                "regularidade": regularidade,
                "regularidade_score": regularidade_score,
                "media_dias_entre_doacoes": media_dias,
                "grupo_dominante": grupo_dominante,
                "pureza_grupo": pureza,
                "categorias": lista_mais_frequente(grupo["categoria"].tolist(), 8),
                "grupos_gerais": lista_mais_frequente(grupo["categoriaGeral"].tolist(), 4),
                "produtos": lista_mais_frequente(grupo["nome"].tolist(), 8),
                "meses_frequentes": meses_mais_frequentes(grupo["mesNumero"].dropna().tolist(), 6),
                "meses": [item["nome"] for item in meses_mais_frequentes(grupo["mesNumero"].dropna().tolist(), 6)],
                "ultima_doacao": ultima_data.strftime("%d/%m/%Y") if ultima_data else "Data não informada",
            })

        resumo = pd.DataFrame(resumo_doadores)

        if resumo.empty:
            return resposta_erro("Não há doadores válidos para análise.")

        if len(resumo) == 1:
            resumo["cluster"] = 0
        else:
            quantidade_clusters = min(3, len(resumo))

            # Características numéricas: entram no K-Means, mas com peso menor.
            numericas = resumo[[
                "frequencia",
                "quantidade_total",
                "quantidade_media",
                "dias_desde_ultima_doacao",
                "regularidade_score",
                "pureza_grupo",
            ]].copy()

            numericas["dias_desde_ultima_doacao"] = numericas["dias_desde_ultima_doacao"].clip(upper=999)

            numericas_normalizadas = StandardScaler().fit_transform(numericas)

            # Características categóricas: entram com peso maior para evitar mistura sem sentido.
            # Aqui está a principal correção: categoria e categoria geral passam a guiar o agrupamento.
            grupos_dummies = pd.get_dummies(resumo["grupo_dominante"], prefix="grupo")
            grupos_dummies = grupos_dummies.reindex(
                columns=[
                    "grupo_Higiene",
                    "grupo_Limpeza",
                    "grupo_Alimentos",
                    "grupo_Outros",
                ],
                fill_value=0,
            )

            categorias_doador = []
            todas_categorias = sorted(df["categoria"].dropna().unique().tolist())

            for _, doador in resumo.iterrows():
                linha_categoria = {}

                for categoria in todas_categorias:
                    linha_categoria[f"cat_{categoria}"] = 1 if categoria in doador["categorias"] else 0

                categorias_doador.append(linha_categoria)

            categorias_dummies = pd.DataFrame(categorias_doador).fillna(0)

            peso_grupo_geral = 8
            peso_categoria_especifica = 5
            peso_numerico = 1

            features = np.concatenate(
                [
                    numericas_normalizadas * peso_numerico,
                    grupos_dummies.values * peso_grupo_geral,
                    categorias_dummies.values * peso_categoria_especifica,
                ],
                axis=1,
            )

            modelo = KMeans(
                n_clusters=quantidade_clusters,
                random_state=42,
                n_init=20,
            )

            resumo["cluster"] = modelo.fit_predict(features)

        clusters_temporarios = []

        for cluster_id in sorted(resumo["cluster"].unique()):
            grupo_cluster = resumo[resumo["cluster"] == cluster_id].copy()

            doadores = []
            categorias_cluster = []
            produtos_cluster = []
            meses_cluster = []
            grupos_gerais_cluster = []
            regularidades = []

            for _, row in grupo_cluster.iterrows():
                categorias_cluster.extend(row["categorias"])
                produtos_cluster.extend(row["produtos"])
                grupos_gerais_cluster.extend(row["grupos_gerais"])
                meses_cluster.extend([item.get("numero") for item in row["meses_frequentes"]])
                regularidades.append(row["regularidade"])

                doadores.append({
                    "chave": row["chaveDoador"],
                    "nome": row["nome"],
                    "cidade": row["cidade"],
                    "contato": row["contato"],
                    "categorias": row["categorias"],
                    "grupos_gerais": row["grupos_gerais"],
                    "produtos": row["produtos"],
                    "meses": row["meses"],
                    "meses_frequentes": row["meses_frequentes"],
                    "ultima_doacao": row["ultima_doacao"],
                    "frequencia": int(row["frequencia"]),
                    "quantidade_total": round(float(row["quantidade_total"]), 2),
                    "quantidade_media": round(float(row["quantidade_media"]), 2),
                    "regularidade": row["regularidade"],
                    "media_dias_entre_doacoes": row["media_dias_entre_doacoes"],
                    "dias_desde_ultima_doacao": int(row["dias_desde_ultima_doacao"]),
                    "grupo_dominante": row["grupo_dominante"],
                    "pureza_grupo": round(float(row["pureza_grupo"]), 2),
                })

            doadores = sorted(
                doadores,
                key=lambda item: (
                    ORDEM_GRUPOS.get(item.get("grupo_dominante", "Outros"), 9),
                    -item.get("frequencia", 0),
                    -item.get("quantidade_total", 0),
                ),
            )

            categorias_ordenadas = lista_mais_frequente(categorias_cluster, 8)
            produtos_ordenados = lista_mais_frequente(produtos_cluster, 8)
            grupos_gerais_ordenados = lista_mais_frequente(grupos_gerais_cluster, 4)
            meses_ordenados = meses_mais_frequentes(meses_cluster, 6)

            grupo_dominante, pureza_cluster = calcular_pureza_grupo(grupos_gerais_cluster)
            regularidade_principal = Counter(regularidades).most_common(1)[0][0] if regularidades else "Baixa"

            frequencia_total = int(grupo_cluster["frequencia"].sum())
            quantidade_total = float(grupo_cluster["quantidade_total"].sum())
            quantidade_media = float(grupo_cluster["quantidade_media"].mean())

            clusters_temporarios.append({
                "cluster_original": int(cluster_id),
                "grupo_dominante": grupo_dominante,
                "pureza_cluster": pureza_cluster,
                "perfil": montar_perfil(
                    grupo_dominante,
                    categorias_ordenadas,
                    frequencia_total,
                    quantidade_total,
                    regularidade_principal,
                ),
                "categorias": categorias_ordenadas,
                "grupos_gerais": grupos_gerais_ordenados,
                "categoria_principal": categorias_ordenadas[0] if categorias_ordenadas else grupo_dominante,
                "categoria_geral_principal": grupo_dominante,
                "produtos_frequentes": produtos_ordenados,
                "meses_frequentes": meses_ordenados,
                "regularidade_principal": regularidade_principal,
                "quantidade_total": round(quantidade_total, 2),
                "quantidade_media": round(quantidade_media, 2),
                "frequencia": frequencia_total,
                "total_doadores": int(len(doadores)),
                "doadores": doadores,
                "recomendacao": gerar_recomendacao(
                    grupo_dominante,
                    categorias_ordenadas,
                    meses_ordenados,
                    regularidade_principal,
                ),
            })

        # Reordena os clusters para aparecerem de forma mais lógica no app:
        # Higiene, Limpeza, Alimentos e Outros, sem deixar de usar o cluster gerado pelo K-Means.
        clusters_temporarios = sorted(
            clusters_temporarios,
            key=lambda item: (
                ORDEM_GRUPOS.get(item["grupo_dominante"], 9),
                -item["pureza_cluster"],
                -item["frequencia"],
            ),
        )

        clusters = []

        for indice, item in enumerate(clusters_temporarios, start=1):
            item["grupo"] = indice
            item["cluster"] = int(item["cluster_original"])
            clusters.append(item)

        resposta = {
            "total_registros": int(len(df)),
            "total_doadores": int(df["chaveDoador"].nunique()),
            "total_grupos": int(len(clusters)),
            "clusters": clusters,
            "grupos": clusters,
            "algoritmo": "K-Means",
            "observacao": (
                "K-Means com peso maior para categoria geral e categoria específica. "
                "Frequência, volume, regularidade e datas continuam sendo usados, mas não dominam a separação."
            ),
        }

        return func.HttpResponse(
            gerar_json(resposta),
            status_code=200,
            mimetype="application/json; charset=utf-8",
        )

    except Exception as erro:
        return func.HttpResponse(
            gerar_json({"erro": "Erro ao processar análise.", "detalhes": str(erro)}),
            status_code=500,
            mimetype="application/json; charset=utf-8",
        )


# Assistente natural (Gemini) — rota independente; não altera a análise K-Means.
from chat_backend import ChatErro, executar, permitidos_cors


@app.route(route="assistente-cozinha", methods=["POST", "OPTIONS"])
def assistente_cozinha(req: func.HttpRequest) -> func.HttpResponse:
    origin = permitidos_cors(req.headers.get("Origin", ""))
    headers = {"Vary": "Origin", "Cache-Control": "no-store"}
    if origin:
        headers.update({
            "Access-Control-Allow-Origin": origin,
            "Access-Control-Allow-Methods": "POST, OPTIONS",
            "Access-Control-Allow-Headers": "Authorization, Content-Type",
        })
    if req.method == "OPTIONS":
        return func.HttpResponse(status_code=204 if origin else 403, headers=headers)
    try:
        # Limite de tamanho do JSON para evitar sobrecarga da função.
        if len(req.get_body()) > 200_000:
            raise ChatErro("Mensagem ou inventário grande demais.", 413)
        retorno = executar(req.get_json(), req.headers.get("Authorization", ""))
        return func.HttpResponse(
            json.dumps(retorno, ensure_ascii=False),
            status_code=200, mimetype="application/json", headers=headers,
        )
    except ChatErro as exc:
        return func.HttpResponse(
            json.dumps({"erro": str(exc)}, ensure_ascii=False),
            status_code=exc.status, mimetype="application/json", headers=headers,
        )
    except Exception:
        return func.HttpResponse(
            json.dumps({"erro": "Não foi possível atender a solicitação."}, ensure_ascii=False),
            status_code=500, mimetype="application/json", headers=headers,
        )


# Gestão segura de doadores: autenticação administrativa no servidor, sem apagar histórico.
from administracao_usuarios import ContaErro, alterar_doador

@app.route(route="gerenciar-doador", methods=["POST", "OPTIONS"])
def gerenciar_doador(req: func.HttpRequest) -> func.HttpResponse:
    from chat_backend import permitidos_cors
    origin = permitidos_cors(req.headers.get("Origin", ""))
    headers = {"Cache-Control": "no-store", "Vary": "Origin"}
    if origin:
        headers.update({"Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "POST, OPTIONS",
                        "Access-Control-Allow-Headers": "Authorization, Content-Type"})
    if req.method == "OPTIONS":
        return func.HttpResponse(status_code=204 if origin else 403, headers=headers)
    try:
        if len(req.get_body()) > 2048:
            raise ContaErro("Requisição muito grande.", 413)
        dados = alterar_doador(req.get_json(), req.headers.get("Authorization", ""))
        return func.HttpResponse(json.dumps(dados), status_code=200, headers=headers, mimetype="application/json")
    except ContaErro as exc:
        return func.HttpResponse(json.dumps({"erro": str(exc)}, ensure_ascii=False), status_code=exc.status, headers=headers, mimetype="application/json")
    except Exception:
        return func.HttpResponse(json.dumps({"erro": "Não foi possível alterar a conta."}), status_code=500, headers=headers, mimetype="application/json")
