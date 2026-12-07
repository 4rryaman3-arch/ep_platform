"""
Bootstrap the platform: roles, the admin/admin superuser, and (optionally) demo data.

    python manage.py seed            # roles + admin + demo data
    python manage.py seed --no-demo  # roles + admin only

Idempotent: running it again will not duplicate records.
"""
import random
from datetime import timedelta
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import Role, User
from apps.accounts.rbac import DEFAULT_ROLES
from apps.core.models import Department


class Command(BaseCommand):
    help = "Seed roles, the admin user (admin/admin) and demo business data."

    def add_arguments(self, parser):
        parser.add_argument("--no-demo", action="store_true", help="Skip demo business data")
        parser.add_argument("--reset-admin", action="store_true", help="Reset admin password to 'admin'")

    @transaction.atomic
    def handle(self, *args, **opts):
        roles = {}
        for name, (desc, perms) in DEFAULT_ROLES.items():
            role, _ = Role.objects.update_or_create(
                name=name, defaults={"description": desc, "permissions": perms, "is_system": True}
            )
            roles[name] = role
        self.stdout.write(self.style.SUCCESS(f"Roles: {', '.join(roles)}"))

        depts = {}
        for code, name in [("HR", "Human Resources"), ("FIN", "Finance"), ("OPS", "Operations"),
                           ("ENG", "Engineering"), ("SAL", "Sales")]:
            depts[code], _ = Department.objects.get_or_create(code=code, defaults={"name": name})

        admin, created = User.objects.get_or_create(
            username="admin",
            defaults={"email": "admin@example.com", "first_name": "System", "last_name": "Administrator",
                      "is_staff": True, "is_superuser": True, "job_title": "Platform Administrator"},
        )
        if created or opts["reset_admin"]:
            admin.set_password("admin")
            admin.is_staff = admin.is_superuser = admin.is_active = True
            admin.save()
        admin.roles.add(roles["Administrator"])
        self.stdout.write(self.style.SUCCESS("Admin user: admin / admin"))

        if opts["no_demo"]:
            return
        self._demo_users(roles, depts)
        self._demo_recruitment(depts, admin)
        self._demo_finance(depts, admin)
        self._demo_erp(admin)
        self.stdout.write(self.style.SUCCESS("Demo data ready."))

    # ------------------------------------------------------------------ demo data
    def _demo_users(self, roles, depts):
        people = [
            ("hr.manager", "Hannah", "Reyes", "HR Manager", "HR"),
            ("recruiter", "Ravi", "Kumar", "Recruiter", "HR"),
            ("finance.manager", "Fiona", "Chen", "Finance Manager", "FIN"),
            ("accountant", "Arjun", "Mehta", "Accountant", "FIN"),
            ("ops.manager", "Omar", "Haddad", "Operations Manager", "OPS"),
            ("auditor", "Alice", "Novak", "Auditor", "FIN"),
        ]
        for username, first, last, role, dept in people:
            user, created = User.objects.get_or_create(
                username=username,
                defaults={"first_name": first, "last_name": last, "email": f"{username}@example.com",
                          "job_title": role, "department": depts[dept]},
            )
            if created:
                user.set_password("Password@123")
                user.save()
            user.roles.add(roles[role])
        self.stdout.write("Demo users (password Password@123): " + ", ".join(p[0] for p in people))

    def _demo_recruitment(self, depts, admin):
        from apps.recruitment.models import Application, Candidate, Interview, JobPosting

        if JobPosting.objects.exists():
            return
        rng = random.Random(7)
        jobs = [
            JobPosting.objects.create(title=t, department=depts[d], location=loc, status=s, openings=n,
                                      salary_min=Decimal(lo), salary_max=Decimal(hi), created_by=admin,
                                      hiring_manager=admin, description=f"We are hiring a {t}.")
            for t, d, loc, s, n, lo, hi in [
                ("Senior Backend Engineer", "ENG", "Remote", "open", 2, "90000", "130000"),
                ("Frontend Engineer", "ENG", "Bangalore", "open", 1, "70000", "100000"),
                ("Financial Analyst", "FIN", "Mumbai", "open", 1, "60000", "85000"),
                ("Warehouse Supervisor", "OPS", "Pune", "on_hold", 1, "40000", "55000"),
                ("Account Executive", "SAL", "Delhi", "draft", 3, "50000", "80000"),
            ]
        ]
        firsts = ["Priya", "John", "Mei", "Carlos", "Aisha", "Liam", "Sara", "Noah", "Zara", "Ethan", "Ana", "Kenji"]
        lasts = ["Sharma", "Smith", "Wong", "Garcia", "Khan", "Brown", "Ali", "Lee", "Patel", "Jones", "Silva", "Sato"]
        stages = [s for s, _ in Application.STAGE_CHOICES]
        for i, (f, l) in enumerate(zip(firsts, lasts)):
            c = Candidate.objects.create(
                first_name=f, last_name=l, email=f"{f.lower()}.{l.lower()}@mail.test",
                current_title=rng.choice(["Engineer", "Analyst", "Supervisor", "Consultant"]),
                experience_years=rng.randint(1, 12), skills=rng.choice(["Python, Django", "React, TypeScript",
                                                                         "Excel, SAP", "Logistics, WMS"]),
                source=rng.choice(["website", "referral", "linkedin", "job_board"]), created_by=admin,
            )
            app = Application.objects.create(job=jobs[i % 4], candidate=c, stage=stages[i % len(stages)],
                                             rating=rng.randint(2, 5), created_by=admin)
            if app.stage in ("interview", "offer", "hired"):
                Interview.objects.create(
                    application=app, round_name="Technical round", interviewer=admin, created_by=admin,
                    scheduled_at=timezone.now() + timedelta(days=rng.randint(-5, 7), hours=rng.randint(1, 6)),
                    result="pending" if app.stage == "interview" else "pass",
                )

    def _demo_finance(self, depts, admin):
        from apps.finance.models import Account, Expense, Invoice, InvoiceLine, Transaction

        if Account.objects.exists():
            return
        accts = {}
        for code, name, typ in [
            ("1000", "Cash", "asset"), ("1100", "Bank", "asset"), ("1200", "Accounts Receivable", "asset"),
            ("2000", "Accounts Payable", "liability"), ("3000", "Owner's Equity", "equity"),
            ("4000", "Sales Revenue", "income"), ("5000", "Operating Expenses", "expense"),
            ("5100", "Salaries", "expense"),
        ]:
            accts[code] = Account.objects.create(code=code, name=name, account_type=typ, created_by=admin)
        today = timezone.localdate()
        for d, acct, typ, amt, ref in [
            (60, "1100", "debit", "250000", "Capital injection"), (60, "3000", "credit", "250000", "Capital injection"),
            (30, "1100", "debit", "48000", "INV-payment"), (30, "4000", "credit", "48000", "INV-payment"),
            (15, "5100", "debit", "32000", "Payroll"), (15, "1100", "credit", "32000", "Payroll"),
        ]:
            Transaction.objects.create(date=today - timedelta(days=d), account=accts[acct], entry_type=typ,
                                       amount=Decimal(amt), reference=ref, description=ref, created_by=admin)
        for cust, status, days, lines in [
            ("Acme Corp", "paid", 40, [("Consulting services", 40, "1200")]),
            ("Globex Ltd", "sent", 10, [("Software licence", 10, "800"), ("Support plan", 1, "2500")]),
            ("Initech", "overdue", 50, [("Implementation", 1, "15000")]),
            ("Umbrella Inc", "draft", 0, [("Training workshop", 2, "3000")]),
        ]:
            inv = Invoice.objects.create(customer_name=cust, customer_email=f"ap@{cust.split()[0].lower()}.test",
                                         issue_date=today - timedelta(days=days),
                                         due_date=today - timedelta(days=days) + timedelta(days=30),
                                         status=status, tax_rate=Decimal("18"), created_by=admin,
                                         paid_date=today if status == "paid" else None)
            for desc, qty, price in lines:
                InvoiceLine.objects.create(invoice=inv, description=desc, quantity=qty, unit_price=Decimal(price))
        for payee, cat, amt, status, dept in [
            ("AWS", "software", "4200", "approved", "ENG"), ("Indigo Airlines", "travel", "18500", "pending", "SAL"),
            ("WeWork", "rent", "65000", "paid", "OPS"), ("Staples", "office", "3200", "pending", "HR"),
            ("Google Ads", "marketing", "22000", "approved", "SAL"), ("Team lunch", "meals", "5400", "rejected", "ENG"),
        ]:
            Expense.objects.create(payee=payee, category=cat, amount=Decimal(amt), status=status,
                                   department=depts[dept], created_by=admin, description=f"{payee} – {cat}")

    def _demo_erp(self, admin):
        from apps.erp.models import Product, PurchaseOrder, PurchaseOrderLine, StockMovement, Vendor

        if Vendor.objects.exists():
            return
        v1 = Vendor.objects.create(name="Prime Supplies Pvt Ltd", contact_name="Rohit", email="sales@prime.test",
                                   created_by=admin)
        v2 = Vendor.objects.create(name="TechSource Distributors", contact_name="Emma", email="orders@techsource.test",
                                   created_by=admin)
        products = []
        for sku, name, cat, cost, price, qty, reorder, vendor in [
            ("LAP-001", "Business Laptop 14\"", "IT Hardware", "52000", "64000", 12, 5, v2),
            ("MON-024", "24\" Monitor", "IT Hardware", "9500", "12500", 3, 8, v2),
            ("CHR-ERG", "Ergonomic Chair", "Furniture", "7800", "11000", 20, 6, v1),
            ("PAP-A4", "A4 Paper (box)", "Stationery", "1200", "1600", 4, 10, v1),
            ("HDS-USB", "USB Headset", "IT Hardware", "1800", "2600", 35, 10, v2),
        ]:
            p = Product.objects.create(sku=sku, name=name, category=cat, unit_cost=Decimal(cost),
                                       unit_price=Decimal(price), reorder_level=reorder, preferred_vendor=vendor,
                                       created_by=admin)
            StockMovement.objects.create(product=p, movement_type="in", quantity=qty, reference="OPENING",
                                         note="Opening balance", created_by=admin)
            Product.objects.filter(pk=p.pk).update(stock_qty=qty)
            products.append(p)
        po = PurchaseOrder.objects.create(vendor=v2, status="ordered", created_by=admin,
                                          expected_date=timezone.localdate() + timedelta(days=7))
        PurchaseOrderLine.objects.create(order=po, product=products[1], quantity=10, unit_cost=Decimal("9300"))
        po2 = PurchaseOrder.objects.create(vendor=v1, status="draft", created_by=admin)
        PurchaseOrderLine.objects.create(order=po2, product=products[3], quantity=25, unit_cost=Decimal("1150"))
