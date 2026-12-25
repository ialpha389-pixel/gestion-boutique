from django.test import override_settings
from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase

from accounts.models import Utilisateur
from alerts.models import Alerte
from catalog.models import Categorie, Produit


class AlerteTests(APITestCase):
    def setUp(self):
        self.admin = Utilisateur.objects.create_user(
            username="admin", password="motdepasse123", role="ADMINISTRATEUR"
        )
        self.vendeur = Utilisateur.objects.create_user(
            username="vendeur", password="motdepasse123", role="VENDEUR"
        )
        self.token_admin = Token.objects.create(user=self.admin)
        self.token_vendeur = Token.objects.create(user=self.vendeur)
        self.categorie = Categorie.objects.create(libelle="Boissons")
        self.produit = Produit.objects.create(
            nom="Jus", prix="2.50", quantite_stock=1, seuil_alerte=5,
            categorie=self.categorie,
        )

    def _sortie(self, quantite=1):
        return self.client.post(
            "/api/v1/inventory/mouvements/sortie/",
            {"produit": self.produit.pk, "quantite": quantite},
        )

    def test_rupture_generee_une_seule_fois(self):
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {self.token_admin.key}")
        self._sortie(1)
        self.assertEqual(
            Alerte.objects.filter(type_alerte="RUPTURE_STOCK").count(), 1
        )
        # Réapprovisionnement puis nouvelle rupture : pas de doublon non résolu.
        self.client.post(
            "/api/v1/inventory/mouvements/entree/",
            {"produit": self.produit.pk, "quantite": 1},
        )
        self._sortie(1)
        self.assertEqual(
            Alerte.objects.filter(type_alerte="RUPTURE_STOCK").count(), 1
        )

    def test_stock_faible_genere_une_alerte(self):
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {self.token_admin.key}")
        self.client.post(
            "/api/v1/inventory/mouvements/entree/",
            {"produit": self.produit.pk, "quantite": 3},
        )
        self.assertTrue(
            Alerte.objects.filter(type_alerte="STOCK_FAIBLE", resolue=False).exists()
        )

    def test_vendeur_ne_peut_pas_resoudre(self):
        alerte = Alerte.objects.create(
            produit=self.produit, message="Test", type_alerte="AUTRE"
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {self.token_vendeur.key}")
        response = self.client.post(f"/api/v1/alerts/alertes/{alerte.pk}/resoudre/")
        self.assertEqual(response.status_code, 403)

    def test_admin_resout_une_alerte(self):
        alerte = Alerte.objects.create(
            produit=self.produit, message="Test", type_alerte="AUTRE"
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {self.token_admin.key}")
        response = self.client.post(f"/api/v1/alerts/alertes/{alerte.pk}/resoudre/")
        self.assertEqual(response.status_code, 200)
        alerte.refresh_from_db()
        self.assertTrue(alerte.resolue)

    @override_settings(GEMINI_API_KEY="")
    def test_assistant_sans_cle_renvoie_un_message_clair(self):
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {self.token_vendeur.key}")
        response = self.client.post(
            "/api/v1/alerts/assistant/", {"question": "État du stock ?"}
        )
        self.assertEqual(response.status_code, 503)
        self.assertIn("GEMINI_API_KEY", response.data["detail"])
