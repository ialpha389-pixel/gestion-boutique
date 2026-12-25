import logging
from decimal import Decimal

from django.conf import settings
from django.db.models import DecimalField, F, Sum

from catalog.models import Produit

logger = logging.getLogger(__name__)


class GeminiIndisponible(Exception):
    """Erreur lisible lorsque l'assistant IA ne peut pas répondre."""


def construire_contexte_gestion():
    """Résume les données utiles de la boutique pour Gemini (sans données sensibles)."""
    from sales.models import LigneVente, Vente

    produits = Produit.objects.filter(actif=True)
    ruptures = list(produits.filter(quantite_stock=0).values_list("nom", flat=True))
    faibles = list(
        produits.filter(
            quantite_stock__gt=0, quantite_stock__lte=F("seuil_alerte")
        ).values_list("nom", "quantite_stock", "seuil_alerte")
    )
    valeur_stock = produits.aggregate(
        valeur=Sum(
            F("prix") * F("quantite_stock"),
            output_field=DecimalField(max_digits=14, decimal_places=2),
        )
    )["valeur"] or Decimal("0")

    top_produits = list(
        LigneVente.objects.filter(vente__statut=Vente.Statut.VALIDEE)
        .values("produit__nom")
        .annotate(quantite_vendue=Sum("quantite"))
        .order_by("-quantite_vendue")[:5]
    )

    lignes = [
        f"Nombre de produits actifs : {produits.count()}",
        f"Valeur totale du stock : {valeur_stock} FC",
        f"Produits en rupture : {', '.join(ruptures) or 'aucun'}",
        "Produits proches du seuil : "
        + (
            ", ".join(
                f"{nom} ({stock} restants, seuil {seuil})"
                for nom, stock, seuil in faibles
            )
            or "aucun"
        ),
        "Meilleures ventes : "
        + (
            ", ".join(
                f"{p['produit__nom']} ({p['quantite_vendue']} vendus)"
                for p in top_produits
            )
            or "aucune vente"
        ),
    ]
    return "\n".join(lignes)


def interroger_assistant(question):
    """Envoie la question à Gemini avec un contexte limité aux données de gestion."""
    if not settings.GEMINI_API_KEY:
        raise GeminiIndisponible(
            "L'assistant IA n'est pas configuré : la clé GEMINI_API_KEY est absente."
        )

    contexte = construire_contexte_gestion()
    prompt = (
        "Tu es un assistant de gestion de boutique. Réponds en français, de façon "
        "concise et concrète. Tu peux conseiller, mais tu ne modifies jamais les "
        "données : les opérations sont réalisées par l'application.\n\n"
        f"Données actuelles de la boutique :\n{contexte}\n\n"
        f"Question : {question}"
    )

    try:
        from google import genai

        client = genai.Client(api_key=settings.GEMINI_API_KEY)
        response = client.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=prompt,
        )
        texte = getattr(response, "text", None)
        if not texte:
            raise GeminiIndisponible("L'assistant IA n'a renvoyé aucune réponse.")
        return texte
    except GeminiIndisponible:
        raise
    except Exception:
        logger.exception("Erreur lors de l'appel à Gemini")
        raise GeminiIndisponible(
            "L'assistant IA est momentanément indisponible. Réessayez plus tard."
        ) from None
