from django.contrib import admin

from .models import Product, PurchaseOrder, PurchaseOrderLine, StockMovement, Vendor


class PurchaseOrderLineInline(admin.TabularInline):
    model = PurchaseOrderLine
    extra = 0


@admin.register(PurchaseOrder)
class PurchaseOrderAdmin(admin.ModelAdmin):
    list_display = ("number", "vendor", "status", "order_date")
    list_filter = ("status",)
    inlines = [PurchaseOrderLineInline]


admin.site.register(Vendor, list_display=("name", "contact_name", "email", "is_active"))
admin.site.register(Product, list_display=("sku", "name", "category", "stock_qty", "reorder_level"))
admin.site.register(StockMovement, list_display=("created_at", "product", "movement_type", "quantity", "reference"))
