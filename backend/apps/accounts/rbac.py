"""
Central permission catalog for the platform.

Permissions are simple strings "<module>.<capability>". Roles are named bundles of
these strings. ``manage`` implies ``view`` within the same module.
To add a new module, add its permissions here and set ``rbac_module`` on its viewsets.
"""

PERMISSION_CATALOG = {
    "recruitment": {
        "label": "Recruitment",
        "permissions": {
            "recruitment.view": "View jobs, candidates, applications and interviews",
            "recruitment.manage": "Create and edit recruitment records",
        },
    },
    "finance": {
        "label": "Finance",
        "permissions": {
            "finance.view": "View accounts, transactions, invoices and expenses",
            "finance.manage": "Create and edit finance records",
            "finance.approve": "Approve or reject expenses",
        },
    },
    "erp": {
        "label": "ERP / Operations",
        "permissions": {
            "erp.view": "View products, vendors, stock and purchase orders",
            "erp.manage": "Create and edit ERP records, receive purchase orders",
        },
    },
    "admin": {
        "label": "Administration",
        "permissions": {
            "admin.users": "Manage users, roles and departments",
            "admin.audit": "View the audit log",
        },
    },
}

ALL_PERMISSIONS = [p for m in PERMISSION_CATALOG.values() for p in m["permissions"]]

DEFAULT_ROLES = {
    "Administrator": ("Full access to every module", ALL_PERMISSIONS),
    "HR Manager": ("Owns the recruitment process", ["recruitment.view", "recruitment.manage"]),
    "Recruiter": ("Works candidates through the pipeline", ["recruitment.view", "recruitment.manage"]),
    "Finance Manager": (
        "Owns finance, approves expenses",
        ["finance.view", "finance.manage", "finance.approve"],
    ),
    "Accountant": ("Books transactions and invoices", ["finance.view", "finance.manage"]),
    "Operations Manager": ("Owns inventory and procurement", ["erp.view", "erp.manage"]),
    "Auditor": (
        "Read-only access to all business data",
        ["recruitment.view", "finance.view", "erp.view", "admin.audit"],
    ),
}


def expand(perms):
    """Add implied permissions (manage/approve -> view)."""
    result = set(perms)
    for p in perms:
        module, _, cap = p.partition(".")
        if cap in ("manage", "approve") and f"{module}.view" in ALL_PERMISSIONS:
            result.add(f"{module}.view")
    return result
