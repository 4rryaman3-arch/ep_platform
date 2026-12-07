from django.db import transaction
from django.db.models import F
from django.utils import timezone
from rest_framework import serializers
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.core.mixins import AuditedModelViewSet, write_audit

from .models import Product, PurchaseOrder, StockMovement, Vendor
from .serializers import (
    ProductSerializer,
    PurchaseOrderSerializer,
    StockMovementSerializer,
    VendorSerializer,
)


def apply_movement(movement):
    Product.objects.filter(pk=movement.product_id).update(stock_qty=F("stock_qty") + movement.delta)


class VendorViewSet(AuditedModelViewSet):
    queryset = Vendor.objects.all()
    serializer_class = VendorSerializer
    rbac_module = "erp"
    search_fields = ["name", "contact_name", "email"]
    filterset_fields = ["is_active"]
    ordering_fields = ["name"]


class ProductViewSet(AuditedModelViewSet):
    queryset = Product.objects.select_related("preferred_vendor")
    serializer_class = ProductSerializer
    rbac_module = "erp"
    search_fields = ["sku", "name", "category"]
    filterset_fields = ["category", "is_active", "preferred_vendor"]
    ordering_fields = ["sku", "name", "stock_qty", "unit_price"]

    def get_queryset(self):
        qs = super().get_queryset()
        if self.request.query_params.get("low_stock") in ("1", "true"):
            qs = qs.filter(stock_qty__lte=F("reorder_level"))
        return qs


class StockMovementViewSet(AuditedModelViewSet):
    """Stock movements form an immutable ledger: create and read only."""

    queryset = StockMovement.objects.select_related("product", "created_by")
    serializer_class = StockMovementSerializer
    rbac_module = "erp"
    http_method_names = ["get", "post", "head", "options"]
    search_fields = ["product__sku", "product__name", "reference", "note"]
    filterset_fields = ["movement_type", "product"]
    ordering_fields = ["created_at"]

    @transaction.atomic
    def perform_create(self, serializer):
        super().perform_create(serializer)
        apply_movement(serializer.instance)


class PurchaseOrderViewSet(AuditedModelViewSet):
    queryset = PurchaseOrder.objects.select_related("vendor").prefetch_related("lines__product")
    serializer_class = PurchaseOrderSerializer
    rbac_module = "erp"
    search_fields = ["number", "vendor__name"]
    filterset_fields = ["status", "vendor"]
    ordering_fields = ["order_date", "number"]

    def perform_destroy(self, instance):
        if instance.status == "received":
            raise serializers.ValidationError("Received purchase orders cannot be deleted.")
        super().perform_destroy(instance)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def receive(self, request, pk=None):
        """Receive all goods on the PO: posts stock-in movements and updates costs."""
        order = self.get_object()
        if order.status not in ("draft", "ordered"):
            raise serializers.ValidationError(f"Cannot receive a {order.status} purchase order.")
        for line in order.lines.select_related("product"):
            movement = StockMovement.objects.create(
                product=line.product, movement_type="in", quantity=line.quantity,
                reference=order.number, note=f"Received from {order.vendor.name}", created_by=request.user,
            )
            apply_movement(movement)
            Product.objects.filter(pk=line.product_id).update(unit_cost=line.unit_cost)
        order.status = "received"
        order.received_date = timezone.localdate()
        order.save()
        write_audit(request, "action", order, "erp", description=f"{order.number} received")
        return Response(self.get_serializer(order).data)

    @action(detail=True, methods=["post"], url_path="set-status")
    def set_status(self, request, pk=None):
        order = self.get_object()
        new_status = request.data.get("status")
        allowed = {"draft": ["ordered", "cancelled"], "ordered": ["cancelled", "draft"]}
        if new_status not in allowed.get(order.status, []):
            raise serializers.ValidationError({"status": f"Cannot move from {order.status} to {new_status}."})
        order.status = new_status
        order.save()
        write_audit(request, "action", order, "erp", description=f"{order.number} → {new_status}")
        return Response(self.get_serializer(order).data)
