from django.db import transaction
from django.db.models import Count, F
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from accounts.permissions import IsAdminOrReadOnly
from core.mixins import ProtectedDestroyMixin

from .models import Categorie, Fournisseur, Produit
from .serializers import (
    CategorieSerializer,
    FournisseurSerializer,
    ProduitSerializer,
)


class CategorieViewSet(ProtectedDestroyMixin, viewsets.ModelViewSet):
    serializer_class = CategorieSerializer
    permission_classes = [IsAdminOrReadOnly]

    def get_queryset(self):
        queryset = Categorie.objects.annotate(nb_produits=Count("produits")).order_by(
            "libelle"
        )
        recherche = self.request.query_params.get("search")
        if recherche:
            queryset = queryset.filter(libelle__icontains=recherche)
        return queryset


class FournisseurViewSet(ProtectedDestroyMixin, viewsets.ModelViewSet):
    serializer_class = FournisseurSerializer
    permission_classes = [IsAdminOrReadOnly]

    def get_queryset(self):
        queryset = Fournisseur.objects.annotate(nb_produits=Count("produits")).order_by(
            "nom"
        )
        recherche = self.request.query_params.get("search")
        actif = self.request.query_params.get("actif")
        if recherche:
            queryset = queryset.filter(nom__icontains=recherche)
        if actif in ("true", "false"):
            queryset = queryset.filter(actif=actif == "true")
        return queryset


class ProduitViewSet(ProtectedDestroyMixin, viewsets.ModelViewSet):
    serializer_class = ProduitSerializer
    permission_classes = [IsAdminOrReadOnly]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        queryset = Produit.objects.select_related("categorie", "fournisseur").order_by(
            "nom"
        )
        params = self.request.query_params
        recherche = params.get("search")
        categorie = params.get("categorie")
        fournisseur = params.get("fournisseur")
        actif = params.get("actif")
        en_alerte = params.get("en_alerte")

        if recherche:
            queryset = queryset.filter(nom__icontains=recherche)
        if categorie:
            queryset = queryset.filter(categorie_id=categorie)
        if fournisseur:
            queryset = queryset.filter(fournisseur_id=fournisseur)
        if actif in ("true", "false"):
            queryset = queryset.filter(actif=actif == "true")
        if en_alerte == "true":
            queryset = queryset.filter(quantite_stock__lte=F("seuil_alerte"))
        return queryset

    def perform_create(self, serializer):
        """Crée le produit puis, si demandé, son stock initial tracé."""
        with transaction.atomic():
            produit = serializer.save()
            quantite = self.request.data.get("quantite_initiale")
            if quantite in (None, ""):
                return
            try:
                quantite = int(quantite)
            except (TypeError, ValueError):
                raise ValidationError(
                    {"quantite_initiale": "Quantité initiale invalide."}
                )
            if quantite < 0:
                raise ValidationError(
                    {"quantite_initiale": "La quantité ne peut pas être négative."}
                )
            if quantite == 0:
                return

            from inventory.models import MouvementStock
            from inventory.services import enregistrer_mouvement

            enregistrer_mouvement(
                produit=produit,
                utilisateur=self.request.user,
                type_mouvement=MouvementStock.TypeMouvement.ENTREE,
                quantite=quantite,
                motif="Stock initial à la création du produit",
            )
            # Le service a modifié une copie verrouillée : on rafraîchit la réponse.
            produit.refresh_from_db()

    @action(detail=True, methods=["post"])
    def archiver(self, request, pk=None):
        produit = self.get_object()
        produit.actif = False
        produit.save(update_fields=["actif", "updated_at"])
        return Response(ProduitSerializer(produit).data)

    @action(detail=True, methods=["post"])
    def reactiver(self, request, pk=None):
        produit = self.get_object()
        produit.actif = True
        produit.save(update_fields=["actif", "updated_at"])
        return Response(ProduitSerializer(produit).data)
