from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase

from accounts.models import Utilisateur
from catalog.models import Categorie, Produit


class CatalogTests(APITestCase):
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

    def test_vendeur_ne_peut_pas_creer_de_categorie(self):
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {self.token_vendeur.key}")
        response = self.client.post(
            "/api/v1/catalog/categories/", {"libelle": "Snacks"}
        )
        self.assertEqual(response.status_code, 403)

    def test_prix_negatif_refuse(self):
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {self.token_admin.key}")
        response = self.client.post(
            "/api/v1/catalog/produits/",
            {
                "nom": "Jus",
                "prix": "-5.00",
                "categorie": self.categorie.pk,
            },
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("prix", response.data)

    def test_suppression_categorie_utilisee_refusee(self):
        Produit.objects.create(
            nom="Jus", prix="2.50", categorie=self.categorie
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {self.token_admin.key}")
        response = self.client.delete(
            f"/api/v1/catalog/categories/{self.categorie.pk}/"
        )
        self.assertEqual(response.status_code, 400)
        self.assertTrue(Categorie.objects.filter(pk=self.categorie.pk).exists())

    def test_recherche_produit(self):
        Produit.objects.create(nom="Coca", prix="1.50", categorie=self.categorie)
        Produit.objects.create(nom="Fanta", prix="1.50", categorie=self.categorie)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {self.token_vendeur.key}")
        response = self.client.get("/api/v1/catalog/produits/?search=Coca")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)

    def test_creation_produit_avec_stock_initial_trace(self):
        from inventory.models import MouvementStock

        self.client.credentials(HTTP_AUTHORIZATION=f"Token {self.token_admin.key}")
        response = self.client.post(
            "/api/v1/catalog/produits/",
            {
                "nom": "Eau",
                "prix": "1.00",
                "categorie": self.categorie.pk,
                "quantite_initiale": 5,
            },
        )
        self.assertEqual(response.status_code, 201, response.data)
        produit = Produit.objects.get(nom="Eau")
        self.assertEqual(produit.quantite_stock, 5)
        mouvement = MouvementStock.objects.get(produit=produit)
        self.assertEqual(mouvement.type_mouvement, "ENTREE")
        self.assertEqual(mouvement.quantite, 5)

    def test_suppression_produit_sans_reference(self):
        produit = Produit.objects.create(
            nom="Casquette", prix="5.00", categorie=self.categorie
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {self.token_admin.key}")
        response = self.client.delete(
            f"/api/v1/catalog/produits/{produit.pk}/"
        )
        self.assertEqual(response.status_code, 204)
        self.assertFalse(Produit.objects.filter(pk=produit.pk).exists())

    def test_suppression_produit_avec_historique_refusee(self):
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {self.token_admin.key}")
        creation = self.client.post(
            "/api/v1/catalog/produits/",
            {
                "nom": "Bonnet",
                "prix": "3.00",
                "categorie": self.categorie.pk,
                "quantite_initiale": 2,
            },
        )
        self.assertEqual(creation.status_code, 201, creation.data)
        response = self.client.delete(
            f"/api/v1/catalog/produits/{creation.data['id']}/"
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("Archivez", response.data["detail"])
