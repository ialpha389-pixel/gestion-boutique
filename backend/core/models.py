from django.db import models


class TimeStampedModel(models.Model):
    """Champs d'audit communs à plusieurs entités."""

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True
