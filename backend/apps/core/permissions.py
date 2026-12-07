"""
Role based access control for API views.

Every module viewset declares ``rbac_module`` (e.g. "finance"). Read requests
require ``<module>.view`` and write requests require ``<module>.manage``.
Custom actions can require a specific permission via ``rbac_action_perms``:

    rbac_action_perms = {"approve": "finance.approve"}
"""
from rest_framework.permissions import SAFE_METHODS, BasePermission


def required_permission(view, request):
    action = getattr(view, "action", None)
    mapping = getattr(view, "rbac_action_perms", {}) or {}
    if action in mapping:
        return mapping[action]
    module = getattr(view, "rbac_module", None)
    if not module:
        return None
    return f"{module}.view" if request.method in SAFE_METHODS else f"{module}.manage"


class RBACPermission(BasePermission):
    message = "You do not have permission to perform this action."

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        perm = required_permission(view, request)
        return perm is None or user.has_platform_perm(perm)
