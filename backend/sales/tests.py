from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase

from accounts.models import Utilisateur
from catalog.models import Categorie, Produit
from inventory.models import MouvementStock
from sales.models import Paiement, SessionCaisse


class VenteTests(APITestCase):
    def setUp(self):
        self.admin = Utilisateur.objects.create_user(
            username="admin", password="motdepasse123", role="ADMINISTRATEUR"
        )
        self.vendeur = Utilisateur.objects.create_user(
            username="vendeur", password="motdepasse123", role="VENDEUR"
        )
        self.token = Token.objects.create(user=self.vendeur)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {self.token.key}")
        self.categorie = Categorie.objects.create(libelle="Boissons")
        self.produit = Produit.objects.create(
            nom="Jus", prix="2.50", quantite_stock=10, seuil_alerte=3,
            categorie=self.categorie,
        )

    def _ouvrir_caisse(self, montant="1000.00"):
        return self.client.post(
            "/api/v1/sales/caisses/ouvrir/", {"montant_initial": montant}
        )

    def _creer_vente(self, quantite=2):
        return self.client.post(
            "/api/v1/sales/ventes/",
            {"lignes": [{"produit": self.produit.pk, "quantite": quantite}]},
        )

    def test_vente_validee_diminue_stock_et_cree_paiement(self):
        self._ouvrir_caisse()
        vente = self._creer_vente(2)
        self.assertEqual(vente.status_code, 201, vente.data)
        self.assertEqual(vente.data["total"], "5.00")

        response = self.client.post(
            f"/api/v1/sales/ventes/{vente.data['id']}/valider/",
            {"mode_paiement": "ESPECES", "montant_paye": "5.00"},
        )
        self.assertEqual(response.status_code, 200)
        self.produit.refresh_from_db()
        self.assertEqual(self.produit.quantite_stock, 8)
        self.assertEqual(response.data["statut"], "VALIDEE")
        self.assertIsNotNone(response.data["paiement"])
        self.assertTrue(Paiement.objects.filter(vente_id=vente.data["id"]).exists())
        mouvement = MouvementStock.objects.get(type_mouvement="SORTIE")
        self.assertEqual(mouvement.quantite, -2)

    def test_validation_sans_caisse_refusee(self):
        vente = self._creer_vente(1)
        response = self.client.post(
            f"/api/v1/sales/ventes/{vente.data['id']}/valider/",
            {"mode_paiement": "ESPECES", "montant_paye": "2.50"},
        )
        self.assertEqual(response.status_code, 400)
        self.produit.refresh_from_db()
        self.assertEqual(self.produit.quantite_stock, 10)

    def test_double_validation_refusee(self):
        self._ouvrir_caisse()
        vente = self._creer_vente(1)
        url = f"/api/v1/sales/ventes/{vente.data['id']}/valider/"
        self.client.post(url, {"mode_paiement": "ESPECES", "montant_paye": "2.50"})
        response = self.client.post(
            url, {"mode_paiement": "ESPECES", "montant_paye": "2.50"}
        )
        self.assertEqual(response.status_code, 400)
        self.produit.refresh_from_db()
        self.assertEqual(self.produit.quantite_stock, 9)

    def test_stock_insuffisant_annule_toute_la_validation(self):
        self.produit.quantite_stock = 1
        self.produit.save()
        self._ouvrir_caisse()
        vente = self._creer_vente(2)
        response = self.client.post(
            f"/api/v1/sales/ventes/{vente.data['id']}/valider/",
            {"mode_paiement": "ESPECES", "montant_paye": "5.00"},
        )
        self.assertEqual(response.status_code, 400)
        self.produit.refresh_from_db()
        self.assertEqual(self.produit.quantite_stock, 1)
        self.assertFalse(Paiement.objects.exists())
        self.assertFalse(MouvementStock.objects.filter(type_mouvement="SORTIE").exists())

    def test_annulation_restaure_le_stock(self):
        self._ouvrir_caisse()
        vente = self._creer_vente(2)
        self.client.post(
            f"/api/v1/sales/ventes/{vente.data['id']}/valider/",
            {"mode_paiement": "ESPECES", "montant_paye": "5.00"},
        )
        response = self.client.post(
            f"/api/v1/sales/ventes/{vente.data['id']}/annuler/"
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["statut"], "ANNULEE")
        self.produit.refresh_from_db()
        self.assertEqual(self.produit.quantite_stock, 10)
        self.assertTrue(
            MouvementStock.objects.filter(
                type_mouvement="ENTREE", motif__icontains="Annulation"
            ).exists()
        )

    def test_cloture_caisse_calcule_ecart(self):
        caisse = self._ouvrir_caisse("1000.00")
        vente = self._creer_vente(2)
        self.client.post(
            f"/api/v1/sales/ventes/{vente.data['id']}/valider/",
            {"mode_paiement": "ESPECES", "montant_paye": "5.00"},
        )
        response = self.client.post(
            f"/api/v1/sales/caisses/{caisse.data['id']}/cloturer/",
            {"montant_final": "1000.00"},
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["montant_theorique"], "1005.00")
        self.assertEqual(response.data["ecart"], "-5.00")
        self.assertEqual(
            SessionCaisse.objects.get().statut, SessionCaisse.Statut.CLOTUREE
        )
