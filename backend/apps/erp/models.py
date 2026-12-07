from decimal import Decimal

from django.core.validators import MinValueValidator
from django.db import models
from django.utils import timezone

from apps.core.models import TimeStampedModel

MONEY = dict(max_digits=14, decimal_places=2)
POSITIVE = [MinValueValidator(Decimal("0"))]


class Vendor(TimeStampedModel):
    name = models.CharField(max_length=160, unique=True)
    contact_name = models.CharField(max_length=120, blank=True)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=30, blank=True)
    address = models.TextField(blank=True)
    payment_terms_days = models.PositiveIntegerField(default=30)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Product(TimeStampedModel):
    UNIT_CHOICES = [("pcs", "Pieces"), ("box", "Box"), ("kg", "Kilogram"), ("l", "Litre"), ("hr", "Hour")]

    sku = models.CharField(max_length=40, unique=True)
    name = models.CharField(max_length=160)
    category = models.CharField(max_length=80, blank=True)
    unit = models.CharField(max_length=10, choices=UNIT_CHOICES, default="pcs")
    unit_cost = models.DecimalField(**MONEY, default=0, validators=POSITIVE)
    unit_price = models.DecimalField(**MONEY, default=0, validators=POSITIVE)
    stock_qty = models.IntegerField(default=0, editable=False)
    reorder_level = models.PositiveIntegerField(default=0)
    preferred_vendor = models.ForeignKey(Vendor, null=True, blank=True, on_delete=models.SET_NULL)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["sku"]

    def __str__(self):
        return f"{self.sku} · {self.name}"


class StockMovement(TimeStampedModel):
    TYPE_CHOICES = [("in", "Stock in"), ("out", "Stock out"), ("adjust", "Adjustment")]

    product = models.ForeignKey(Product, on_delete=models.PROTECT, related_name="movements")
    movement_type = models.CharField(max_length=10, choices=TYPE_CHOICES)
    quantity = models.IntegerField(help_text="Positive for in/out; signed for adjustments")
    reference = models.CharField(max_length=60, blank=True)
    note = models.CharField(max_length=255, blank=True)

    class Meta:
        ordering = ["-created_at"]

    @property
    def delta(self):
        if self.movement_type == "in":
            return abs(self.quantity)
        if self.movement_type == "out":
            return -abs(self.quantity)
        return self.quantity


class PurchaseOrder(TimeStampedModel):
    STATUS_CHOICES = [
        ("draft", "Draft"), ("ordered", "Ordered"), ("received", "Received"), ("cancelled", "Cancelled"),
    ]
    number = models.CharField(max_length=30, unique=True, blank=True)
    vendor = models.ForeignKey(Vendor, on_delete=models.PROTECT, related_name="purchase_orders")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="draft")
    order_date = models.DateField(default=timezone.localdate)
    expected_date = models.DateField(null=True, blank=True)
    received_date = models.DateField(null=True, blank=True)
    notes = models.TextField(blank=True)

    class Meta:
        ordering = ["-order_date", "-id"]

    def save(self, *args, **kwargs):
        if not self.number:
            prefix = f"PO-{(self.order_date or timezone.localdate()).year}-"
            last = (
                PurchaseOrder.objects.filter(number__startswith=prefix)
                .order_by("-number").values_list("number", flat=True).first()
            )
            seq = int(last.rsplit("-", 1)[1]) + 1 if last else 1
            self.number = f"{prefix}{seq:04d}"
        super().save(*args, **kwargs)

    @property
    def total(self):
        return sum((line.amount for line in self.lines.all()), Decimal("0"))

    def __str__(self):
        return self.number


class PurchaseOrderLine(models.Model):
    order = models.ForeignKey(PurchaseOrder, on_delete=models.CASCADE, related_name="lines")
    product = models.ForeignKey(Product, on_delete=models.PROTECT)
    quantity = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    unit_cost = models.DecimalField(**MONEY, validators=POSITIVE)

    @property
    def amount(self):
        return self.unit_cost * self.quantity
