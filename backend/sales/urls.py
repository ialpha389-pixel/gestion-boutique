from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import PaiementViewSet, SessionCaisseViewSet, VenteViewSet

router = DefaultRouter()
router.register("ventes", VenteViewSet, basename="ventes")
router.register("paiements", PaiementViewSet, basename="paiements")
router.register("caisses", SessionCaisseViewSet, basename="caisses")

urlpatterns = [
    path("", include(router.urls)),
]
