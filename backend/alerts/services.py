from catalog.models import Produit

from .models import Alerte


def generer_alertes_stock(produit):
    """
    Crée une alerte si le stock du produit atteint son seuil ou est nul.
    Évite les doublons : une seule alerte non résolue par type et produit.
    """
    if produit.quantite_stock == 0:
        type_alerte = Alerte.TypeAlerte.RUPTURE_STOCK
        niveau = Alerte.Niveau.CRITIQUE
        message = f"Rupture de stock pour « {produit.nom} »."
    elif produit.quantite_stock <= produit.seuil_alerte:
        type_alerte = Alerte.TypeAlerte.STOCK_FAIBLE
        niveau = Alerte.Niveau.AVERTISSEMENT
        message = (
            f"Stock faible pour « {produit.nom} » : "
            f"{produit.quantite_stock} restant(s), seuil {produit.seuil_alerte}."
        )
    else:
        return None

    if Alerte.objects.filter(
        produit=produit, type_alerte=type_alerte, resolue=False
    ).exists():
        return None

    return Alerte.objects.create(
        produit=produit,
        type_alerte=type_alerte,
        niveau=niveau,
        message=message,
    )


def generer_toutes_alertes():
    """Parcourt les produits actifs et génère les alertes manquantes."""
    produits = Produit.objects.filter(actif=True)
    return [alerte for produit in produits if (alerte := generer_alertes_stock(produit))]
