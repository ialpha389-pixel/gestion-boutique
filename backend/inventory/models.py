from django.conf import settings
from django.db import models
from django.utils import timezone

from catalog.models import Produit
from core.models import TimeStampedModel


class MouvementStock(TimeStampedModel):
    """Entrée, sortie ou ajustement de stock pour un produit."""

    class TypeMouvement(models.TextChoices):
        ENTREE = "ENTREE", "Entrée"
        SORTIE = "SORTIE", "Sortie"
        AJUSTEMENT = "AJUSTEMENT", "Ajustement"

    produit = models.ForeignKey(
        Produit,
        on_delete=models.PROTECT,
        related_name="mouvements_stock",
    )
    utilisateur = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="mouvements_stock",
    )
    date = models.DateTimeField(default=timezone.now)
    motif = models.CharField(max_length=255, blank=True)
    quantite = models.IntegerField()
    type_mouvement = models.CharField(
        max_length=20,
        choices=TypeMouvement.choices,
    )

    def __str__(self):
        return f"{self.type_mouvement} - {self.produit} ({self.quantite})"


class InventaireSession(TimeStampedModel):
    """
    Session d'inventaire physique.

    L'association avec les produits vient du diagramme (0..* sessions par
    produit). Le comptage quantitatif (enregistrerComptage) sera traité dans
    la couche métier.
    """

    utilisateur = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="sessions_inventaire",
    )
    produits = models.ManyToManyField(
        Produit,
        related_name="sessions_inventaire",
        blank=True,
    )
    date_debut = models.DateTimeField(default=timezone.now)
    date_fin = models.DateTimeField(null=True, blank=True)
    cloturee = models.BooleanField(default=False)
    commentaire = models.TextField(blank=True)

    def __str__(self):
        return f"Inventaire #{self.pk} - {self.date_debut:%d/%m/%Y}"


class DemandeReassort(TimeStampedModel):
    """Demande de réapprovisionnement d'un produit."""

    class Statut(models.TextChoices):
        EN_ATTENTE = "EN_ATTENTE", "En attente"
        VALIDEE = "VALIDEE", "Validée"
        REFUSEE = "REFUSEE", "Refusée"

    produit = models.ForeignKey(
        Produit,
        on_delete=models.PROTECT,
        related_name="demandes_reassort",
    )
    utilisateur = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="demandes_reassort",
    )
    date_demande = models.DateTimeField(default=timezone.now)
    quantite_souhaitee = models.PositiveIntegerField()
    statut = models.CharField(
        max_length=20,
        choices=Statut.choices,
        default=Statut.EN_ATTENTE,
    )

    def __str__(self):
        return f"Réassort {self.produit} x{self.quantite_souhaitee}"


class LigneInventaire(models.Model):
    """
    Détail d'une session d'inventaire : quantité théorique et quantité
    physique comptée pour un produit.
    """

    session = models.ForeignKey(
        InventaireSession,
        on_delete=models.CASCADE,
        related_name="lignes",
    )
    produit = models.ForeignKey(
        Produit,
        on_delete=models.PROTECT,
        related_name="lignes_inventaire",
    )
    quantite_theorique = models.PositiveIntegerField()
    quantite_physique = models.PositiveIntegerField(null=True, blank=True)

    class Meta:
        unique_together = ("session", "produit")
        verbose_name = "Ligne d'inventaire"
        verbose_name_plural = "Lignes d'inventaire"

    @property
    def ecart(self):
        if self.quantite_physique is None:
            return None
        return self.quantite_physique - self.quantite_theorique

    def __str__(self):
        return f"{self.session} - {self.produit}"
