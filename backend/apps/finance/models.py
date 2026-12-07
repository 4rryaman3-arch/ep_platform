from decimal import Decimal

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.utils import timezone

from apps.core.models import TimeStampedModel

MONEY = dict(max_digits=14, decimal_places=2)
POSITIVE = [MinValueValidator(Decimal("0"))]


class Account(TimeStampedModel):
    """Chart of accounts entry."""

    TYPE_CHOICES = [
        ("asset", "Asset"), ("liability", "Liability"), ("equity", "Equity"),
        ("income", "Income"), ("expense", "Expense"),
    ]
    code = models.CharField(max_length=20, unique=True)
    name = models.CharField(max_length=120)
    account_type = models.CharField(max_length=20, choices=TYPE_CHOICES)
    description = models.CharField(max_length=255, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["code"]

    def __str__(self):
        return f"{self.code} · {self.name}"


class Transaction(TimeStampedModel):
    """A single ledger posting against an account."""

    ENTRY_CHOICES = [("debit", "Debit"), ("credit", "Credit")]
    date = models.DateField(default=timezone.localdate)
    account = models.ForeignKey(Account, on_delete=models.PROTECT, related_name="transactions")
    entry_type = models.CharField(max_length=10, choices=ENTRY_CHOICES)
    amount = models.DecimalField(**MONEY, validators=POSITIVE)
    reference = models.CharField(max_length=60, blank=True)
    description = models.CharField(max_length=255, blank=True)

    class Meta:
        ordering = ["-date", "-id"]

    def __str__(self):
        return f"{self.date} {self.entry_type} {self.amount} {self.account.code}"


class Invoice(TimeStampedModel):
    STATUS_CHOICES = [
        ("draft", "Draft"), ("sent", "Sent"), ("paid", "Paid"),
        ("overdue", "Overdue"), ("cancelled", "Cancelled"),
    ]
    number = models.CharField(max_length=30, unique=True, blank=True)
    customer_name = models.CharField(max_length=160)
    customer_email = models.EmailField(blank=True)
    issue_date = models.DateField(default=timezone.localdate)
    due_date = models.DateField()
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="draft")
    tax_rate = models.DecimalField(max_digits=5, decimal_places=2, default=0, validators=POSITIVE)
    paid_date = models.DateField(null=True, blank=True)
    notes = models.TextField(blank=True)

    class Meta:
        ordering = ["-issue_date", "-id"]

    def save(self, *args, **kwargs):
        if not self.number:
            year = (self.issue_date or timezone.localdate()).year
            prefix = f"INV-{year}-"
            last = (
                Invoice.objects.filter(number__startswith=prefix).order_by("-number").values_list("number", flat=True).first()
            )
            seq = int(last.rsplit("-", 1)[1]) + 1 if last else 1
            self.number = f"{prefix}{seq:04d}"
        super().save(*args, **kwargs)

    @property
    def subtotal(self):
        return sum((line.amount for line in self.lines.all()), Decimal("0"))

    @property
    def tax_amount(self):
        return (self.subtotal * self.tax_rate / Decimal("100")).quantize(Decimal("0.01"))

    @property
    def total(self):
        return self.subtotal + self.tax_amount

    def __str__(self):
        return self.number


class InvoiceLine(models.Model):
    invoice = models.ForeignKey(Invoice, on_delete=models.CASCADE, related_name="lines")
    description = models.CharField(max_length=255)
    quantity = models.DecimalField(max_digits=10, decimal_places=2, default=1, validators=POSITIVE)
    unit_price = models.DecimalField(**MONEY, validators=POSITIVE)

    @property
    def amount(self):
        return (self.quantity * self.unit_price).quantize(Decimal("0.01"))


class Expense(TimeStampedModel):
    CATEGORY_CHOICES = [
        ("travel", "Travel"), ("meals", "Meals"), ("software", "Software"), ("office", "Office supplies"),
        ("utilities", "Utilities"), ("marketing", "Marketing"), ("payroll", "Payroll"),
        ("rent", "Rent"), ("other", "Other"),
    ]
    STATUS_CHOICES = [("pending", "Pending"), ("approved", "Approved"), ("rejected", "Rejected"), ("paid", "Paid")]

    date = models.DateField(default=timezone.localdate)
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES)
    payee = models.CharField(max_length=160)
    amount = models.DecimalField(**MONEY, validators=POSITIVE)
    description = models.CharField(max_length=255, blank=True)
    department = models.ForeignKey("core.Department", null=True, blank=True, on_delete=models.SET_NULL)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="pending")
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="reviewed_expenses"
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    review_note = models.CharField(max_length=255, blank=True)

    class Meta:
        ordering = ["-date", "-id"]

    def __str__(self):
        return f"{self.payee} {self.amount}"
