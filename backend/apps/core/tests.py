from datetime import timedelta
from decimal import Decimal

from django.core.cache import cache
from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import Role, User
from apps.core.models import AuditLog
from apps.erp.models import Product, Vendor


class PlatformTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed", "--no-demo", verbosity=0)

    def setUp(self):
        cache.clear()  # reset login throttle between tests

    def login(self, username, password):
        client = APIClient()
        res = client.post("/api/auth/login/", {"username": username, "password": password}, format="json")
        self.assertEqual(res.status_code, 200, res.content)
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")
        return client, res.data

    def make_user(self, username, role_name):
        user = User.objects.create_user(username=username, password="Str0ng!Passw0rd")
        user.roles.add(Role.objects.get(name=role_name))
        return self.login(username, "Str0ng!Passw0rd")[0]

    # ---------------------------------------------------------------- auth
    def test_admin_admin_login_returns_tokens_and_permissions(self):
        _, data = self.login("admin", "admin")
        self.assertIn("access", data)
        self.assertIn("refresh", data)
        self.assertTrue(data["user"]["is_superuser"])
        self.assertIn("finance.approve", data["user"]["permissions"])
        self.assertTrue(AuditLog.objects.filter(action="login").exists())

    def test_bad_credentials_and_anonymous_access_rejected(self):
        res = APIClient().post("/api/auth/login/", {"username": "admin", "password": "nope"}, format="json")
        self.assertEqual(res.status_code, 401)
        self.assertEqual(APIClient().get("/api/finance/invoices/").status_code, 401)

    def test_refresh_and_logout_blacklists_token(self):
        client, data = self.login("admin", "admin")
        res = client.post("/api/auth/refresh/", {"refresh": data["refresh"]}, format="json")
        self.assertEqual(res.status_code, 200)
        new_refresh = res.data["refresh"]
        client.post("/api/auth/logout/", {"refresh": new_refresh}, format="json")
        res = client.post("/api/auth/refresh/", {"refresh": new_refresh}, format="json")
        self.assertEqual(res.status_code, 401)

    # ---------------------------------------------------------------- RBAC
    def test_rbac_module_isolation(self):
        recruiter = self.make_user("rita", "Recruiter")
        self.assertEqual(recruiter.get("/api/recruitment/jobs/").status_code, 200)
        self.assertEqual(recruiter.get("/api/finance/invoices/").status_code, 403)
        self.assertEqual(recruiter.get("/api/erp/products/").status_code, 403)
        self.assertEqual(recruiter.get("/api/auth/users/").status_code, 403)
        dash = recruiter.get("/api/core/dashboard/").data
        self.assertEqual(set(dash["modules"]), {"recruitment"})

    def test_read_only_role_cannot_write(self):
        auditor = self.make_user("audrey", "Auditor")
        self.assertEqual(auditor.get("/api/erp/vendors/").status_code, 200)
        self.assertEqual(auditor.post("/api/erp/vendors/", {"name": "X"}, format="json").status_code, 403)
        self.assertEqual(auditor.get("/api/core/audit-logs/").status_code, 200)

    def test_expense_approval_requires_finance_approve(self):
        accountant = self.make_user("acc", "Accountant")
        res = accountant.post("/api/finance/expenses/", {"payee": "AWS", "category": "software", "amount": "100.00"}, format="json")
        self.assertEqual(res.status_code, 201, res.content)
        exp_id = res.data["id"]
        self.assertEqual(res.data["status"], "pending")
        self.assertEqual(accountant.post(f"/api/finance/expenses/{exp_id}/approve/").status_code, 403)
        manager = self.make_user("fm", "Finance Manager")
        res = manager.post(f"/api/finance/expenses/{exp_id}/approve/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["status"], "approved")

    # ---------------------------------------------------------------- business flows
    def test_invoice_totals_and_numbering(self):
        client, _ = self.login("admin", "admin")
        payload = {
            "customer_name": "Acme", "due_date": str(timezone.localdate() + timedelta(days=30)), "tax_rate": "10",
            "lines": [{"description": "A", "quantity": "2", "unit_price": "50"}, {"description": "B", "quantity": "1", "unit_price": "100"}],
        }
        res = client.post("/api/finance/invoices/", payload, format="json")
        self.assertEqual(res.status_code, 201, res.content)
        self.assertTrue(res.data["number"].startswith("INV-"))
        self.assertEqual(Decimal(res.data["total"]), Decimal("220.00"))

    def test_purchase_order_receive_updates_stock(self):
        client, _ = self.login("admin", "admin")
        vendor = Vendor.objects.create(name="V1")
        product = Product.objects.create(sku="P1", name="Widget", reorder_level=1)
        res = client.post("/api/erp/purchase-orders/", {
            "vendor": vendor.id, "lines": [{"product": product.id, "quantity": 7, "unit_cost": "3.50"}],
        }, format="json")
        self.assertEqual(res.status_code, 201, res.content)
        res = client.post(f"/api/erp/purchase-orders/{res.data['id']}/receive/")
        self.assertEqual(res.status_code, 200, res.content)
        product.refresh_from_db()
        self.assertEqual(product.stock_qty, 7)
        # Cannot ship more than in stock
        res = client.post("/api/erp/stock-movements/", {"product": product.id, "movement_type": "out", "quantity": 8}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_application_stage_move_is_audited(self):
        client, _ = self.login("admin", "admin")
        job = client.post("/api/recruitment/jobs/", {"title": "Dev", "status": "open"}, format="json").data
        cand = client.post("/api/recruitment/candidates/", {"first_name": "A", "last_name": "B", "email": "a@b.test"}, format="json").data
        app = client.post("/api/recruitment/applications/", {"job": job["id"], "candidate": cand["id"]}, format="json").data
        res = client.post(f"/api/recruitment/applications/{app['id']}/move/", {"stage": "interview"}, format="json")
        self.assertEqual(res.data["stage"], "interview")
        self.assertTrue(AuditLog.objects.filter(entity="Application", action="action").exists())

    def test_password_not_written_to_audit_log(self):
        client, _ = self.login("admin", "admin")
        res = client.post("/api/auth/users/", {"username": "newbie", "password": "Sup3r$ecretPw"}, format="json")
        self.assertEqual(res.status_code, 201, res.content)
        entry = AuditLog.objects.get(entity="User", action="create")
        self.assertNotIn("password", entry.changes)

    # ---------------------------------------------------------------- CORS + SPA
    def test_cors_preflight_allows_dev_origin(self):
        res = self.client.options(
            "/api/auth/login/", HTTP_ORIGIN="http://localhost:5173",
            HTTP_ACCESS_CONTROL_REQUEST_METHOD="POST", HTTP_ACCESS_CONTROL_REQUEST_HEADERS="authorization,content-type",
        )
        self.assertEqual(res["Access-Control-Allow-Origin"], "http://localhost:5173")
        res = self.client.options("/api/auth/login/", HTTP_ORIGIN="http://evil.test", HTTP_ACCESS_CONTROL_REQUEST_METHOD="POST")
        self.assertNotIn("Access-Control-Allow-Origin", res)

    def test_spa_served_for_client_routes(self):
        res = self.client.get("/finance/invoices")
        self.assertIn(res.status_code, (200, 501))
        if res.status_code == 200:
            self.assertContains(res, '<div id="root">')
