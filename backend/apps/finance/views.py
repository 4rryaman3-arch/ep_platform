from django.db.models import Q, Sum
from django.utils import timezone
from rest_framework import serializers
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.core.mixins import AuditedModelViewSet, write_audit

from .models import Account, Expense, Invoice, Transaction
from .serializers import AccountSerializer, ExpenseSerializer, InvoiceSerializer, TransactionSerializer


class AccountViewSet(AuditedModelViewSet):
    queryset = Account.objects.annotate(
        total_debit=Sum("transactions__amount", filter=Q(transactions__entry_type="debit")),
        total_credit=Sum("transactions__amount", filter=Q(transactions__entry_type="credit")),
    )
    serializer_class = AccountSerializer
    rbac_module = "finance"
    search_fields = ["code", "name"]
    filterset_fields = ["account_type", "is_active"]
    ordering_fields = ["code", "name"]


class TransactionViewSet(AuditedModelViewSet):
    queryset = Transaction.objects.select_related("account")
    serializer_class = TransactionSerializer
    rbac_module = "finance"
    search_fields = ["reference", "description", "account__name", "account__code"]
    filterset_fields = {"account": ["exact"], "entry_type": ["exact"], "date": ["gte", "lte"]}
    ordering_fields = ["date", "amount"]


class InvoiceViewSet(AuditedModelViewSet):
    queryset = Invoice.objects.prefetch_related("lines")
    serializer_class = InvoiceSerializer
    rbac_module = "finance"
    search_fields = ["number", "customer_name", "customer_email"]
    filterset_fields = ["status"]
    ordering_fields = ["issue_date", "due_date", "number"]

    @action(detail=True, methods=["post"], url_path="set-status")
    def set_status(self, request, pk=None):
        invoice = self.get_object()
        status_value = request.data.get("status")
        if status_value not in dict(Invoice.STATUS_CHOICES):
            raise serializers.ValidationError({"status": "Invalid status."})
        old = invoice.status
        invoice.status = status_value
        invoice.paid_date = timezone.localdate() if status_value == "paid" else None
        invoice.save()
        write_audit(request, "action", invoice, "finance",
                    description=f"Invoice {invoice.number}: {old} → {status_value}")
        return Response(self.get_serializer(invoice).data)


class ExpenseViewSet(AuditedModelViewSet):
    queryset = Expense.objects.select_related("department", "created_by", "reviewed_by")
    serializer_class = ExpenseSerializer
    rbac_module = "finance"
    rbac_action_perms = {"approve": "finance.approve", "reject": "finance.approve"}
    search_fields = ["payee", "description"]
    filterset_fields = {"status": ["exact"], "category": ["exact"], "department": ["exact"], "date": ["gte", "lte"]}
    ordering_fields = ["date", "amount"]

    def _review(self, request, new_status, allowed_from):
        expense = self.get_object()
        if expense.status not in allowed_from:
            raise serializers.ValidationError({"status": f"Cannot move from {expense.status} to {new_status}."})
        expense.status = new_status
        expense.reviewed_by = request.user
        expense.reviewed_at = timezone.now()
        expense.review_note = request.data.get("note", "")[:255]
        expense.save()
        write_audit(request, "action", expense, "finance", description=f"Expense {new_status}")
        return Response(self.get_serializer(expense).data)

    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        return self._review(request, "approved", ["pending"])

    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        return self._review(request, "rejected", ["pending"])

    @action(detail=True, methods=["post"], url_path="mark-paid")
    def mark_paid(self, request, pk=None):
        expense = self.get_object()
        if expense.status != "approved":
            raise serializers.ValidationError({"status": "Only approved expenses can be paid."})
        expense.status = "paid"
        expense.save()
        write_audit(request, "action", expense, "finance", description="Expense paid")
        return Response(self.get_serializer(expense).data)
