from decimal import Decimal

from django.db import transaction
from rest_framework import serializers

from .models import Account, Expense, Invoice, InvoiceLine, Transaction


class AccountSerializer(serializers.ModelSerializer):
    balance = serializers.SerializerMethodField()

    class Meta:
        model = Account
        fields = "__all__"
        read_only_fields = ["created_by", "created_at", "updated_at"]

    def get_balance(self, obj) -> str:
        debit = getattr(obj, "total_debit", None) or Decimal("0")
        credit = getattr(obj, "total_credit", None) or Decimal("0")
        # Assets and expenses carry a debit balance; everything else a credit balance.
        bal = debit - credit if obj.account_type in ("asset", "expense") else credit - debit
        return str(bal)


class TransactionSerializer(serializers.ModelSerializer):
    account_name = serializers.CharField(source="account.__str__", read_only=True)

    class Meta:
        model = Transaction
        fields = "__all__"
        read_only_fields = ["created_by", "created_at", "updated_at"]


class InvoiceLineSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(required=False)
    amount = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True)

    class Meta:
        model = InvoiceLine
        fields = ["id", "description", "quantity", "unit_price", "amount"]


class InvoiceSerializer(serializers.ModelSerializer):
    lines = InvoiceLineSerializer(many=True)
    subtotal = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True)
    tax_amount = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True)
    total = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True)

    class Meta:
        model = Invoice
        fields = "__all__"
        read_only_fields = ["created_by", "created_at", "updated_at"]
        extra_kwargs = {"number": {"required": False}}

    def validate(self, attrs):
        issue = attrs.get("issue_date", getattr(self.instance, "issue_date", None))
        due = attrs.get("due_date", getattr(self.instance, "due_date", None))
        if issue and due and due < issue:
            raise serializers.ValidationError({"due_date": "Due date cannot be before issue date."})
        if self.instance is None and not attrs.get("lines"):
            raise serializers.ValidationError({"lines": "At least one line item is required."})
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        lines = validated_data.pop("lines", [])
        invoice = Invoice.objects.create(**validated_data)
        for line in lines:
            line.pop("id", None)
            InvoiceLine.objects.create(invoice=invoice, **line)
        return invoice

    @transaction.atomic
    def update(self, instance, validated_data):
        lines = validated_data.pop("lines", None)
        for key, value in validated_data.items():
            setattr(instance, key, value)
        instance.save()
        if lines is not None:
            instance.lines.all().delete()
            for line in lines:
                line.pop("id", None)
                InvoiceLine.objects.create(invoice=instance, **line)
        return instance


class ExpenseSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source="department.name", default=None, read_only=True)
    submitted_by = serializers.CharField(source="created_by.username", default=None, read_only=True)
    reviewed_by_name = serializers.CharField(source="reviewed_by.username", default=None, read_only=True)

    class Meta:
        model = Expense
        fields = "__all__"
        read_only_fields = [
            "created_by", "created_at", "updated_at", "status", "reviewed_by", "reviewed_at", "review_note",
        ]
