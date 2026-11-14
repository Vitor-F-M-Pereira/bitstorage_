"""Testes sem rede: valida o pedido e os controles básicos de resposta Gemini.
Não substitui uma chamada real ao Azure/Firebase/Gemini.
"""
import importlib.util
import json
import pathlib
import sys
import types
import unittest
from unittest.mock import patch

# Simula apenas os módulos de validação do token, ausentes nesta máquina.
if 'google.auth' not in sys.modules:
    google = types.ModuleType('google')
    google.__path__ = []
    auth = types.ModuleType('google.auth')
    auth.__path__ = []
    tr = types.ModuleType('google.auth.transport')
    tr.__path__ = []
    trreq = types.ModuleType('google.auth.transport.requests')
    trreq.Request = object
    oauth = types.ModuleType('google.oauth2')
    oauth.__path__ = []
    token = types.ModuleType('google.oauth2.id_token')
    token.verify_firebase_token = lambda *_args, **_kw: { 'sub': 'user_123' }
    for key, mod in [('google',google),('google.auth',auth),('google.auth.transport',tr),('google.auth.transport.requests',trreq),('google.oauth2',oauth),('google.oauth2.id_token',token)]:
        sys.modules.setdefault(key,mod)

p = pathlib.Path(__file__).resolve().parents[1] / 'bitstorage-kmeans-api' / 'chat_backend.py'
spec = importlib.util.spec_from_file_location('chat_backend_testado',p)
cb = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cb)

ESTOQUE = { 'dataConsulta': '2026-11-01', 'totalProdutos': 1, 'produtos': [
    { 'nome': 'Arroz branco', 'unidade': 'kg', 'categoria': 'Alimentos', 'totalDisponivel': 11,
      'totalVencido': 4, 'lotes': [
        {'quantidade':5,'validade':'02/11/2026','descartado':False},
        {'quantidade':6,'validade':'10/11/2026','descartado':False} ] }
] }

class BackendTeste(unittest.TestCase):
    def test_pergunta_com_saudacao_nao_truncada(self):
        req=cb.montar_pedido('Oi, como está o nosso estoque de arroz?',[],ESTOQUE,'cozinheiro')
        final=req['contents'][-1]['parts'][0]['text']
        self.assertIn('Oi, como está o nosso estoque de arroz?',final)
        self.assertIn('Arroz branco',final)
        self.assertIn('"totalDisponivel":11',final)
    def test_historico_preservado(self):
        req=cb.montar_pedido('E qual vence primeiro?', [{'papel':'usuario','texto':'Tem arroz?'},{'papel':'assistente','texto':'Temos 11kg.'}], ESTOQUE, 'cozinheiro')
        self.assertEqual(len(req['contents']),3)
        self.assertEqual(req['contents'][1]['role'],'model')
    def test_prompt_diferencia_consulta_navegacao(self):
        req=cb.montar_pedido('Como está o arroz?',[],ESTOQUE,'cozinheiro')
        system=req['systemInstruction']['parts'][0]['text']
        self.assertIn('pede dados, não instruções de navegação',system)
    def test_inventario_nao_repassa_contato(self):
        estoque={**ESTOQUE,'produtos':[ {**ESTOQUE['produtos'][0], 'emailDoador':'secreto@example.com', 'telefone':'111'} ]}
        self.assertNotIn('secreto@example.com',json.dumps(cb.inventario_seguro(estoque)))
    def test_pergunta_vazia_rejeitada(self):
        with self.assertRaises(cb.ChatErro): cb.montar_pedido('',[],ESTOQUE,'cozinheiro')
    def test_tamanho_limitado(self):
        with self.assertRaises(cb.ChatErro): cb.montar_pedido('a'*501,[],ESTOQUE,'cozinheiro')
    def test_nao_inventa_telefone_em_contexto(self):
        sanitized=cb.inventario_seguro({**ESTOQUE,'necessidades':[{'nome':'Arroz','telefone':'11900000'}]})
        self.assertNotIn('telefone',str(sanitized))
    def test_modelo_retorna_texto_e_rota(self):
        class MockResponse:
            status_code=200
            def json(self): return {'candidates':[{'content':{'parts':[{'text':json.dumps({'texto':'Temos 11 kg de arroz branco.','rota':'estoque'})}]}}]}
        with patch.dict(cb.os.environ, {'GEMINI_API_KEY':'fake_key','GEMINI_MODEL':'gemini-2.5-flash'}):
            with patch.object(cb.requests,'post',return_value=MockResponse()) as post:
                r=cb.chamar_gemini(cb.montar_pedido('Temos arroz?',[],ESTOQUE,'cozinheiro'))
                self.assertEqual(r['rota'],'estoque')
                self.assertIn('11 kg',r['texto'])
                self.assertIn('x-goog-api-key',post.call_args.kwargs['headers'])
    def test_bloqueia_doador(self):
        class MockUser:
            status_code=200
            def json(self): return {'fields':{'tipoUsuario':{'stringValue':'doador'},'ativo':{'booleanValue':True}}}
        with patch.object(cb.requests,'get',return_value=MockUser()):
            with self.assertRaises(cb.ChatErro) as e:
                cb.validar_usuario('Bearer ' + ('a'*120))
            self.assertEqual(e.exception.status,403)
    def test_bloqueia_inativo(self):
        class MockUser:
            status_code=200
            def json(self): return {'fields':{'tipoUsuario':{'stringValue':'cozinheiro'},'ativo':{'booleanValue':False}}}
        with patch.object(cb.requests,'get',return_value=MockUser()):
            with self.assertRaises(cb.ChatErro) as e:
                cb.validar_usuario('Bearer ' + ('a'*120))
            self.assertEqual(e.exception.status,403)

if __name__=='__main__': unittest.main(verbosity=2)
