from datetime import timedelta

from django.db.models import Count, F, Q, Sum
from django.http import HttpResponse
from django.template import TemplateDoesNotExist
from django.template.loader import get_template
from django.utils import timezone
from django.views import View
from django.views.decorators.csrf import ensure_csrf_cookie
from django.utils.decorators import method_decorator
from rest_framework import permissions, viewsets
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.response import Response

from .mixins import AuditedModelViewSet
from .models import AuditLog, Department
from .permissions import RBACPermission
from .serializers import AuditLogSerializer, DepartmentSerializer


@method_decorator(ensure_csrf_cookie, name="get")
class SpaView(View):
    """Serves the compiled React app (static/frontend/index.html) for all non-API routes."""

    def get(self, request, *args, **kwargs):
        try:
            template = get_template("index.html")
        except TemplateDoesNotExist:
            return HttpResponse(
                "<h2>Frontend not built</h2><p>Run <code>npm run build</code> in the "
                "<code>frontend</code> folder. The API is available at <a href='/api/docs/'>/api/docs/</a>.</p>",
                status=501,
            )
        return HttpResponse(template.render({}, request))


class DepartmentViewSet(AuditedModelViewSet):
    queryset = Department.objects.all()
    serializer_class = DepartmentSerializer
    rbac_module = "admin"
    # Every signed-in user may read departments (used in dropdowns); changes need admin.users.
    rbac_action_perms = {
        "list": None, "retrieve": None,
        "create": "admin.users", "update": "admin.users",
        "partial_update": "admin.users", "destroy": "admin.users",
    }
    search_fields = ["name", "code"]
    filterset_fields = ["is_active"]


class AuditLogViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = AuditLog.objects.select_related("user")
    serializer_class = AuditLogSerializer
    permission_classes = [RBACPermission]
    rbac_action_perms = {"list": "admin.audit", "retrieve": "admin.audit"}
    search_fields = ["entity", "description", "user__username"]
    filterset_fields = ["action", "module", "entity"]
    ordering_fields = ["timestamp"]


@api_view(["GET"])
def dashboard(request):
    """Aggregated KPIs for every module the current user can view."""
    user = request.user
    data = {"modules": {}}
    today = timezone.now().date()

    if user.has_platform_perm("recruitment.view"):
        from apps.recruitment.models import Application, Interview, JobPosting

        stages = dict(
            Application.objects.values_list("stage").annotate(c=Count("id")).values_list("stage", "c")
        )
        data["modules"]["recruitment"] = {
            "open_jobs": JobPosting.objects.filter(status="open").count(),
            "total_applications": Application.objects.count(),
            "upcoming_interviews": Interview.objects.filter(
                scheduled_at__gte=timezone.now(), result="pending"
            ).count(),
            "hired_last_30_days": Application.objects.filter(
                stage="hired", updated_at__gte=timezone.now() - timedelta(days=30)
            ).count(),
            "pipeline": [
                {"stage": key, "label": label, "count": stages.get(key, 0)}
                for key, label in Application.STAGE_CHOICES
            ],
        }

    if user.has_platform_perm("finance.view"):
        from apps.finance.models import Expense, Invoice

        invoices = list(Invoice.objects.prefetch_related("lines"))
        receivable = sum((i.total for i in invoices if i.status in ("sent", "overdue")), 0)
        revenue = sum((i.total for i in invoices if i.status == "paid"), 0)
        overdue = [i for i in invoices if i.status == "sent" and i.due_date < today] + [
            i for i in invoices if i.status == "overdue"
        ]
        expenses = Expense.objects.filter(status__in=["approved", "paid"]).aggregate(s=Sum("amount"))["s"] or 0
        by_category = (
            Expense.objects.filter(status__in=["approved", "paid"])
            .values("category").annotate(total=Sum("amount")).order_by("-total")
        )
        data["modules"]["finance"] = {
            "revenue": float(revenue),
            "receivable": float(receivable),
            "expenses": float(expenses),
            "net": float(revenue) - float(expenses),
            "overdue_invoices": len(overdue),
            "pending_expenses": Expense.objects.filter(status="pending").count(),
            "expenses_by_category": [
                {"category": r["category"], "total": float(r["total"])} for r in by_category
            ],
        }

    if user.has_platform_perm("erp.view"):
        from apps.erp.models import Product, PurchaseOrder

        products = Product.objects.filter(is_active=True)
        stock_value = sum(float(p.unit_cost) * p.stock_qty for p in products)
        data["modules"]["erp"] = {
            "products": products.count(),
            "low_stock": products.filter(stock_qty__lte=F("reorder_level")).count(),
            "stock_value": stock_value,
            "open_purchase_orders": PurchaseOrder.objects.filter(
                Q(status="draft") | Q(status="ordered")
            ).count(),
            "low_stock_items": [
                {"sku": p.sku, "name": p.name, "stock_qty": p.stock_qty, "reorder_level": p.reorder_level}
                for p in products.filter(stock_qty__lte=F("reorder_level"))[:10]
            ],
        }

    if user.has_platform_perm("admin.audit"):
        data["recent_activity"] = AuditLogSerializer(
            AuditLog.objects.select_related("user")[:10], many=True
        ).data

    return Response(data)


@api_view(["GET"])
@permission_classes([permissions.AllowAny])
@authentication_classes([])
def health(request):
    return Response({"status": "ok"})
