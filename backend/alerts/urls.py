from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import AlerteViewSet, AssistantView

router = DefaultRouter()
router.register("alertes", AlerteViewSet, basename="alertes")

urlpatterns = [
    path("assistant/", AssistantView.as_view(), name="assistant"),
    path("", include(router.urls)),
]
