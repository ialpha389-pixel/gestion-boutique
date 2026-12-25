from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts.permissions import IsAdminOrReadOnly, IsAdministrateur

from .models import DemandeReassort, InventaireSession, MouvementStock
from .serializers import (
    ComptageSerializer,
    DemandeReassortSerializer,
    DemarrageInventaireSerializer,
    InventaireSessionSerializer,
    LigneInventaireSerializer,
    MouvementCreateSerializer,
    MouvementStockSerializer,
)
from .services import (
    cloturer_session,
    decider_demande,
    demarrer_session,
    enregistrer_comptage,
    enregistrer_mouvement,
)


class MouvementStockViewSet(viewsets.ReadOnlyModelViewSet):
    """Historique des mouvements + opérations d'entrée, sortie, ajustement."""

    serializer_class = MouvementStockSerializer
    permission_classes = [IsAdminOrReadOnly]

    def get_queryset(self):
        queryset = MouvementStock.objects.select_related(
            "produit", "utilisateur"
        ).order_by("-date", "-id")
        params = self.request.query_params
        produit = params.get("produit")
        type_mouvement = params.get("type_mouvement")
        date_debut = params.get("date_debut")
        date_fin = params.get("date_fin")
        recherche = params.get("search")

        if produit:
            queryset = queryset.filter(produit_id=produit)
        if type_mouvement:
            queryset = queryset.filter(type_mouvement=type_mouvement)
        if date_debut:
            queryset = queryset.filter(date__date__gte=date_debut)
        if date_fin:
            queryset = queryset.filter(date__date__lte=date_fin)
        if recherche:
            queryset = queryset.filter(motif__icontains=recherche)
        return queryset

    def _mouvement(self, request, type_mouvement):
        serializer = MouvementCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        mouvement = enregistrer_mouvement(
            produit=serializer.validated_data["produit"],
            utilisateur=request.user,
            type_mouvement=type_mouvement,
            quantite=serializer.validated_data["quantite"],
            motif=serializer.validated_data.get("motif", ""),
        )
        return Response(
            MouvementStockSerializer(mouvement).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=False, methods=["post"])
    def entree(self, request):
        return self._mouvement(request, MouvementStock.TypeMouvement.ENTREE)

    @action(detail=False, methods=["post"])
    def sortie(self, request):
        return self._mouvement(request, MouvementStock.TypeMouvement.SORTIE)

    @action(detail=False, methods=["post"])
    def ajustement(self, request):
        return self._mouvement(request, MouvementStock.TypeMouvement.AJUSTEMENT)


class InventaireSessionViewSet(viewsets.ReadOnlyModelViewSet):
    """Sessions d'inventaire : démarrage, comptage, clôture."""

    serializer_class = InventaireSessionSerializer
    permission_classes = [IsAdministrateur]

    def get_queryset(self):
        return InventaireSession.objects.select_related("utilisateur").prefetch_related(
            "lignes__produit"
        ).order_by("-date_debut")

    @action(detail=False, methods=["post"])
    def demarrer(self, request):
        serializer = DemarrageInventaireSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        produits = serializer.validated_data.get("produits")
        session = demarrer_session(
            utilisateur=request.user,
            produit_ids=[p.pk for p in produits] if produits else None,
            commentaire=serializer.validated_data.get("commentaire", ""),
        )
        return Response(
            InventaireSessionSerializer(session).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["post"])
    def comptage(self, request, pk=None):
        session = self.get_object()
        serializer = ComptageSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        ligne = enregistrer_comptage(
            session,
            serializer.validated_data["produit"].pk,
            serializer.validated_data["quantite_physique"],
        )
        return Response(LigneInventaireSerializer(ligne).data)

    @action(detail=True, methods=["post"])
    def cloturer(self, request, pk=None):
        session = cloturer_session(self.get_object(), request.user)
        return Response(InventaireSessionSerializer(session).data)


class DemandeReassortViewSet(viewsets.ModelViewSet):
    """Demandes de réassort : création par tous, décision par l'admin."""

    serializer_class = DemandeReassortSerializer
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_permissions(self):
        if self.action in {"update", "partial_update", "destroy", "valider", "refuser"}:
            return [IsAdministrateur()]
        return [IsAuthenticated()]

    def get_queryset(self):
        queryset = DemandeReassort.objects.select_related(
            "produit", "utilisateur"
        ).order_by("-date_demande")
        if not (
            self.request.user.is_superuser or self.request.user.role == "ADMINISTRATEUR"
        ):
            queryset = queryset.filter(utilisateur=self.request.user)
        statut = self.request.query_params.get("statut")
        if statut:
            queryset = queryset.filter(statut=statut)
        return queryset

    def perform_create(self, serializer):
        serializer.save(utilisateur=self.request.user)

    @action(detail=True, methods=["post"])
    def valider(self, request, pk=None):
        demande = decider_demande(self.get_object(), DemandeReassort.Statut.VALIDEE)
        return Response(DemandeReassortSerializer(demande).data)

    @action(detail=True, methods=["post"])
    def refuser(self, request, pk=None):
        demande = decider_demande(self.get_object(), DemandeReassort.Statut.REFUSEE)
        return Response(DemandeReassortSerializer(demande).data)
