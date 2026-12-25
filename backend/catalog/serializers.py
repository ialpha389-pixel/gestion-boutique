from rest_framework import serializers

from .models import Categorie, Fournisseur, Produit


class CategorieSerializer(serializers.ModelSerializer):
    nb_produits = serializers.SerializerMethodField()

    class Meta:
        model = Categorie
        fields = ["id", "libelle", "nb_produits", "created_at", "updated_at"]
        read_only_fields = ["id", "created_at", "updated_at"]

    def get_nb_produits(self, obj):
        return getattr(obj, "nb_produits", obj.produits.count())

    def validate_libelle(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Le libellé est obligatoire.")
        return value


class FournisseurSerializer(serializers.ModelSerializer):
    nb_produits = serializers.SerializerMethodField()

    class Meta:
        model = Fournisseur
        fields = [
            "id",
            "nom",
            "adresse",
            "contact",
            "email",
            "telephone",
            "actif",
            "nb_produits",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def get_nb_produits(self, obj):
        return getattr(obj, "nb_produits", obj.produits.count())


class ProduitSerializer(serializers.ModelSerializer):
    categorie_nom = serializers.CharField(source="categorie.libelle", read_only=True)
    fournisseur_nom = serializers.SerializerMethodField()
    en_alerte = serializers.SerializerMethodField()

    class Meta:
        model = Produit
        fields = [
            "id",
            "nom",
            "description",
            "prix",
            "quantite_stock",
            "seuil_alerte",
            "taille",
            "actif",
            "image",
            "categorie",
            "categorie_nom",
            "fournisseur",
            "fournisseur_nom",
            "en_alerte",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "quantite_stock", "created_at", "updated_at"]

    def get_en_alerte(self, obj):
        return obj.quantite_stock <= obj.seuil_alerte

    def get_fournisseur_nom(self, obj):
        return obj.fournisseur.nom if obj.fournisseur else None

    def validate_prix(self, value):
        if value <= 0:
            raise serializers.ValidationError("Le prix doit être supérieur à 0.")
        return value

    def validate_seuil_alerte(self, value):
        if value < 0:
            raise serializers.ValidationError("Le seuil d'alerte ne peut pas être négatif.")
        return value
