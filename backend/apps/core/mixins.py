from decimal import Decimal

from rest_framework import viewsets

from .models import AuditLog
from .permissions import RBACPermission


SENSITIVE_FIELDS = {"password", "current_password", "new_password"}


def client_ip(request):
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR")


def _jsonable(value):
    if isinstance(value, (str, int, float, bool)) or value is None:
        return value
    if isinstance(value, Decimal):
        return str(value)
    if isinstance(value, (list, tuple)):
        return [_jsonable(v) for v in value]
    if isinstance(value, dict):
        return {k: _jsonable(v) for k, v in value.items()}
    if hasattr(value, "pk"):
        return value.pk
    return str(value)


def write_audit(request, action, instance=None, module="", description="", changes=None, entity=None):
    AuditLog.objects.create(
        user=request.user if request.user.is_authenticated else None,
        action=action,
        module=module,
        entity=entity or (instance.__class__.__name__ if instance is not None else ""),
        entity_id=str(getattr(instance, "pk", "") or ""),
        description=(description or str(instance or ""))[:255],
        changes=_jsonable({k: v for k, v in (changes or {}).items() if k not in SENSITIVE_FIELDS}),
        ip_address=client_ip(request),
    )


class AuditedModelViewSet(viewsets.ModelViewSet):
    """ModelViewSet with RBAC enforcement, creator tracking and audit logging."""

    permission_classes = [RBACPermission]
    rbac_module = None

    def perform_create(self, serializer):
        kwargs = {}
        if "created_by" in [f.name for f in serializer.Meta.model._meta.fields]:
            kwargs["created_by"] = self.request.user
        instance = serializer.save(**kwargs)
        write_audit(self.request, "create", instance, self.rbac_module or "", changes=serializer.validated_data)

    def perform_update(self, serializer):
        instance = serializer.save()
        write_audit(self.request, "update", instance, self.rbac_module or "", changes=serializer.validated_data)

    def perform_destroy(self, instance):
        write_audit(self.request, "delete", instance, self.rbac_module or "")
        instance.delete()
