from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Paiement, SessionCaisse, Vente
from .serializers import (
    ClotureCaisseSerializer,
    OuvertureCaisseSerializer,
    PaiementSerializer,
    SessionCaisseSerializer,
    ValidationVenteSerializer,
    VenteCreateSerializer,
    VenteSerializer,
)
from .services import (
    annuler_vente,
    cloturer_caisse,
    creer_vente,
    ouvrir_caisse,
    session_ouverte,
    valider_vente,
)


def est_administrateur(utilisateur):
    return utilisateur.is_superuser or utilisateur.role == "ADMINISTRATEUR"


class VenteViewSet(
    mixins.CreateModelMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,
):
    """Tickets de vente, validation, annulation et reçu."""

    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        queryset = Vente.objects.select_related(
            "utilisateur", "session_caisse"
        ).prefetch_related("lignes__produit").order_by("-date_vente", "-id")
        if not est_administrateur(self.request.user):
            queryset = queryset.filter(utilisateur=self.request.user)

        params = self.request.query_params
        statut = params.get("statut")
        date_debut = params.get("date_debut")
        date_fin = params.get("date_fin")
        if statut:
            queryset = queryset.filter(statut=statut)
        if date_debut:
            queryset = queryset.filter(date_vente__date__gte=date_debut)
        if date_fin:
            queryset = queryset.filter(date_vente__date__lte=date_fin)
        return queryset

    def get_serializer_class(self):
        if self.action == "create":
            return VenteCreateSerializer
        return VenteSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        vente = creer_vente(
            utilisateur=request.user,
            lignes=serializer.validated_data["lignes"],
        )
        return Response(
            VenteSerializer(vente).data, status=status.HTTP_201_CREATED
        )

    @action(detail=True, methods=["post"])
    def valider(self, request, pk=None):
        vente = self.get_object()
        serializer = ValidationVenteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        vente = valider_vente(
            vente=vente,
            utilisateur=request.user,
            mode_paiement=serializer.validated_data["mode_paiement"],
            montant_paye=serializer.validated_data["montant_paye"],
        )
        return Response(VenteSerializer(vente).data)

    @action(detail=True, methods=["post"])
    def annuler(self, request, pk=None):
        vente = annuler_vente(vente=self.get_object(), utilisateur=request.user)
        return Response(VenteSerializer(vente).data)

    @action(detail=True, methods=["get"])
    def recu(self, request, pk=None):
        vente = self.get_object()
        return Response(VenteSerializer(vente).data)


class PaiementViewSet(viewsets.ReadOnlyModelViewSet):
    """Historique des paiements (le vendeur ne voit que les siens)."""

    serializer_class = PaiementSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        queryset = Paiement.objects.select_related("vente__utilisateur").order_by(
            "-date_paiement"
        )
        if not est_administrateur(self.request.user):
            queryset = queryset.filter(vente__utilisateur=self.request.user)
        return queryset


class SessionCaisseViewSet(viewsets.ReadOnlyModelViewSet):
    """Sessions de caisse : ouverture, consultation et clôture."""

    serializer_class = SessionCaisseSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        queryset = SessionCaisse.objects.select_related("vendeur").order_by(
            "-date_ouverture"
        )
        if not est_administrateur(self.request.user):
            queryset = queryset.filter(vendeur=self.request.user)
        return queryset

    @action(detail=False, methods=["get"])
    def courante(self, request):
        session = session_ouverte(request.user)
        if session is None:
            return Response(None)
        return Response(SessionCaisseSerializer(session).data)

    @action(detail=False, methods=["post"])
    def ouvrir(self, request):
        serializer = OuvertureCaisseSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        session = ouvrir_caisse(
            utilisateur=request.user,
            montant_initial=serializer.validated_data["montant_initial"],
        )
        return Response(
            SessionCaisseSerializer(session).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["post"])
    def cloturer(self, request, pk=None):
        session = self.get_object()
        serializer = ClotureCaisseSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        session = cloturer_caisse(
            session=session,
            montant_final=serializer.validated_data["montant_final"],
        )
        return Response(SessionCaisseSerializer(session).data)
