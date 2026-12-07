from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("accounts", views.AccountViewSet)
router.register("transactions", views.TransactionViewSet)
router.register("invoices", views.InvoiceViewSet)
router.register("expenses", views.ExpenseViewSet)

urlpatterns = router.urls
