from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase

from .models import Utilisateur


class AuthentificationTests(APITestCase):
    def setUp(self):
        self.admin = Utilisateur.objects.create_user(
            username="admin", password="motdepasse123", role="ADMINISTRATEUR"
        )
        self.vendeur = Utilisateur.objects.create_user(
            username="vendeur", password="motdepasse123", role="VENDEUR"
        )

    def test_connexion_retourne_un_token(self):
        response = self.client.post(
            "/api/v1/accounts/login/",
            {"username": "vendeur", "password": "motdepasse123"},
        )
        self.assertEqual(response.status_code, 200)
        self.assertIn("token", response.data)
        self.assertEqual(response.data["utilisateur"]["role"], "VENDEUR")

    def test_utilisateur_desactive_ne_peut_pas_se_connecter(self):
        self.vendeur.is_active = False
        self.vendeur.save()
        response = self.client.post(
            "/api/v1/accounts/login/",
            {"username": "vendeur", "password": "motdepasse123"},
        )
        self.assertEqual(response.status_code, 403)

    def test_vendeur_ne_peut_pas_lister_les_utilisateurs(self):
        token = Token.objects.create(user=self.vendeur)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token.key}")
        response = self.client.get("/api/v1/accounts/users/")
        self.assertEqual(response.status_code, 403)

    def test_admin_cree_un_utilisateur_avec_mot_de_passe_hache(self):
        token = Token.objects.create(user=self.admin)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token.key}")
        response = self.client.post(
            "/api/v1/accounts/users/",
            {
                "username": "caissier",
                "password": "secret123",
                "role": "VENDEUR",
            },
        )
        self.assertEqual(response.status_code, 201)
        utilisateur = Utilisateur.objects.get(username="caissier")
        self.assertTrue(utilisateur.check_password("secret123"))
