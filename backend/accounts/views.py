from django.contrib.auth import authenticate
from rest_framework import status, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Utilisateur
from .permissions import IsAdministrateur
from .serializers import LoginSerializer, UtilisateurSerializer


class LoginView(APIView):
    """Authentification par nom d'utilisateur et mot de passe, retourne un token."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        username = serializer.validated_data["username"]
        password = serializer.validated_data["password"]

        utilisateur = authenticate(request, username=username, password=password)
        if utilisateur is None:
            if Utilisateur.objects.filter(username=username, is_active=False).exists():
                return Response(
                    {"detail": "Ce compte est désactivé. Contactez l'administrateur."},
                    status=status.HTTP_403_FORBIDDEN,
                )
            return Response(
                {"detail": "Nom d'utilisateur ou mot de passe incorrect."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        token, _ = Token.objects.get_or_create(user=utilisateur)
        return Response(
            {
                "token": token.key,
                "utilisateur": UtilisateurSerializer(utilisateur).data,
            }
        )


class LogoutView(APIView):
    """Supprime le token courant."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        if isinstance(request.auth, Token):
            request.auth.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(APIView):
    """Profil de l'utilisateur connecté."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UtilisateurSerializer(request.user).data)


class UtilisateurViewSet(viewsets.ModelViewSet):
    """CRUD des utilisateurs, réservé à l'administrateur."""

    serializer_class = UtilisateurSerializer
    permission_classes = [IsAdministrateur]
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_queryset(self):
        queryset = Utilisateur.objects.all().order_by("username")
        role = self.request.query_params.get("role")
        actif = self.request.query_params.get("actif")
        recherche = self.request.query_params.get("search")

        if role:
            queryset = queryset.filter(role=role)
        if actif in ("true", "false"):
            queryset = queryset.filter(is_active=actif == "true")
        if recherche:
            queryset = queryset.filter(username__icontains=recherche)
        return queryset

    def perform_update(self, serializer):
        instance = serializer.instance
        if (
            instance.pk == self.request.user.pk
            and serializer.validated_data.get("is_active") is False
        ):
            raise ValidationError(
                {"is_active": "Vous ne pouvez pas désactiver votre propre compte."}
            )
        serializer.save()

    @action(detail=True, methods=["post"])
    def activer(self, request, pk=None):
        utilisateur = self.get_object()
        utilisateur.is_active = True
        utilisateur.save(update_fields=["is_active"])
        return Response(UtilisateurSerializer(utilisateur).data)

    @action(detail=True, methods=["post"])
    def desactiver(self, request, pk=None):
        utilisateur = self.get_object()
        if utilisateur.pk == request.user.pk:
            return Response(
                {"detail": "Vous ne pouvez pas désactiver votre propre compte."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        utilisateur.is_active = False
        utilisateur.save(update_fields=["is_active"])
        return Response(UtilisateurSerializer(utilisateur).data)
