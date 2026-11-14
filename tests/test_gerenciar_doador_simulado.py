"""Simula a operação administrativa, sem tocar no Firebase real."""
import importlib.util
from pathlib import Path
from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import MagicMock, patch

spec = importlib.util.spec_from_file_location('adm_fluxo', Path(__file__).parents[1]/'bitstorage-kmeans-api'/'administracao_usuarios.py')
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)

class GerenciarDoadorSimulado(TestCase):
    def setUp(self):
        self.auth = MagicMock()
        self.auth.verify_id_token.return_value = {'uid':'admin_123'}
        self.db = MagicMock()
        self.admin_ref = MagicMock()
        self.admin = self.admin_ref.get.return_value
        self.admin.exists = True
        self.admin.to_dict.return_value = {'tipoUsuario':'administrador','ativo':True}
        self.doador_ref = MagicMock()
        self.doador = self.doador_ref.get.return_value
        self.doador.exists = True
        self.doador.to_dict.return_value = {'tipoUsuario':'doador','ativo':True}
        self.db.collection.return_value.document.side_effect = lambda uid: self.admin_ref if uid == 'admin_123' else self.doador_ref
        self.fs = SimpleNamespace(client=lambda app: self.db, SERVER_TIMESTAMP='NOW')
        self.patch = patch.object(mod,'_credenciais_admin',return_value=(object(),self.auth,self.fs,{'admin_123'}))
        self.patch.start()
    def tearDown(self):
        self.patch.stop()
    def test_inativar_desativa_auth_e_zera_verificacao(self):
        r = mod.alterar_doador({'uid':'doador_123','ativo':False},'Bearer token')
        self.assertFalse(r['ativo'])
        self.auth.update_user.assert_called_once()
        kwargs=self.auth.update_user.call_args.kwargs
        self.assertTrue(kwargs['disabled'])
        self.assertFalse(kwargs['email_verified'])
        self.auth.revoke_refresh_tokens.assert_called_once()
    def test_reativar_habilita_login_mas_exige_novo_email(self):
        r = mod.alterar_doador({'uid':'doador_123','ativo':True},'Bearer token')
        self.assertTrue(r['verificacaoEmailReiniciada'])
        kwargs=self.auth.update_user.call_args.kwargs
        self.assertFalse(kwargs['disabled'])
        self.assertFalse(kwargs['email_verified'])
        self.auth.revoke_refresh_tokens.assert_not_called()
    def test_proibido_alterar_propria_conta(self):
        with self.assertRaises(mod.ContaErro) as ctx:
            mod.alterar_doador({'uid':'admin_123','ativo':False},'Bearer token')
        self.assertEqual(ctx.exception.status,403)
        self.auth.update_user.assert_not_called()
    def test_proibido_uid_fora_allowlist(self):
        self.auth.verify_id_token.return_value = {'uid':'outro_123'}
        with self.assertRaises(mod.ContaErro) as ctx:
            mod.alterar_doador({'uid':'doador_123','ativo':False},'Bearer token')
        self.assertEqual(ctx.exception.status,403)
    def test_perfil_ausente_negado(self):
        self.admin.exists=False
        with self.assertRaises(mod.ContaErro):
            mod.alterar_doador({'uid':'doador_123','ativo':True},'Bearer token')
