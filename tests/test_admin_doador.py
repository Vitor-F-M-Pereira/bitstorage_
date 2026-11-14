"""Testes de bloqueio seguro sem credencial real do Firebase Admin."""
import importlib.util
from pathlib import Path
from unittest import TestCase
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('administracao_usuarios', Path(__file__).parents[1]/'bitstorage-kmeans-api'/'administracao_usuarios.py')
admin = importlib.util.module_from_spec(spec)
spec.loader.exec_module(admin)

class AdministracaoDoador(TestCase):
    def test_sem_auth_bloqueia(self):
        with self.assertRaises(admin.ContaErro) as ctx:
            admin.alterar_doador({'uid':'user123','ativo':False}, '')
        self.assertEqual(ctx.exception.status,401)
    def test_estado_invalido(self):
        for dados in ({'uid':'user123','ativo':'false'}, {'uid':'user123'}, {'uid':'***','ativo':True}):
            with self.assertRaises(admin.ContaErro): admin.alterar_doador(dados,'Bearer teste')
    def test_sem_credencial_bloqueia(self):
        with patch.dict('os.environ', {'FIREBASE_SERVICE_ACCOUNT_JSON':'','ADMIN_UIDS':''}):
            with self.assertRaises(admin.ContaErro) as ctx:
                admin.alterar_doador({'uid':'user123','ativo':True}, 'Bearer token')
        self.assertEqual(ctx.exception.status,503)
