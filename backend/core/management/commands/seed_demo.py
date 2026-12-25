from decimal import Decimal

from django.core.management.base import BaseCommand

from accounts.models import Utilisateur
from catalog.models import Categorie, Fournisseur, Produit
from inventory.models import MouvementStock
from inventory.services import enregistrer_mouvement
from sales.services import creer_vente, ouvrir_caisse, valider_vente


class Command(BaseCommand):
    help = "Crée des données de démonstration (comptes, catalogue, stock, ventes)."

    def handle(self, *args, **options):
        admin, cree = Utilisateur.objects.get_or_create(
            username="admin",
            defaults={"role": "ADMINISTRATEUR", "is_staff": True, "is_superuser": True},
        )
        if cree:
            admin.set_password("Admin@123")
            admin.save()
        vendeur, cree = Utilisateur.objects.get_or_create(
            username="vendeur", defaults={"role": "VENDEUR"}
        )
        if cree:
            vendeur.set_password("Vendeur@123")
            vendeur.save()

        categories = {}
        for libelle in [
            "Chemises",
            "Pantalons",
            "Robes",
            "Chaussures",
            "Accessoires",
            "Vestes",
        ]:
            categories[libelle], _ = Categorie.objects.get_or_create(libelle=libelle)

        fournisseurs = {}
        for nom in ["Maison Textile Kin", "Chaussures Import", "Accessoires Plus"]:
            fournisseurs[nom], _ = Fournisseur.objects.get_or_create(
                nom=nom,
                defaults={
                    "adresse": "Kinshasa",
                    "contact": "Service commercial",
                    "email": f"{nom.split()[0].lower()}@example.com",
                    "telephone": "+243 800 000 000",
                },
            )

        produits_demo = [
            ("Chemise oxford", "Chemises", "Maison Textile Kin", "12000", 5, 20, "M"),
            ("T-shirt coton", "Chemises", "Maison Textile Kin", "6000", 8, 30, "L"),
            ("Jean slim", "Pantalons", "Maison Textile Kin", "18000", 4, 15, "32"),
            ("Pantalon chino", "Pantalons", "Maison Textile Kin", "15000", 4, 12, "40"),
            ("Robe fleurie", "Robes", "Maison Textile Kin", "22000", 3, 10, "S"),
            ("Jupe plissée", "Robes", "Maison Textile Kin", "14000", 3, 10, "M"),
            ("Sneakers blanches", "Chaussures", "Chaussures Import", "25000", 4, 14, "42"),
            ("Bottines cuir", "Chaussures", "Chaussures Import", "32000", 3, 8, "41"),
            ("Ceinture cuir", "Accessoires", "Accessoires Plus", "5000", 10, 25, ""),
            ("Sac à main", "Accessoires", "Accessoires Plus", "28000", 3, 9, ""),
            ("Veste en jean", "Vestes", "Maison Textile Kin", "30000", 3, 7, "L"),
            ("Blazer noir", "Vestes", "Maison Textile Kin", "35000", 3, 6, "M"),
        ]

        for nom, categorie, fournisseur, prix, seuil, stock, taille in produits_demo:
            produit, cree = Produit.objects.get_or_create(
                nom=nom,
                defaults={
                    "description": f"Article d'habillement : {nom}",
                    "prix": Decimal(prix),
                    "seuil_alerte": seuil,
                    "taille": taille,
                    "categorie": categories[categorie],
                    "fournisseur": fournisseurs[fournisseur],
                },
            )
            if cree and stock:
                enregistrer_mouvement(
                    produit=produit,
                    utilisateur=admin,
                    type_mouvement=MouvementStock.TypeMouvement.ENTREE,
                    quantite=stock,
                    motif="Stock initial de démonstration",
                )

        if not vendeur.sessions_caisse.filter(statut="OUVERTE").exists():
            ouvrir_caisse(utilisateur=vendeur, montant_initial=Decimal("50000"))

        if not vendeur.ventes.exists():
            produits = list(
                Produit.objects.filter(
                    nom__in=["Chemise oxford", "Ceinture cuir"]
                ).order_by("nom")
            )
            if produits:
                vente = creer_vente(
                    utilisateur=vendeur,
                    lignes=[
                        {"produit": produits[0], "quantite": 2},
                        {"produit": produits[1], "quantite": 5},
                    ],
                )
                valider_vente(
                    vente=vente,
                    utilisateur=vendeur,
                    mode_paiement="ESPECES",
                    montant_paye=vente.total,
                )

        self.stdout.write(
            self.style.SUCCESS(
                "Données de démonstration prêtes.\n"
                "  Administrateur : admin / Admin@123\n"
                "  Vendeur        : vendeur / Vendeur@123"
            )
        )
