"""Certificats HTTPS pour `urllib` : importer ce module suffit.

Le Python embarqué de Windows n'a pas de magasin de certificats : sans lui, tout téléchargement HTTPS fait avec `urllib`
(modèle LLM, météo) échoue avec « CERTIFICATE_VERIFY_FAILED ». On pointe alors OpenSSL vers le paquet `certifi`
(déjà installé avec httpx). Une valeur SSL_CERT_FILE déjà définie par l'utilisateur est respectée.
"""
import os

if not os.environ.get("SSL_CERT_FILE"):
    try:
        import certifi
        os.environ["SSL_CERT_FILE"] = certifi.where()
    except ImportError:
        pass
