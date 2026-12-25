from django.urls import path

from .views import DashboardAdminView, DashboardVendeurView, health

urlpatterns = [
    path("health/", health, name="health"),
    path("dashboard/admin/", DashboardAdminView.as_view(), name="dashboard-admin"),
    path(
        "dashboard/vendeur/",
        DashboardVendeurView.as_view(),
        name="dashboard-vendeur",
    ),
]
