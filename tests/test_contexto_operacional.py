"""Verifica novas ferramentas sem rede e sem acesso a dados reais."""
import importlib.util
import sys
import types
import unittest
from pathlib import Path

for nome in ('google', 'google.auth', 'google.auth.transport', 'google.auth.transport.requests',
             'google.oauth2', 'google.oauth2.id_token'):
    sys.modules.setdefault(nome, types.ModuleType(nome))
sys.modules['google.auth.transport.requests'].Request = lambda: object()
sys.modules['google.oauth2.id_token'].verify_firebase_token = lambda *a, **kw: {'sub': 'userABC'}
spec = importlib.util.spec_from_file_location(
    'chat_contexto_operacional', Path(__file__).parents[1] / 'bitstorage-kmeans-api' / 'chat_backend.py'
)
chat = importlib.util.module_from_spec(spec)
spec.loader.exec_module(chat)

BRUTO = {
    'fontes': {'doacoes': True, 'movimentacoes': True, 'planejamento': True},
    'recortes': {'doacoes': False, 'movimentacoes': False, 'planejamento': False},
    'doacoes': [
        {'produto': 'Feijão', 'quantidade': 3, 'unidade': 'kg', 'data': '2026-11-08T11:00:00Z',
         'simulado': False, 'nomeDoador': 'PESSOA_CONFIDENCIAL', 'email': 'segredo@example.com'},
        {'produto': 'Arroz', 'quantidade': 5, 'unidade': 'kg', 'data': '2026-11-07T14:00:00Z',
         'simulado': True, 'telefone': '19999999999'},
    ],
    'movimentacoes': [
        {'produto': 'Feijão', 'quantidade': 2, 'unidade': 'kg', 'tipo': 'saida', 'data': '2026-11-08T10:00:00Z', 'registradoPor': 'ADMIN'},
        {'produto': 'Leite', 'quantidade': 4, 'unidade': 'litros', 'tipo': 'entrada', 'data': '2026-11-08T10:00:00Z'},
        {'produto': 'Arroz', 'quantidade': 1, 'unidade': 'kg', 'tipo': 'saida', 'data': '2026-11-05T09:00:00Z'},
    ],
    'planejamento': [
        {'data': '2026-11-08', 'refeicao': 'Feijão e arroz', 'ingredientes': 'Feijão, arroz', 'criadoPor': 'UID_CONFIDENCIAL'},
        {'data': '2026-11-09', 'refeicao': 'Macarrão', 'ingredientes': 'Macarrão e legumes'},
    ],
}
ESTOQUE = {'dataConsulta': '2026-11-08', 'produtos': [], 'totalProdutos': 0, 'parcial': False, 'necessidades': []}


class ContextoOperacionalTest(unittest.TestCase):
    def contexto(self, perfil='administrador', bruto=BRUTO):
        inv = chat.inventario_seguro(ESTOQUE)
        inv['operacionais'] = chat.operacionais_seguros(bruto, perfil)
        return inv

    def test_dados_pessoais_nao_vao_para_ia(self):
        import json
        texto = json.dumps(self.contexto()['operacionais'], ensure_ascii=False)
        for v in ('PESSOA_CONFIDENCIAL', 'segredo@example.com', '19999999999', 'UID_CONFIDENCIAL', 'ADMIN'):
            self.assertNotIn(v, texto)

    def test_cozinheiro_nao_recebe_entrada_administrativa(self):
        inv = self.contexto('cozinheiro')
        self.assertTrue(all(m['tipo'] == 'saida' for m in inv['operacionais']['movimentacoes']))
        self.assertEqual(len(inv['operacionais']['movimentacoes']), 2)

    def test_ultima_doacao_apenas_produto_e_quantidade(self):
        r = chat.executar_ferramenta('consultar_ultimas_doacoes', {'limite': 1}, self.contexto(), 'cozinheiro')
        self.assertEqual(r['ultimasDoacoes'][0]['produto'], 'Feijão')
        self.assertEqual(r['ultimasDoacoes'][0]['quantidade'], 3)
        self.assertEqual(len(r['ultimasDoacoes']), 1)

    def test_doacao_simulada_identificada(self):
        r = chat.executar_ferramenta('consultar_ultimas_doacoes', {'limite': 10}, self.contexto(), 'cozinheiro')
        self.assertTrue(r['ultimasDoacoes'][1]['simulado'])

    def test_historico_de_consumo_hoje(self):
        r = chat.executar_ferramenta('consultar_movimentacoes', {'periodo': 'hoje'}, self.contexto('cozinheiro'), 'cozinheiro')
        self.assertEqual(len(r['movimentacoes']), 1)
        self.assertEqual(r['totaisNoRecorte'][0]['produto'], 'Feijão')

    def test_consumo_sete_dias(self):
        r = chat.executar_ferramenta('consultar_movimentacoes', {'periodo': 'sete_dias'}, self.contexto('cozinheiro'), 'cozinheiro')
        self.assertEqual(len(r['movimentacoes']), 2)

    def test_planejamento_amanha(self):
        r = chat.executar_ferramenta('consultar_planejamento', {'periodo': 'amanha'}, self.contexto(), 'cozinheiro')
        self.assertEqual(len(r['refeicoes']), 1)
        self.assertEqual(r['refeicoes'][0]['refeicao'], 'Macarrão')

    def test_fonte_indisponivel_nao_inventa_ausencia(self):
        inv = self.contexto('cozinheiro', {'fontes': {'doacoes': False}, 'doacoes': []})
        r = chat.executar_ferramenta('consultar_ultimas_doacoes', {}, inv, 'cozinheiro')
        self.assertFalse(r['disponivel'])
        self.assertIn('Nao inventar', r['orientacao'])

    def test_limite_ranking_doacoes(self):
        r = chat.executar_ferramenta('consultar_ultimas_doacoes', {'limite': 100000}, self.contexto(), 'cozinheiro')
        self.assertLessEqual(len(r['ultimasDoacoes']), 10)

    def test_sem_ferramentas_de_escrita(self):
        inv = self.contexto()
        r = chat.executar_ferramenta('editar_movimentacao', {}, inv, 'administrador')
        self.assertIn('não autorizada', r['erro'])
        nomes = [f['name'] for f in chat.FERRAMENTAS_GEMINI[0]['functionDeclarations']]
        self.assertNotIn('editar_movimentacao', nomes)

    def test_prompt_nao_inclui_identidades(self):
        pedido, inv = chat.montar_pedido_ferramentas('Qual foi a última doação?', [], ESTOQUE, 'cozinheiro', BRUTO)
        import json
        texto = json.dumps(pedido, ensure_ascii=False)
        self.assertNotIn('PESSOA_CONFIDENCIAL', texto)
        self.assertIn('consultar_ultimas_doacoes', texto)
        self.assertEqual(len(inv['operacionais']['doacoes']), 2)


if __name__ == '__main__': unittest.main()
