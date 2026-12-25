from decimal import Decimal

from django.db import transaction
from django.db.models import Sum
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from inventory.models import MouvementStock
from inventory.services import enregistrer_mouvement

from .models import LigneVente, Paiement, SessionCaisse, Vente


def session_ouverte(utilisateur):
    return SessionCaisse.objects.filter(
        vendeur=utilisateur, statut=SessionCaisse.Statut.OUVERTE
    ).first()


def ouvrir_caisse(*, utilisateur, montant_initial):
    with transaction.atomic():
        if SessionCaisse.objects.select_for_update().filter(
            vendeur=utilisateur, statut=SessionCaisse.Statut.OUVERTE
        ).exists():
            raise ValidationError(
                {"detail": "Vous avez déjà une session de caisse ouverte."}
            )
        return SessionCaisse.objects.create(
            vendeur=utilisateur, montant_initial=montant_initial
        )


def montant_theorique(session):
    total_ventes = session.ventes.filter(
        statut=Vente.Statut.VALIDEE
    ).aggregate(total=Sum("total"))["total"] or Decimal("0")
    return session.montant_initial + total_ventes


def cloturer_caisse(*, session, montant_final):
    with transaction.atomic():
        session = SessionCaisse.objects.select_for_update().get(pk=session.pk)
        if session.statut != SessionCaisse.Statut.OUVERTE:
            raise ValidationError({"detail": "Cette caisse est déjà clôturée."})
        session.montant_final = montant_final
        session.date_cloture = timezone.now()
        session.statut = SessionCaisse.Statut.CLOTUREE
        session.save(
            update_fields=[
                "montant_final",
                "date_cloture",
                "statut",
                "updated_at",
            ]
        )
        return session


def creer_vente(*, utilisateur, lignes):
    """Crée un ticket de vente en cours (aucune modification de stock)."""
    if not lignes:
        raise ValidationError({"lignes": "La vente doit contenir au moins une ligne."})

    produit_ids = [ligne["produit"].pk for ligne in lignes]
    if len(produit_ids) != len(set(produit_ids)):
        raise ValidationError(
            {"lignes": "Un produit ne peut apparaître qu'une fois dans la vente."}
        )

    with transaction.atomic():
        vente = Vente.objects.create(utilisateur=utilisateur)
        total = Decimal("0")
        for ligne in lignes:
            produit = ligne["produit"]
            quantite = ligne["quantite"]
            if quantite <= 0:
                raise ValidationError(
                    {"lignes": "La quantité doit être supérieure à 0."}
                )
            LigneVente.objects.create(
                vente=vente,
                produit=produit,
                quantite=quantite,
                prix_unitaire=produit.prix,
            )
            total += produit.prix * quantite
        vente.total = total
        vente.save(update_fields=["total", "updated_at"])
        return vente


def valider_vente(*, vente, utilisateur, mode_paiement, montant_paye):
    """
    Valide une vente : contrôle du stock, sortie de stock, mouvement tracé,
    paiement et statut. Toute l'opération est atomique.
    """
    with transaction.atomic():
        vente = Vente.objects.select_for_update().get(pk=vente.pk)
        if vente.statut != Vente.Statut.EN_COURS:
            raise ValidationError(
                {"detail": "Cette vente a déjà été validée ou annulée."}
            )

        lignes = list(vente.lignes.select_related("produit"))
        if not lignes:
            raise ValidationError(
                {"detail": "Impossible de valider une vente sans ligne."}
            )

        session = session_ouverte(utilisateur)
        if utilisateur.role == "VENDEUR" and session is None:
            raise ValidationError(
                {"detail": "Ouvrez une session de caisse avant d'effectuer une vente."}
            )

        total = sum(
            (ligne.prix_unitaire * ligne.quantite for ligne in lignes),
            Decimal("0"),
        )
        if montant_paye < total:
            raise ValidationError(
                {"montant_paye": "Le montant payé est insuffisant."}
            )

        for ligne in lignes:
            enregistrer_mouvement(
                produit=ligne.produit,
                utilisateur=utilisateur,
                type_mouvement=MouvementStock.TypeMouvement.SORTIE,
                quantite=ligne.quantite,
                motif=f"Vente #{vente.pk}",
            )

        Paiement.objects.create(
            vente=vente,
            montant=montant_paye,
            mode_paiement=mode_paiement,
        )
        vente.total = total
        vente.session_caisse = session
        vente.statut = Vente.Statut.VALIDEE
        vente.save(
            update_fields=["total", "session_caisse", "statut", "updated_at"]
        )
        return vente


def annuler_vente(*, vente, utilisateur):
    """Annule une vente ; restaure le stock si elle était validée."""
    with transaction.atomic():
        vente = Vente.objects.select_for_update().get(pk=vente.pk)
        if vente.statut == Vente.Statut.ANNULEE:
            raise ValidationError({"detail": "Cette vente est déjà annulée."})

        if vente.statut == Vente.Statut.VALIDEE:
            for ligne in vente.lignes.select_related("produit"):
                enregistrer_mouvement(
                    produit=ligne.produit,
                    utilisateur=utilisateur,
                    type_mouvement=MouvementStock.TypeMouvement.ENTREE,
                    quantite=ligne.quantite,
                    motif=f"Annulation vente #{vente.pk}",
                )

        vente.statut = Vente.Statut.ANNULEE
        vente.save(update_fields=["statut", "updated_at"])
        return vente
