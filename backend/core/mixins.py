from django.db.models import ProtectedError
from rest_framework.exceptions import ValidationError


class ProtectedDestroyMixin:
    """Transforme une erreur de protection SQL en message d'erreur lisible."""

    def perform_destroy(self, instance):
        try:
            instance.delete()
        except ProtectedError:
            raise ValidationError(
                {
                    "detail": (
                        "Suppression impossible : cet élément est utilisé par "
                        "d'autres données (ventes, mouvements de stock, "
                        "inventaires…). Archivez-le ou désactivez-le plutôt."
                    )
                }
            )
