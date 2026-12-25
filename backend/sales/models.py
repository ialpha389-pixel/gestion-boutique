from django.conf import settings
from django.db import models
from django.utils import timezone

from catalog.models import Produit
from core.models import TimeStampedModel


class SessionCaisse(TimeStampedModel):
    """Session de caisse ouverte par un vendeur/admin."""

    class Statut(models.TextChoices):
        OUVERTE = "OUVERTE", "Ouverte"
        CLOTUREE = "CLOTUREE", "Clôturée"

    vendeur = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="sessions_caisse",
    )
    date_ouverture = models.DateTimeField(default=timezone.now)
    date_cloture = models.DateTimeField(null=True, blank=True)
    montant_initial = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    montant_final = models.DecimalField(
        max_digits=12, decimal_places=2, null=True, blank=True
    )
    statut = models.CharField(
        max_length=20,
        choices=Statut.choices,
        default=Statut.OUVERTE,
    )

    def __str__(self):
        return f"Caisse #{self.pk} - {self.vendeur} ({self.statut})"


class Vente(TimeStampedModel):
    """Vente réalisée par un utilisateur, composée de lignes de vente."""

    class Statut(models.TextChoices):
        EN_COURS = "EN_COURS", "En cours"
        VALIDEE = "VALIDEE", "Validée"
        ANNULEE = "ANNULEE", "Annulée"

    utilisateur = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="ventes",
    )
    session_caisse = models.ForeignKey(
        SessionCaisse,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="ventes",
    )
    date_vente = models.DateTimeField(default=timezone.now)
    statut = models.CharField(
        max_length=20,
        choices=Statut.choices,
        default=Statut.EN_COURS,
    )
    total = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    def __str__(self):
        return f"Vente #{self.pk} - {self.total}"


class LigneVente(models.Model):
    """Ligne d'une vente : un produit, une quantité et un prix unitaire."""

    vente = models.ForeignKey(
        Vente,
        on_delete=models.CASCADE,
        related_name="lignes",
    )
    produit = models.ForeignKey(
        Produit,
        on_delete=models.PROTECT,
        related_name="lignes_vente",
    )
    prix_unitaire = models.DecimalField(max_digits=12, decimal_places=2)
    quantite = models.PositiveIntegerField()

    def __str__(self):
        return f"{self.produit} x{self.quantite}"


class Paiement(models.Model):
    """Paiement intégral associé à une vente."""

    class Mode(models.TextChoices):
        ESPECES = "ESPECES", "Espèces"
        MOBILE_MONEY = "MOBILE_MONEY", "Mobile Money"
        CARTE_BANCAIRE = "CARTE_BANCAIRE", "Carte bancaire"

    vente = models.OneToOneField(
        Vente,
        on_delete=models.CASCADE,
        related_name="paiement",
    )
    montant = models.DecimalField(max_digits=12, decimal_places=2)
    mode_paiement = models.CharField(max_length=20, choices=Mode.choices)
    date_paiement = models.DateTimeField(default=timezone.now)

    def __str__(self):
        return f"Paiement vente #{self.vente_id} - {self.montant}"
