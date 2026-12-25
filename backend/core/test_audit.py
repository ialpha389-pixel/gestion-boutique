"""
Audit fonctionnel de bout en bout de GestionBoutique.

Ces tests exercent réellement l'API (DRF) sur une base de test :
permissions, produit/image, stock, vente/paiement/annulation, caisse,
inventaire, alertes, tableaux de bord, CORS et assistant Gemini simulé.
"""

import io
import tempfile
from decimal import Decimal
from unittest.mock import patch

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from PIL import Image
from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase

from accounts.models import Utilisateur
from alerts.models import Alerte
from catalog.models import Categorie, Fournisseur, Produit
from inventory.models import MouvementStock
from sales.models import LigneVente, Paiement, SessionCaisse, Vente


def image_png():
    buffer = io.BytesIO()
    Image.new("RGB", (2, 2), (21, 109, 79)).save(buffer, format="PNG")
    return buffer.getvalue()


class AuditFonctionnelTests(APITestCase):
    def setUp(self):
        self.admin = Utilisateur.objects.create_user(
            username="admin", password="passe12345", role="ADMINISTRATEUR"
        )
        self.vendeur = Utilisateur.objects.create_user(
            username="vendeur", password="passe12345", role="VENDEUR"
        )
        self.token_admin = Token.objects.create(user=self.admin)
        self.token_vendeur = Token.objects.create(user=self.vendeur)
        self.categorie = Categorie.objects.create(libelle="Boissons")
        self.fournisseur = Fournisseur.objects.create(nom="Grossiste")
        self.produit = Produit.objects.create(
            nom="Jus",
            prix=Decimal("2500.00"),
            quantite_stock=10,
            seuil_alerte=5,
            categorie=self.categorie,
            fournisseur=self.fournisseur,
        )

    def auth_admin(self):
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Token {self.token_admin.key}"
        )

    def auth_vendeur(self):
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Token {self.token_vendeur.key}"
        )

    # 1. Connexion, rôles et permissions
    def test_01_permissions_et_token_utilisateur_desactive(self):
        self.auth_vendeur()
        self.assertEqual(
            self.client.get("/api/v1/accounts/users/").status_code, 403
        )
        self.assertEqual(
            self.client.post(
                "/api/v1/catalog/categories/", {"libelle": "Snacks"}
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.post(
                "/api/v1/inventory/mouvements/entree/",
                {"produit": self.produit.pk, "quantite": 1},
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.get("/api/v1/catalog/produits/").status_code, 200
        )

        self.client.credentials()
        self.assertEqual(
            self.client.get("/api/v1/catalog/produits/").status_code, 401
        )

        self.auth_admin()
        self.assertEqual(
            self.client.get("/api/v1/accounts/users/").status_code, 200
        )
        self.assertEqual(
            self.client.post(
                "/api/v1/catalog/categories/", {"libelle": "Snacks"}
            ).status_code,
            201,
        )

        self.vendeur.is_active = False
        self.vendeur.save(update_fields=["is_active"])
        self.auth_vendeur()
        self.assertEqual(
            self.client.get("/api/v1/catalog/produits/").status_code, 401
        )

    # 2. Produit : création avec image + stock initial, modification
    def test_02_produit_creation_modification_image(self):
        self.auth_admin()
        image = SimpleUploadedFile(
            "produit.png", image_png(), content_type="image/png"
        )
        with tempfile.TemporaryDirectory() as media, self.settings(
            MEDIA_ROOT=media
        ):
            creation = self.client.post(
                "/api/v1/catalog/produits/",
                {
                    "nom": "Eau",
                    "description": "Eau minérale",
                    "prix": "1500.00",
                    "seuil_alerte": 2,
                    "categorie": self.categorie.pk,
                    "fournisseur": self.fournisseur.pk,
                    "quantite_initiale": 7,
                    "image": image,
                },
                format="multipart",
            )
            self.assertEqual(creation.status_code, 201, creation.data)
            self.assertEqual(creation.data["quantite_stock"], 7)
            self.assertIsNotNone(creation.data["image"])

            produit = Produit.objects.get(nom="Eau")
            self.assertTrue(
                MouvementStock.objects.filter(
                    produit=produit, type_mouvement="ENTREE", quantite=7
                ).exists()
            )

            modification = self.client.patch(
                f"/api/v1/catalog/produits/{produit.pk}/",
                {"prix": "2000.00", "fournisseur": ""},
                format="multipart",
            )
            self.assertEqual(modification.status_code, 200, modification.data)
            self.assertEqual(modification.data["prix"], "2000.00")
            self.assertIsNone(modification.data["fournisseur"])

    # 3. Stock : entrée, sortie, refus, ajustement
    def test_03_stock_entree_sortie_ajustement(self):
        self.auth_admin()
        entree = self.client.post(
            "/api/v1/inventory/mouvements/entree/",
            {"produit": self.produit.pk, "quantite": 5, "motif": "Livraison"},
        )
        self.assertEqual(entree.status_code, 201, entree.data)
        self.produit.refresh_from_db()
        self.assertEqual(self.produit.quantite_stock, 15)

        sortie = self.client.post(
            "/api/v1/inventory/mouvements/sortie/",
            {"produit": self.produit.pk, "quantite": 4},
        )
        self.assertEqual(sortie.status_code, 201, sortie.data)
        self.produit.refresh_from_db()
        self.assertEqual(self.produit.quantite_stock, 11)

        refus = self.client.post(
            "/api/v1/inventory/mouvements/sortie/",
            {"produit": self.produit.pk, "quantite": 99},
        )
        self.assertEqual(refus.status_code, 400)
        self.produit.refresh_from_db()
        self.assertEqual(self.produit.quantite_stock, 11)

        ajustement = self.client.post(
            "/api/v1/inventory/mouvements/ajustement/",
            {"produit": self.produit.pk, "quantite": 3, "motif": "Correction"},
        )
        self.assertEqual(ajustement.status_code, 201, ajustement.data)
        self.produit.refresh_from_db()
        self.assertEqual(self.produit.quantite_stock, 3)
        dernier = MouvementStock.objects.order_by("-id").first()
        self.assertEqual(dernier.quantite, -8)
        self.assertIn("ancienne quantité : 11", dernier.motif)
        self.assertIn("nouvelle : 3", dernier.motif)
        self.assertEqual(MouvementStock.objects.count(), 3)

    # 4. Vente : mouvements, paiement, reçu, annulation
    def test_04_vente_mouvements_paiement_annulation_recu(self):
        self.auth_vendeur()
        caisse = self.client.post(
            "/api/v1/sales/caisses/ouvrir/", {"montant_initial": "1000.00"}
        )
        self.assertEqual(caisse.status_code, 201, caisse.data)

        vente = self.client.post(
            "/api/v1/sales/ventes/",
            {"lignes": [{"produit": self.produit.pk, "quantite": 2}]},
        )
        self.assertEqual(vente.status_code, 201, vente.data)
        self.assertEqual(vente.data["total"], "5000.00")
        vente_id = vente.data["id"]

        validation = self.client.post(
            f"/api/v1/sales/ventes/{vente_id}/valider/",
            {"mode_paiement": "ESPECES", "montant_paye": "5000.00"},
        )
        self.assertEqual(validation.status_code, 200, validation.data)
        self.produit.refresh_from_db()
        self.assertEqual(self.produit.quantite_stock, 8)

        mouvement = MouvementStock.objects.get(type_mouvement="SORTIE")
        self.assertEqual(mouvement.quantite, -2)
        self.assertEqual(mouvement.motif, f"Vente #{vente_id}")
        paiement = Paiement.objects.get(vente_id=vente_id)
        self.assertEqual(paiement.montant, Decimal("5000.00"))
        self.assertEqual(validation.data["session_caisse"], caisse.data["id"])

        double = self.client.post(
            f"/api/v1/sales/ventes/{vente_id}/valider/",
            {"mode_paiement": "ESPECES", "montant_paye": "5000.00"},
        )
        self.assertEqual(double.status_code, 400)

        recu = self.client.get(f"/api/v1/sales/ventes/{vente_id}/recu/")
        self.assertEqual(recu.status_code, 200)
        self.assertEqual(recu.data["total"], "5000.00")
        self.assertIsNotNone(recu.data["paiement"])

        annulation = self.client.post(
            f"/api/v1/sales/ventes/{vente_id}/annuler/"
        )
        self.assertEqual(annulation.status_code, 200, annulation.data)
        self.produit.refresh_from_db()
        self.assertEqual(self.produit.quantite_stock, 10)
        self.assertTrue(
            MouvementStock.objects.filter(
                type_mouvement="ENTREE",
                quantite=2,
                motif__icontains="Annulation",
            ).exists()
        )
        detail_caisse = self.client.get(
            f"/api/v1/sales/caisses/{caisse.data['id']}/"
        )
        self.assertEqual(detail_caisse.data["montant_theorique"], "1000.00")

    # 5. Caisse : ouverture unique, clôture, blocage de vente
    def test_05_caisse_ouverture_unique_cloture_et_vente_bloquee(self):
        self.auth_vendeur()
        ouverture = self.client.post(
            "/api/v1/sales/caisses/ouvrir/", {"montant_initial": "1000.00"}
        )
        self.assertEqual(ouverture.status_code, 201, ouverture.data)
        self.assertEqual(
            self.client.post(
                "/api/v1/sales/caisses/ouvrir/", {"montant_initial": "500.00"}
            ).status_code,
            400,
        )

        vente = self.client.post(
            "/api/v1/sales/ventes/",
            {"lignes": [{"produit": self.produit.pk, "quantite": 1}]},
        )
        self.assertEqual(vente.status_code, 201, vente.data)

        cloture = self.client.post(
            f"/api/v1/sales/caisses/{ouverture.data['id']}/cloturer/",
            {"montant_final": "900.00"},
        )
        self.assertEqual(cloture.status_code, 200, cloture.data)
        self.assertEqual(cloture.data["montant_theorique"], "1000.00")
        self.assertEqual(cloture.data["ecart"], "-100.00")
        self.assertEqual(
            self.client.post(
                f"/api/v1/sales/caisses/{ouverture.data['id']}/cloturer/",
                {"montant_final": "900.00"},
            ).status_code,
            400,
        )

        validation = self.client.post(
            f"/api/v1/sales/ventes/{vente.data['id']}/valider/",
            {"mode_paiement": "ESPECES", "montant_paye": "2500.00"},
        )
        self.assertEqual(validation.status_code, 400)
        self.produit.refresh_from_db()
        self.assertEqual(self.produit.quantite_stock, 10)

    # 6. Inventaire : comptage, clôture, verrouillage
    def test_06_inventaire_comptage_cloture(self):
        self.auth_admin()
        demarrage = self.client.post(
            "/api/v1/inventory/inventaires/demarrer/",
            {"produits": [self.produit.pk], "commentaire": "Audit"},
        )
        self.assertEqual(demarrage.status_code, 201, demarrage.data)
        session_id = demarrage.data["id"]

        comptage = self.client.post(
            f"/api/v1/inventory/inventaires/{session_id}/comptage/",
            {"produit": self.produit.pk, "quantite_physique": 7},
        )
        self.assertEqual(comptage.status_code, 200, comptage.data)

        cloture = self.client.post(
            f"/api/v1/inventory/inventaires/{session_id}/cloturer/"
        )
        self.assertEqual(cloture.status_code, 200, cloture.data)
        self.produit.refresh_from_db()
        self.assertEqual(self.produit.quantite_stock, 7)
        ajustement = MouvementStock.objects.get(type_mouvement="AJUSTEMENT")
        self.assertEqual(ajustement.quantite, -3)

        apres_cloture = self.client.post(
            f"/api/v1/inventory/inventaires/{session_id}/comptage/",
            {"produit": self.produit.pk, "quantite_physique": 4},
        )
        self.assertEqual(apres_cloture.status_code, 400)

        session2 = self.client.post(
            "/api/v1/inventory/inventaires/demarrer/",
            {"produits": [self.produit.pk]},
        )
        self.assertEqual(session2.status_code, 201, session2.data)
        cloture_incomplete = self.client.post(
            f"/api/v1/inventory/inventaires/{session2.data['id']}/cloturer/"
        )
        self.assertEqual(cloture_incomplete.status_code, 400)

    # 7. Alertes : génération, déduplication, résolution
    def test_07_alertes_generation_dedup_resolution(self):
        self.auth_admin()
        self.client.post(
            "/api/v1/inventory/mouvements/sortie/",
            {"produit": self.produit.pk, "quantite": 5},
        )
        self.assertTrue(
            Alerte.objects.filter(
                type_alerte="STOCK_FAIBLE", resolue=False
            ).exists()
        )

        self.client.post(
            "/api/v1/inventory/mouvements/sortie/",
            {"produit": self.produit.pk, "quantite": 5},
        )
        self.assertEqual(
            Alerte.objects.filter(type_alerte="RUPTURE_STOCK").count(), 1
        )

        self.client.post(
            "/api/v1/inventory/mouvements/entree/",
            {"produit": self.produit.pk, "quantite": 5},
        )
        self.client.post(
            "/api/v1/inventory/mouvements/sortie/",
            {"produit": self.produit.pk, "quantite": 5},
        )
        self.assertEqual(
            Alerte.objects.filter(type_alerte="RUPTURE_STOCK").count(), 1
        )
        self.assertEqual(
            Alerte.objects.filter(type_alerte="STOCK_FAIBLE").count(), 1
        )

        alerte = Alerte.objects.filter(type_alerte="RUPTURE_STOCK").first()
        resolution = self.client.post(
            f"/api/v1/alerts/alertes/{alerte.pk}/resoudre/"
        )
        self.assertEqual(resolution.status_code, 200)
        alerte.refresh_from_db()
        self.assertTrue(alerte.resolue)

    # 8. Tableaux de bord admin/vendeur
    def test_08_tableaux_de_bord(self):
        vente = Vente.objects.create(
            utilisateur=self.vendeur,
            statut=Vente.Statut.VALIDEE,
            total=Decimal("5000.00"),
        )
        LigneVente.objects.create(
            vente=vente,
            produit=self.produit,
            prix_unitaire=Decimal("2500.00"),
            quantite=2,
        )

        self.auth_admin()
        dashboard = self.client.get("/api/v1/dashboard/admin/")
        self.assertEqual(dashboard.status_code, 200, dashboard.data)
        self.assertEqual(dashboard.data["produits"], 1)
        self.assertEqual(dashboard.data["ventes_jour"], 1)
        self.assertEqual(Decimal(str(dashboard.data["ca_jour"])), Decimal("5000.00"))
        self.assertEqual(
            Decimal(str(dashboard.data["valeur_stock"])), Decimal("25000.00")
        )
        self.assertEqual(len(dashboard.data["ventes_par_jour"]), 7)
        self.assertEqual(dashboard.data["ventes_par_jour"][-1]["nombre"], 1)
        self.assertEqual(dashboard.data["top_produits"][0]["nom"], "Jus")

        self.auth_vendeur()
        self.assertEqual(
            self.client.get("/api/v1/dashboard/admin/").status_code, 403
        )
        dashboard_vendeur = self.client.get("/api/v1/dashboard/vendeur/")
        self.assertEqual(
            dashboard_vendeur.status_code, 200, dashboard_vendeur.data
        )
        self.assertEqual(dashboard_vendeur.data["ventes_jour"], 1)
        self.assertEqual(
            Decimal(str(dashboard_vendeur.data["ca_jour"])), Decimal("5000.00")
        )

    # 9. Communication Angular/Django : CORS
    def test_09_cors_pour_angular(self):
        response = self.client.get(
            "/api/v1/health/", HTTP_ORIGIN="http://localhost:4200"
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.headers.get("Access-Control-Allow-Origin"),
            "http://localhost:4200",
        )

    # 10. Assistant Gemini (client simulé, aucune écriture en base)
    @override_settings(GEMINI_API_KEY="cle-test", GEMINI_MODEL="gemini-test")
    def test_10_assistant_gemini_client_simule(self):
        self.auth_vendeur()
        with patch("google.genai.Client") as client_cls:
            client_cls.return_value.models.generate_content.return_value.text = (
                "Réponse simulée"
            )
            response = self.client.post(
                "/api/v1/alerts/assistant/",
                {"question": "Quels produits sont en rupture ?"},
            )

        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["reponse"], "Réponse simulée")
        _, kwargs = client_cls.return_value.models.generate_content.call_args
        self.assertEqual(kwargs["model"], "gemini-test")
        self.assertIn("Question : Quels produits", kwargs["contents"])
        self.produit.refresh_from_db()
        self.assertEqual(self.produit.quantite_stock, 10)
        self.assertFalse(SessionCaisse.objects.exists())
