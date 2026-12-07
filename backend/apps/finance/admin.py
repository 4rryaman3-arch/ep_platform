from django.contrib import admin

from .models import Account, Expense, Invoice, InvoiceLine, Transaction


class InvoiceLineInline(admin.TabularInline):
    model = InvoiceLine
    extra = 0


@admin.register(Invoice)
class InvoiceAdmin(admin.ModelAdmin):
    list_display = ("number", "customer_name", "issue_date", "due_date", "status")
    list_filter = ("status",)
    inlines = [InvoiceLineInline]


admin.site.register(Account, list_display=("code", "name", "account_type", "is_active"))
admin.site.register(Transaction, list_display=("date", "account", "entry_type", "amount", "reference"))
admin.site.register(Expense, list_display=("date", "payee", "category", "amount", "status"))
