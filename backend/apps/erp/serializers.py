from django.db import transaction
from rest_framework import serializers

from .models import Product, PurchaseOrder, PurchaseOrderLine, StockMovement, Vendor


class VendorSerializer(serializers.ModelSerializer):
    class Meta:
        model = Vendor
        fields = "__all__"
        read_only_fields = ["created_by", "created_at", "updated_at"]


class ProductSerializer(serializers.ModelSerializer):
    preferred_vendor_name = serializers.CharField(source="preferred_vendor.name", default=None, read_only=True)
    low_stock = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = "__all__"
        read_only_fields = ["created_by", "created_at", "updated_at", "stock_qty"]

    def get_low_stock(self, obj) -> bool:
        return obj.stock_qty <= obj.reorder_level


class StockMovementSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.__str__", read_only=True)
    created_by_name = serializers.CharField(source="created_by.username", default=None, read_only=True)

    class Meta:
        model = StockMovement
        fields = "__all__"
        read_only_fields = ["created_by", "created_at", "updated_at"]

    def validate(self, attrs):
        qty = attrs["quantity"]
        if attrs["movement_type"] in ("in", "out") and qty <= 0:
            raise serializers.ValidationError({"quantity": "Quantity must be positive."})
        if qty == 0:
            raise serializers.ValidationError({"quantity": "Quantity cannot be zero."})
        movement = StockMovement(**attrs)
        if attrs["product"].stock_qty + movement.delta < 0:
            raise serializers.ValidationError({"quantity": "Insufficient stock for this movement."})
        return attrs


class PurchaseOrderLineSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.__str__", read_only=True)
    amount = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True)

    class Meta:
        model = PurchaseOrderLine
        fields = ["id", "product", "product_name", "quantity", "unit_cost", "amount"]


class PurchaseOrderSerializer(serializers.ModelSerializer):
    lines = PurchaseOrderLineSerializer(many=True)
    vendor_name = serializers.CharField(source="vendor.name", read_only=True)
    total = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True)

    class Meta:
        model = PurchaseOrder
        fields = "__all__"
        read_only_fields = ["created_by", "created_at", "updated_at", "received_date"]
        extra_kwargs = {"number": {"required": False}}

    def validate(self, attrs):
        if self.instance is None and not attrs.get("lines"):
            raise serializers.ValidationError({"lines": "At least one line is required."})
        if self.instance and self.instance.status in ("received", "cancelled"):
            raise serializers.ValidationError(f"A {self.instance.status} purchase order cannot be edited.")
        if attrs.get("status") == "received":
            raise serializers.ValidationError({"status": "Use the receive action to receive goods."})
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        lines = validated_data.pop("lines", [])
        order = PurchaseOrder.objects.create(**validated_data)
        for line in lines:
            PurchaseOrderLine.objects.create(order=order, **line)
        return order

    @transaction.atomic
    def update(self, instance, validated_data):
        lines = validated_data.pop("lines", None)
        for key, value in validated_data.items():
            setattr(instance, key, value)
        instance.save()
        if lines is not None:
            instance.lines.all().delete()
            for line in lines:
                PurchaseOrderLine.objects.create(order=instance, **line)
        return instance
