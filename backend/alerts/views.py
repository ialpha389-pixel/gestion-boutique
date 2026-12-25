from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsAdministrateur

from .gemini import GeminiIndisponible, interroger_assistant
from .models import Alerte
from .serializers import AlerteSerializer
from .services import generer_toutes_alertes


class AlerteViewSet(viewsets.ReadOnlyModelViewSet):
    """Consultation, résolution et génération des alertes."""

    serializer_class = AlerteSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        queryset = Alerte.objects.select_related("produit").order_by("-created_at")
        params = self.request.query_params
        resolue = params.get("resolue")
        type_alerte = params.get("type_alerte")
        niveau = params.get("niveau")
        produit = params.get("produit")

        if resolue in ("true", "false"):
            queryset = queryset.filter(resolue=resolue == "true")
        if type_alerte:
            queryset = queryset.filter(type_alerte=type_alerte)
        if niveau:
            queryset = queryset.filter(niveau=niveau)
        if produit:
            queryset = queryset.filter(produit_id=produit)
        return queryset

    @action(detail=True, methods=["post"], permission_classes=[IsAdministrateur])
    def resoudre(self, request, pk=None):
        alerte = self.get_object()
        if not alerte.resolue:
            alerte.resolue = True
            alerte.save(update_fields=["resolue", "updated_at"])
        return Response(AlerteSerializer(alerte).data)

    @action(detail=False, methods=["post"], permission_classes=[IsAdministrateur])
    def generer(self, request):
        alertes = generer_toutes_alertes()
        return Response(
            {
                "detail": f"{len(alertes)} alerte(s) générée(s).",
                "alertes": AlerteSerializer(alertes, many=True).data,
            },
            status=status.HTTP_201_CREATED,
        )


class AssistantView(APIView):
    """Assistant Gemini : lecture seule sur les données de la boutique."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        question = (request.data.get("question") or "").strip()
        if not question:
            return Response(
                {"detail": "Posez une question à l'assistant."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            reponse = interroger_assistant(question)
        except GeminiIndisponible as exc:
            return Response(
                {"detail": str(exc)}, status=status.HTTP_503_SERVICE_UNAVAILABLE
            )
        return Response({"reponse": reponse})
