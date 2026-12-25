from django.db.models import F, Sum
from rest_framework import serializers

from .models import Alerte


class AlerteSerializer(serializers.ModelSerializer):
    produit_nom = serializers.CharField(source="produit.nom", read_only=True)
    niveau_libelle = serializers.CharField(source="get_niveau_display", read_only=True)
    type_alerte_libelle = serializers.CharField(
        source="get_type_alerte_display", read_only=True
    )

    class Meta:
        model = Alerte
        fields = [
            "id",
            "produit",
            "produit_nom",
            "message",
            "niveau",
            "niveau_libelle",
            "type_alerte",
            "type_alerte_libelle",
            "resolue",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields
