from rest_framework import serializers

from catalog.models import Produit

from .models import (
    DemandeReassort,
    InventaireSession,
    LigneInventaire,
    MouvementStock,
)


class MouvementStockSerializer(serializers.ModelSerializer):
    produit_nom = serializers.CharField(source="produit.nom", read_only=True)
    utilisateur_nom = serializers.SerializerMethodField()
    type_mouvement_libelle = serializers.CharField(
        source="get_type_mouvement_display", read_only=True
    )

    class Meta:
        model = MouvementStock
        fields = [
            "id",
            "produit",
            "produit_nom",
            "utilisateur",
            "utilisateur_nom",
            "date",
            "motif",
            "quantite",
            "type_mouvement",
            "type_mouvement_libelle",
        ]
        read_only_fields = fields

    def get_utilisateur_nom(self, obj):
        return obj.utilisateur.get_full_name() or obj.utilisateur.username


class MouvementCreateSerializer(serializers.Serializer):
    produit = serializers.PrimaryKeyRelatedField(queryset=Produit.objects.all())
    quantite = serializers.IntegerField()
    motif = serializers.CharField(required=False, allow_blank=True, default="")


class LigneInventaireSerializer(serializers.ModelSerializer):
    produit_nom = serializers.CharField(source="produit.nom", read_only=True)
    ecart = serializers.IntegerField(read_only=True)

    class Meta:
        model = LigneInventaire
        fields = [
            "id",
            "produit",
            "produit_nom",
            "quantite_theorique",
            "quantite_physique",
            "ecart",
        ]
        read_only_fields = ["id", "produit", "quantite_theorique", "ecart"]


class InventaireSessionSerializer(serializers.ModelSerializer):
    lignes = LigneInventaireSerializer(many=True, read_only=True)
    utilisateur_nom = serializers.SerializerMethodField()
    nb_produits = serializers.SerializerMethodField()
    nb_comptes = serializers.SerializerMethodField()

    class Meta:
        model = InventaireSession
        fields = [
            "id",
            "utilisateur",
            "utilisateur_nom",
            "date_debut",
            "date_fin",
            "cloturee",
            "commentaire",
            "lignes",
            "nb_produits",
            "nb_comptes",
        ]
        read_only_fields = fields

    def get_utilisateur_nom(self, obj):
        return obj.utilisateur.get_full_name() or obj.utilisateur.username

    def get_nb_produits(self, obj):
        return obj.lignes.count()

    def get_nb_comptes(self, obj):
        return obj.lignes.filter(quantite_physique__isnull=False).count()


class DemarrageInventaireSerializer(serializers.Serializer):
    produits = serializers.PrimaryKeyRelatedField(
        queryset=Produit.objects.filter(actif=True), many=True, required=False
    )
    commentaire = serializers.CharField(required=False, allow_blank=True, default="")


class ComptageSerializer(serializers.Serializer):
    produit = serializers.PrimaryKeyRelatedField(queryset=Produit.objects.all())
    quantite_physique = serializers.IntegerField(min_value=0)


class DemandeReassortSerializer(serializers.ModelSerializer):
    produit_nom = serializers.CharField(source="produit.nom", read_only=True)
    utilisateur_nom = serializers.SerializerMethodField()
    statut_libelle = serializers.CharField(source="get_statut_display", read_only=True)

    class Meta:
        model = DemandeReassort
        fields = [
            "id",
            "produit",
            "produit_nom",
            "utilisateur",
            "utilisateur_nom",
            "date_demande",
            "quantite_souhaitee",
            "statut",
            "statut_libelle",
        ]
        read_only_fields = ["id", "utilisateur", "date_demande", "statut"]

    def get_utilisateur_nom(self, obj):
        return obj.utilisateur.get_full_name() or obj.utilisateur.username
