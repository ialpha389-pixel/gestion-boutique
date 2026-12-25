from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from alerts.services import generer_alertes_stock
from catalog.models import Produit

from .models import (
    DemandeReassort,
    InventaireSession,
    LigneInventaire,
    MouvementStock,
)


def enregistrer_mouvement(
    *, produit, utilisateur, type_mouvement, quantite, motif=""
):
    """
    Applique un mouvement de stock de façon atomique et traçable.

    - ENTREE : la quantité est ajoutée au stock.
    - SORTIE : la quantité est retirée (stock insuffisant refusé).
    - AJUSTEMENT : la quantité reçue devient le nouveau stock.

    Le champ `quantite` du MouvementStock contient la variation signée.
    """
    if type_mouvement != MouvementStock.TypeMouvement.AJUSTEMENT and quantite <= 0:
        raise ValidationError({"quantite": "La quantité doit être supérieure à 0."})
    if type_mouvement == MouvementStock.TypeMouvement.AJUSTEMENT and quantite < 0:
        raise ValidationError({"quantite": "La quantité ne peut pas être négative."})

    with transaction.atomic():
        produit = Produit.objects.select_for_update().get(pk=produit.pk)
        ancienne_quantite = produit.quantite_stock

        if type_mouvement == MouvementStock.TypeMouvement.ENTREE:
            variation = quantite
        elif type_mouvement == MouvementStock.TypeMouvement.SORTIE:
            if quantite > ancienne_quantite:
                raise ValidationError(
                    {
                        "quantite": (
                            f"Stock insuffisant pour « {produit.nom} » : "
                            f"{ancienne_quantite} disponible(s)."
                        )
                    }
                )
            variation = -quantite
        else:
            if quantite == ancienne_quantite:
                raise ValidationError(
                    {"quantite": "Le stock est déjà à cette quantité."}
                )
            variation = quantite - ancienne_quantite
            motif = (
                f"{motif} (ancienne quantité : {ancienne_quantite}, "
                f"nouvelle : {quantite})"
            ).strip()

        nouvelle_quantite = ancienne_quantite + variation
        if nouvelle_quantite < 0:
            raise ValidationError(
                {"quantite": "Le stock ne peut pas devenir négatif."}
            )

        produit.quantite_stock = nouvelle_quantite
        produit.save(update_fields=["quantite_stock", "updated_at"])

        mouvement = MouvementStock.objects.create(
            produit=produit,
            utilisateur=utilisateur,
            type_mouvement=type_mouvement,
            quantite=variation,
            motif=motif,
        )
        generer_alertes_stock(produit)
        return mouvement


def demarrer_session(*, utilisateur, produit_ids=None, commentaire=""):
    """Ouvre une session d'inventaire avec les produits à compter."""
    with transaction.atomic():
        if InventaireSession.objects.filter(
            utilisateur=utilisateur, cloturee=False
        ).exists():
            raise ValidationError(
                {"detail": "Vous avez déjà une session d'inventaire en cours."}
            )

        produits = Produit.objects.filter(actif=True)
        if produit_ids:
            produits = produits.filter(pk__in=produit_ids)
        produits = list(produits)
        if not produits:
            raise ValidationError(
                {"produits": "Aucun produit actif à inventorier."}
            )

        session = InventaireSession.objects.create(
            utilisateur=utilisateur, commentaire=commentaire
        )
        session.produits.set(produits)
        LigneInventaire.objects.bulk_create(
            [
                LigneInventaire(
                    session=session,
                    produit=produit,
                    quantite_theorique=produit.quantite_stock,
                )
                for produit in produits
            ]
        )
        return session


def enregistrer_comptage(session, produit_id, quantite_physique):
    """Enregistre la quantité physique comptée pour un produit."""
    if session.cloturee:
        raise ValidationError(
            {"detail": "Cette session d'inventaire est clôturée."}
        )
    if quantite_physique < 0:
        raise ValidationError(
            {"quantite_physique": "La quantité ne peut pas être négative."}
        )
    try:
        ligne = session.lignes.get(produit_id=produit_id)
    except LigneInventaire.DoesNotExist:
        raise ValidationError(
            {"produit": "Ce produit ne fait pas partie de l'inventaire."}
        )
    ligne.quantite_physique = quantite_physique
    ligne.save(update_fields=["quantite_physique"])
    return ligne


def cloturer_session(session, utilisateur):
    """Clôture l'inventaire et ajuste le stock selon les écarts constatés."""
    with transaction.atomic():
        session = InventaireSession.objects.select_for_update().get(pk=session.pk)
        if session.cloturee:
            raise ValidationError(
                {"detail": "Cette session d'inventaire est déjà clôturée."}
            )

        lignes = list(session.lignes.select_related("produit"))
        non_comptees = [ligne.produit.nom for ligne in lignes if ligne.quantite_physique is None]
        if non_comptees:
            raise ValidationError(
                {
                    "detail": (
                        "Tous les produits doivent être comptés avant la clôture : "
                        + ", ".join(non_comptees)
                    )
                }
            )

        for ligne in lignes:
            if ligne.ecart:
                enregistrer_mouvement(
                    produit=ligne.produit,
                    utilisateur=utilisateur,
                    type_mouvement=MouvementStock.TypeMouvement.AJUSTEMENT,
                    quantite=ligne.quantite_physique,
                    motif=f"Inventaire #{session.pk}",
                )

        session.cloturee = True
        session.date_fin = timezone.now()
        session.save(update_fields=["cloturee", "date_fin", "updated_at"])
        return session


def decider_demande(demande, statut):
    """Valide ou refuse une demande de réassort (sans toucher au stock)."""
    if demande.statut != DemandeReassort.Statut.EN_ATTENTE:
        raise ValidationError({"detail": "Cette demande a déjà été traitée."})
    demande.statut = statut
    demande.save(update_fields=["statut", "updated_at"])
    return demande
