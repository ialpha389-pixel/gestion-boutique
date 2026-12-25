from rest_framework.permissions import BasePermission, SAFE_METHODS


class IsAdministrateur(BasePermission):
    """Réserve l'accès aux administrateurs (ou superutilisateurs)."""

    message = "Cette action est réservée à l'administrateur."

    def has_permission(self, request, view):
        utilisateur = request.user
        return bool(
            utilisateur
            and utilisateur.is_authenticated
            and (utilisateur.is_superuser or utilisateur.role == "ADMINISTRATEUR")
        )


class IsAdminOrReadOnly(BasePermission):
    """Lecture pour tout utilisateur connecté, écriture pour l'administrateur."""

    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        if request.method in SAFE_METHODS:
            return True
        return bool(
            request.user.is_superuser or request.user.role == "ADMINISTRATEUR"
        )
