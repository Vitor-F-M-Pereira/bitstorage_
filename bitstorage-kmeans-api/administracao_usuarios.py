"""Operações administrativas do BitStorage. Nunca publicar chaves no cliente.

Exige FIREBASE_SERVICE_ACCOUNT_JSON e ADMIN_UIDS no Azure; bloqueia por padrão.
Somente contas de doadores são afetadas. Mantém dados históricos no Firestore.
"""
import json
import os
import re

class ContaErro(Exception):
    def __init__(self, mensagem, status=400):
        super().__init__(mensagem)
        self.status = status


def _credenciais_admin():
    conteudo = os.environ.get("FIREBASE_SERVICE_ACCOUNT_JSON", "").strip()
    allow = {uid.strip() for uid in os.environ.get("ADMIN_UIDS", "").split(",") if uid.strip()}
    if not conteudo or not allow:
        raise ContaErro("Serviço administrativo não configurado. Defina as credenciais e ADMIN_UIDS no Azure.", 503)
    try:
        import firebase_admin
        from firebase_admin import auth, credentials, firestore
        from firebase_admin import get_app, initialize_app
        try:
            app = get_app("bitstorage-admin")
        except ValueError:
            config = json.loads(conteudo)
            if config.get("type") != "service_account":
                raise ValueError("Credencial inválida")
            app = initialize_app(credentials.Certificate(config), {"projectId": "bitstorage-8da8f"}, name="bitstorage-admin")
        return app, auth, firestore, allow
    except (ValueError, KeyError, TypeError) as exc:
        raise ContaErro("Credencial administrativa inválida no servidor.", 503) from exc
    except ImportError as exc:
        raise ContaErro("O Firebase Admin SDK não está instalado no servidor.", 503) from exc


def alterar_doador(corpo, cabecalho):
    if not isinstance(corpo, dict) or not isinstance(corpo.get("uid"), str) or type(corpo.get("ativo")) is not bool:
        raise ContaErro("Informe UID e status ativo (true/false).")
    uid = corpo["uid"].strip()
    if not re.fullmatch(r"[a-zA-Z0-9_-]{1,128}", uid):
        raise ContaErro("UID inválido.")
    if not cabecalho.startswith("Bearer "):
        raise ContaErro("Faça login como administrador.", 401)
    app, auth, firestore, allowlist = _credenciais_admin()
    try:
        token = auth.verify_id_token(cabecalho[7:].strip(), check_revoked=True, app=app)
        solicitante = str(token.get("uid", ""))
    except Exception as exc:
        raise ContaErro("Sessão inválida ou expirada.", 401) from exc
    if solicitante not in allowlist or solicitante == uid:
        raise ContaErro("Somente administradores autorizados podem fazer essa operação.", 403)
    db = firestore.client(app=app)
    admin_doc = db.collection("usuarios").document(solicitante).get()
    if not admin_doc.exists or admin_doc.to_dict().get("tipoUsuario") != "administrador" or admin_doc.to_dict().get("ativo") is False:
        raise ContaErro("Perfil administrativo inválido ou desativado.", 403)
    ref = db.collection("usuarios").document(uid)
    registro = ref.get()
    if not registro.exists or registro.to_dict().get("tipoUsuario") != "doador":
        raise ContaErro("Conta de doador não encontrada.", 404)
    ativo = corpo["ativo"]
    try:
        # A verificação anterior é sempre invalidada nas operações administrativas.
        # Na reativação o doador terá de solicitar novo e-mail de confirmação.
        auth.update_user(uid, disabled=not ativo, email_verified=False, app=app)
        if not ativo:
            auth.revoke_refresh_tokens(uid, app=app)
        ref.update({
            "ativo": ativo,
            "atualizadoEm": firestore.SERVER_TIMESTAMP,
            "atualizadoPor": solicitante,
        })
    except Exception as exc:
        # Possíveis falhas entre Auth e Firestore exigem conferência manual.
        raise ContaErro("Não foi possível concluir. Confira o estado no Authentication e no Firestore antes de repetir.", 503) from exc
    return {"ok": True, "uid": uid, "ativo": ativo, "verificacaoEmailReiniciada": True}
