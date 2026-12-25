from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase

from accounts.models import Utilisateur
from catalog.models import Categorie, Produit
from inventory.models import DemandeReassort, MouvementStock


class StockTests(APITestCase):
    def setUp(self):
        self.admin = Utilisateur.objects.create_user(
            username="admin", password="motdepasse123", role="ADMINISTRATEUR"
        )
        self.token = Token.objects.create(user=self.admin)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {self.token.key}")
        self.categorie = Categorie.objects.create(libelle="Boissons")
        self.produit = Produit.objects.create(
            nom="Jus", prix="2.50", quantite_stock=10, seuil_alerte=3,
            categorie=self.categorie,
        )

    def test_entree_augmente_le_stock_et_cree_un_mouvement(self):
        response = self.client.post(
            "/api/v1/inventory/mouvements/entree/",
            {"produit": self.produit.pk, "quantite": 5, "motif": "Livraison"},
        )
        self.assertEqual(response.status_code, 201)
        self.produit.refresh_from_db()
        self.assertEqual(self.produit.quantite_stock, 15)
        mouvement = MouvementStock.objects.get()
        self.assertEqual(mouvement.quantite, 5)
        self.assertEqual(mouvement.type_mouvement, "ENTREE")

    def test_sortie_superieure_au_stock_refusee(self):
        response = self.client.post(
            "/api/v1/inventory/mouvements/sortie/",
            {"produit": self.produit.pk, "quantite": 99},
        )
        self.assertEqual(response.status_code, 400)
        self.produit.refresh_from_db()
        self.assertEqual(self.produit.quantite_stock, 10)
        self.assertFalse(MouvementStock.objects.exists())

    def test_ajustement_enregistre_la_tracabilite(self):
        response = self.client.post(
            "/api/v1/inventory/mouvements/ajustement/",
            {"produit": self.produit.pk, "quantite": 7, "motif": "Correction"},
        )
        self.assertEqual(response.status_code, 201)
        self.produit.refresh_from_db()
        self.assertEqual(self.produit.quantite_stock, 7)
        mouvement = MouvementStock.objects.get()
        self.assertEqual(mouvement.quantite, -3)
        self.assertIn("ancienne quantité : 10", mouvement.motif)

    def test_inventaire_complet_ajuste_le_stock(self):
        demarrage = self.client.post(
            "/api/v1/inventory/inventaires/demarrer/",
            {"produits": [self.produit.pk], "commentaire": "Inventaire mensuel"},
        )
        self.assertEqual(demarrage.status_code, 201)
        session_id = demarrage.data["id"]

        comptage = self.client.post(
            f"/api/v1/inventory/inventaires/{session_id}/comptage/",
            {"produit": self.produit.pk, "quantite_physique": 6},
        )
        self.assertEqual(comptage.status_code, 200)

        cloture = self.client.post(
            f"/api/v1/inventory/inventaires/{session_id}/cloturer/"
        )
        self.assertEqual(cloture.status_code, 200)
        self.produit.refresh_from_db()
        self.assertEqual(self.produit.quantite_stock, 6)
        self.assertTrue(
            MouvementStock.objects.filter(type_mouvement="AJUSTEMENT").exists()
        )

    def test_inventaire_cloture_non_modifiable(self):
        session = self.client.post(
            "/api/v1/inventory/inventaires/demarrer/",
            {"produits": [self.produit.pk]},
        ).data
        self.client.post(
            f"/api/v1/inventory/inventaires/{session['id']}/comptage/",
            {"produit": self.produit.pk, "quantite_physique": 10},
        )
        self.client.post(
            f"/api/v1/inventory/inventaires/{session['id']}/cloturer/"
        )
        response = self.client.post(
            f"/api/v1/inventory/inventaires/{session['id']}/comptage/",
            {"produit": self.produit.pk, "quantite_physique": 4},
        )
        self.assertEqual(response.status_code, 400)

    def test_validation_demande_reassort_sans_toucher_au_stock(self):
        vendeur = Utilisateur.objects.create_user(
            username="vendeur", password="motdepasse123", role="VENDEUR"
        )
        token_vendeur = Token.objects.create(user=vendeur)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token_vendeur.key}")
        creation = self.client.post(
            "/api/v1/inventory/demandes/",
            {"produit": self.produit.pk, "quantite_souhaitee": 20},
        )
        self.assertEqual(creation.status_code, 201)
        demande_id = creation.data["id"]

        self.client.credentials(HTTP_AUTHORIZATION=f"Token {self.token.key}")
        validation = self.client.post(
            f"/api/v1/inventory/demandes/{demande_id}/valider/"
        )
        self.assertEqual(validation.status_code, 200)
        self.produit.refresh_from_db()
        self.assertEqual(self.produit.quantite_stock, 10)
        self.assertEqual(
            DemandeReassort.objects.get().statut, DemandeReassort.Statut.VALIDEE
        )
