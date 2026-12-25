from django.db import models

from core.models import TimeStampedModel


class Categorie(TimeStampedModel):
    """Catégorie de produits (1 catégorie -> 0..* produits)."""

    libelle = models.CharField(max_length=100, unique=True)

    class Meta:
        verbose_name = "Catégorie"
        verbose_name_plural = "Catégories"

    def __str__(self):
        return self.libelle


class Fournisseur(TimeStampedModel):
    """Fournisseur des produits (0..1 fournisseur par produit)."""

    nom = models.CharField(max_length=150)
    adresse = models.CharField(max_length=255, blank=True)
    contact = models.CharField(max_length=150, blank=True)
    email = models.EmailField(blank=True)
    telephone = models.CharField(max_length=30, blank=True)
    actif = models.BooleanField(default=True)

    def __str__(self):
        return self.nom


class Produit(TimeStampedModel):
    """Produit vendu en boutique."""

    nom = models.CharField(max_length=150)
    description = models.TextField(blank=True)
    prix = models.DecimalField(max_digits=12, decimal_places=2)
    quantite_stock = models.PositiveIntegerField(default=0)
    seuil_alerte = models.PositiveIntegerField(default=0)
    taille = models.CharField(max_length=50, blank=True)
    actif = models.BooleanField(default=True)
    image = models.ImageField(upload_to="produits/", blank=True, null=True)

    # Relations du diagramme de classes
    categorie = models.ForeignKey(
        Categorie,
        on_delete=models.PROTECT,
        related_name="produits",
    )
    fournisseur = models.ForeignKey(
        Fournisseur,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="produits",
    )

    def __str__(self):
        return self.nom
