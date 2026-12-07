from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("vendors", views.VendorViewSet)
router.register("products", views.ProductViewSet)
router.register("stock-movements", views.StockMovementViewSet)
router.register("purchase-orders", views.PurchaseOrderViewSet)

urlpatterns = router.urls
