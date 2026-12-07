from django.urls import path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("departments", views.DepartmentViewSet)
router.register("audit-logs", views.AuditLogViewSet)

urlpatterns = [
    path("dashboard/", views.dashboard, name="dashboard"),
    path("health/", views.health, name="health"),
] + router.urls
