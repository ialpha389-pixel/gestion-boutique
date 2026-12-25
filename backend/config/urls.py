"""
Routage principal de l'API GestionBoutique.

Toutes les routes REST sont préfixées par /api/v1/.
Chaque application expose ses routes dans son propre fichier urls.py.
"""

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    # API REST
    path("api/v1/", include("core.urls")),
    path("api/v1/accounts/", include("accounts.urls")),
    path("api/v1/catalog/", include("catalog.urls")),
    path("api/v1/inventory/", include("inventory.urls")),
    path("api/v1/sales/", include("sales.urls")),
    path("api/v1/alerts/", include("alerts.urls")),
]

# En développement, Django sert les images produits.
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
