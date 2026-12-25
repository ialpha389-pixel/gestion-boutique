from decimal import Decimal

from rest_framework import serializers

from catalog.models import Produit

from .models import LigneVente, Paiement, SessionCaisse, Vente
from .services import montant_theorique


class LigneVenteSerializer(serializers.ModelSerializer):
    produit_nom = serializers.CharField(source="produit.nom", read_only=True)
    sous_total = serializers.SerializerMethodField()

    class Meta:
        model = LigneVente
        fields = [
            "id",
            "produit",
            "produit_nom",
            "prix_unitaire",
            "quantite",
            "sous_total",
        ]
        read_only_fields = fields

    def get_sous_total(self, obj):
        return obj.prix_unitaire * obj.quantite


class PaiementSerializer(serializers.ModelSerializer):
    mode_paiement_libelle = serializers.CharField(
        source="get_mode_paiement_display", read_only=True
    )
    vendeur_nom = serializers.SerializerMethodField()

    class Meta:
        model = Paiement
        fields = [
            "id",
            "vente",
            "montant",
            "mode_paiement",
            "mode_paiement_libelle",
            "date_paiement",
            "vendeur_nom",
        ]
        read_only_fields = fields

    def get_vendeur_nom(self, obj):
        utilisateur = obj.vente.utilisateur
        return utilisateur.get_full_name() or utilisateur.username


class VenteSerializer(serializers.ModelSerializer):
    lignes = LigneVenteSerializer(many=True, read_only=True)
    paiement = serializers.SerializerMethodField()
    utilisateur_nom = serializers.SerializerMethodField()
    statut_libelle = serializers.CharField(source="get_statut_display", read_only=True)

    class Meta:
        model = Vente
        fields = [
            "id",
            "utilisateur",
            "utilisateur_nom",
            "session_caisse",
            "date_vente",
            "statut",
            "statut_libelle",
            "total",
            "lignes",
            "paiement",
        ]
        read_only_fields = fields

    def get_utilisateur_nom(self, obj):
        return obj.utilisateur.get_full_name() or obj.utilisateur.username

    def get_paiement(self, obj):
        try:
            return PaiementSerializer(obj.paiement).data
        except Paiement.DoesNotExist:
            return None


class LigneVenteCreateSerializer(serializers.Serializer):
    produit = serializers.PrimaryKeyRelatedField(
        queryset=Produit.objects.filter(actif=True)
    )
    quantite = serializers.IntegerField(min_value=1)


class VenteCreateSerializer(serializers.Serializer):
    lignes = LigneVenteCreateSerializer(many=True, allow_empty=False)

    def validate_lignes(self, lignes):
        ids = [ligne["produit"].pk for ligne in lignes]
        if len(ids) != len(set(ids)):
            raise serializers.ValidationError(
                "Un produit ne peut apparaître qu'une fois dans la vente."
            )
        return lignes


class ValidationVenteSerializer(serializers.Serializer):
    mode_paiement = serializers.ChoiceField(choices=Paiement.Mode.choices)
    montant_paye = serializers.DecimalField(
        max_digits=12, decimal_places=2, min_value=Decimal("0")
    )


class SessionCaisseSerializer(serializers.ModelSerializer):
    vendeur_nom = serializers.SerializerMethodField()
    statut_libelle = serializers.CharField(source="get_statut_display", read_only=True)
    montant_theorique = serializers.SerializerMethodField()
    ecart = serializers.SerializerMethodField()
    nb_ventes = serializers.SerializerMethodField()

    class Meta:
        model = SessionCaisse
        fields = [
            "id",
            "vendeur",
            "vendeur_nom",
            "date_ouverture",
            "date_cloture",
            "montant_initial",
            "montant_final",
            "montant_theorique",
            "ecart",
            "statut",
            "statut_libelle",
            "nb_ventes",
        ]
        read_only_fields = fields

    def get_vendeur_nom(self, obj):
        return obj.vendeur.get_full_name() or obj.vendeur.username

    def get_montant_theorique(self, obj):
        return str(montant_theorique(obj))

    def get_ecart(self, obj):
        if obj.montant_final is None:
            return None
        return str(obj.montant_final - montant_theorique(obj))

    def get_nb_ventes(self, obj):
        return obj.ventes.filter(statut=Vente.Statut.VALIDEE).count()


class OuvertureCaisseSerializer(serializers.Serializer):
    montant_initial = serializers.DecimalField(
        max_digits=12, decimal_places=2, min_value=Decimal("0")
    )


class ClotureCaisseSerializer(serializers.Serializer):
    montant_final = serializers.DecimalField(
        max_digits=12, decimal_places=2, min_value=Decimal("0")
    )
