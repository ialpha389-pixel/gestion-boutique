from django.db import models

from catalog.models import Produit
from core.models import TimeStampedModel


class Alerte(TimeStampedModel):
    """
    Alerte liée à un produit (stock faible, rupture, ...).

    Le champ dateCreation du diagramme correspond à `created_at`.
    """

    class Niveau(models.TextChoices):
        INFO = "INFO", "Information"
        AVERTISSEMENT = "AVERTISSEMENT", "Avertissement"
        CRITIQUE = "CRITIQUE", "Critique"

    class TypeAlerte(models.TextChoices):
        STOCK_FAIBLE = "STOCK_FAIBLE", "Stock faible"
        RUPTURE_STOCK = "RUPTURE_STOCK", "Rupture de stock"
        AUTRE = "AUTRE", "Autre"

    produit = models.ForeignKey(
        Produit,
        on_delete=models.CASCADE,
        related_name="alertes",
    )
    message = models.TextField()
    niveau = models.CharField(
        max_length=20,
        choices=Niveau.choices,
        default=Niveau.INFO,
    )
    type_alerte = models.CharField(
        max_length=20,
        choices=TypeAlerte.choices,
    )
    resolue = models.BooleanField(default=False)

    def __str__(self):
        return f"[{self.niveau}] {self.produit} - {self.message[:50]}"
