from datetime import timedelta
from decimal import Decimal

from django.db.models import Count, DecimalField, F, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import Utilisateur
from accounts.permissions import IsAdministrateur
from catalog.models import Categorie, Fournisseur, Produit
from inventory.models import MouvementStock
from sales.models import LigneVente, Vente
from sales.services import montant_theorique, session_ouverte


@api_view(["GET"])
@permission_classes([AllowAny])
def health(request):
    """Point de contrôle utilisé par le frontend pour tester l'API."""
    return Response({"status": "ok", "service": "GestionBoutique API", "version": "v1"})


def _serie_ventes_7_jours():
    debut = timezone.localdate() - timedelta(days=6)
    lignes = (
        Vente.objects.filter(
            statut=Vente.Statut.VALIDEE, date_vente__date__gte=debut
        )
        .annotate(jour=TruncDate("date_vente"))
        .values("jour")
        .annotate(nombre=Count("id"), montant=Sum("total"))
    )
    par_jour = {ligne["jour"]: ligne for ligne in lignes}
    serie = []
    for index in range(7):
        jour = debut + timedelta(days=index)
        ligne = par_jour.get(jour, {})
        serie.append(
            {
                "date": jour.isoformat(),
                "nombre": ligne.get("nombre", 0),
                "montant": ligne.get("montant") or Decimal("0"),
            }
        )
    return serie


def _dernieres_ventes(queryset):
    return [
        {
            "id": vente.pk,
            "date_vente": vente.date_vente,
            "total": vente.total,
            "statut": vente.statut,
            "statut_libelle": vente.get_statut_display(),
            "vendeur": vente.utilisateur.get_full_name() or vente.utilisateur.username,
        }
        for vente in queryset.select_related("utilisateur")[:5]
    ]


def _derniers_mouvements():
    mouvements = MouvementStock.objects.select_related("produit", "utilisateur").order_by(
        "-date", "-id"
    )[:5]
    return [
        {
            "id": mouvement.pk,
            "produit": mouvement.produit.nom,
            "type_mouvement": mouvement.type_mouvement,
            "quantite": mouvement.quantite,
            "date": mouvement.date,
            "utilisateur": mouvement.utilisateur.get_full_name()
            or mouvement.utilisateur.username,
        }
        for mouvement in mouvements
    ]


def _caisse_utilisateur(utilisateur):
    session = session_ouverte(utilisateur)
    if session is None:
        return None
    return {
        "id": session.pk,
        "date_ouverture": session.date_ouverture,
        "montant_initial": session.montant_initial,
        "montant_theorique": montant_theorique(session),
        "statut": session.statut,
    }


class DashboardAdminView(APIView):
    """Statistiques globales de la boutique (administrateur)."""

    permission_classes = [IsAdministrateur]

    def get(self, request):
        aujourdhui = timezone.localdate()
        ventes_jour = Vente.objects.filter(
            statut=Vente.Statut.VALIDEE, date_vente__date=aujourdhui
        )
        valeur_stock = Produit.objects.aggregate(
            valeur=Sum(
                F("prix") * F("quantite_stock"),
                output_field=DecimalField(max_digits=16, decimal_places=2),
            )
        )["valeur"] or Decimal("0")

        top_produits = (
            LigneVente.objects.filter(vente__statut=Vente.Statut.VALIDEE)
            .values("produit_id", "produit__nom")
            .annotate(
                quantite_vendue=Sum("quantite"),
                chiffre_affaires=Sum(
                    F("prix_unitaire") * F("quantite"),
                    output_field=DecimalField(max_digits=16, decimal_places=2),
                ),
            )
            .order_by("-quantite_vendue")[:5]
        )

        return Response(
            {
                "produits": Produit.objects.count(),
                "categories": Categorie.objects.count(),
                "fournisseurs": Fournisseur.objects.count(),
                "utilisateurs_actifs": Utilisateur.objects.filter(
                    is_active=True
                ).count(),
                "ventes_jour": ventes_jour.count(),
                "ca_jour": ventes_jour.aggregate(total=Sum("total"))["total"]
                or Decimal("0"),
                "valeur_stock": valeur_stock,
                "produits_alerte": Produit.objects.filter(
                    quantite_stock__lte=F("seuil_alerte")
                ).count(),
                "dernieres_ventes": _dernieres_ventes(
                    Vente.objects.order_by("-date_vente", "-id")
                ),
                "derniers_mouvements": _derniers_mouvements(),
                "top_produits": [
                    {
                        "produit_id": p["produit_id"],
                        "nom": p["produit__nom"],
                        "quantite": p["quantite_vendue"],
                        "chiffre_affaires": p["chiffre_affaires"] or Decimal("0"),
                    }
                    for p in top_produits
                ],
                "ventes_par_jour": _serie_ventes_7_jours(),
            }
        )


class DashboardVendeurView(APIView):
    """Statistiques personnelles du vendeur connecté."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        aujourdhui = timezone.localdate()
        ventes_jour = Vente.objects.filter(
            utilisateur=request.user,
            statut=Vente.Statut.VALIDEE,
            date_vente__date=aujourdhui,
        )
        return Response(
            {
                "ventes_jour": ventes_jour.count(),
                "ca_jour": ventes_jour.aggregate(total=Sum("total"))["total"]
                or Decimal("0"),
                "dernieres_ventes": _dernieres_ventes(
                    Vente.objects.filter(utilisateur=request.user).order_by(
                        "-date_vente", "-id"
                    )
                ),
                "caisse": _caisse_utilisateur(request.user),
            }
        )
