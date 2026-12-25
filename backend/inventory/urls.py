from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    DemandeReassortViewSet,
    InventaireSessionViewSet,
    MouvementStockViewSet,
)

router = DefaultRouter()
router.register("mouvements", MouvementStockViewSet, basename="mouvements")
router.register("inventaires", InventaireSessionViewSet, basename="inventaires")
router.register("demandes", DemandeReassortViewSet, basename="demandes")

urlpatterns = [
    path("", include(router.urls)),
]
