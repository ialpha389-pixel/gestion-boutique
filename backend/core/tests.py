from decimal import Decimal

from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase

from accounts.models import Utilisateur
from catalog.models import Categorie, Fournisseur, Produit
from sales.models import LigneVente, Vente


class DashboardTests(APITestCase):
    def setUp(self):
        self.admin = Utilisateur.objects.create_user(
            username="admin", password="motdepasse123", role="ADMINISTRATEUR"
        )
        self.vendeur = Utilisateur.objects.create_user(
            username="vendeur", password="motdepasse123", role="VENDEUR"
        )
        self.token_admin = Token.objects.create(user=self.admin)
        self.token_vendeur = Token.objects.create(user=self.vendeur)

        categorie = Categorie.objects.create(libelle="Boissons")
        Fournisseur.objects.create(nom="Grossiste")
        produit = Produit.objects.create(
            nom="Jus", prix="2.50", quantite_stock=10, categorie=categorie
        )
        vente = Vente.objects.create(
            utilisateur=self.vendeur, statut=Vente.Statut.VALIDEE, total="5.00"
        )
        LigneVente.objects.create(
            vente=vente, produit=produit, prix_unitaire="2.50", quantite=2
        )

    def test_admin_accede_au_tableau_de_bord(self):
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {self.token_admin.key}")
        response = self.client.get("/api/v1/dashboard/admin/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["produits"], 1)
        self.assertEqual(response.data["ventes_jour"], 1)
        self.assertEqual(len(response.data["ventes_par_jour"]), 7)
        self.assertEqual(response.data["top_produits"][0]["nom"], "Jus")

    def test_vendeur_interdit_sur_le_tableau_de_bord_admin(self):
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {self.token_vendeur.key}")
        response = self.client.get("/api/v1/dashboard/admin/")
        self.assertEqual(response.status_code, 403)

    def test_vendeur_voit_ses_propres_statistiques(self):
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {self.token_vendeur.key}")
        response = self.client.get("/api/v1/dashboard/vendeur/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["ventes_jour"], 1)
        self.assertEqual(response.data["ca_jour"], Decimal("5.00"))
