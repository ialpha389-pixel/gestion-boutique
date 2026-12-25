from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import CategorieViewSet, FournisseurViewSet, ProduitViewSet

router = DefaultRouter()
router.register("categories", CategorieViewSet, basename="categories")
router.register("fournisseurs", FournisseurViewSet, basename="fournisseurs")
router.register("produits", ProduitViewSet, basename="produits")

urlpatterns = [
    path("", include(router.urls)),
]
