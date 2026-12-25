from django.contrib.auth.models import AbstractUser
from django.db import models


class Utilisateur(AbstractUser):
    """
    Utilisateur de l'application : administrateur ou vendeur.

    Correspondance avec le diagramme de classes :
    - actif       -> is_active (hérité)
    - email       -> email (hérité)
    - motDePasse  -> password (hérité)
    - nom         -> first_name / last_name (hérités)
    - role        -> champ ajouté ci-dessous
    """

    class Role(models.TextChoices):
        ADMINISTRATEUR = "ADMINISTRATEUR", "Administrateur"
        VENDEUR = "VENDEUR", "Vendeur"

    role = models.CharField(
        max_length=20,
        choices=Role.choices,
        default=Role.VENDEUR,
    )

    class Meta:
        verbose_name = "Utilisateur"
        verbose_name_plural = "Utilisateurs"

    def __str__(self):
        return self.get_full_name() or self.username
