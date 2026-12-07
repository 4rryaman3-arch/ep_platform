from django.contrib import admin
from django.urls import include, path, re_path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

from apps.core.views import SpaView

api_patterns = [
    path("auth/", include("apps.accounts.urls")),
    path("core/", include("apps.core.urls")),
    path("recruitment/", include("apps.recruitment.urls")),
    path("finance/", include("apps.finance.urls")),
    path("erp/", include("apps.erp.urls")),
    path("schema/", SpectacularAPIView.as_view(), name="schema"),
    path("docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="docs"),
]

urlpatterns = [
    path("django-admin/", admin.site.urls),
    path("api/", include(api_patterns)),
    # Everything else is handled by the React single page app.
    re_path(r"^(?!api/|django-admin/|static/).*$", SpaView.as_view(), name="spa"),
]
