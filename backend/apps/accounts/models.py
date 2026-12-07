from django.contrib.auth.models import AbstractUser
from django.core.exceptions import ValidationError
from django.db import models

from .rbac import ALL_PERMISSIONS, expand


class Role(models.Model):
    name = models.CharField(max_length=80, unique=True)
    description = models.CharField(max_length=255, blank=True)
    permissions = models.JSONField(default=list, blank=True)
    is_system = models.BooleanField(default=False, help_text="Seeded role; cannot be deleted")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]

    def clean(self):
        unknown = set(self.permissions) - set(ALL_PERMISSIONS)
        if unknown:
            raise ValidationError({"permissions": f"Unknown permissions: {', '.join(sorted(unknown))}"})

    def __str__(self):
        return self.name


class User(AbstractUser):
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=30, blank=True)
    job_title = models.CharField(max_length=120, blank=True)
    department = models.ForeignKey(
        "core.Department", null=True, blank=True, on_delete=models.SET_NULL, related_name="members"
    )
    roles = models.ManyToManyField(Role, blank=True, related_name="users")

    class Meta:
        ordering = ["username"]

    def get_platform_permissions(self):
        if not self.is_active:
            return set()
        if self.is_superuser:
            return set(ALL_PERMISSIONS)
        cache = getattr(self, "_platform_perm_cache", None)
        if cache is None:
            perms = []
            for role in self.roles.all():
                perms.extend(role.permissions or [])
            cache = expand(perms)
            self._platform_perm_cache = cache
        return cache

    def has_platform_perm(self, perm):
        return perm in self.get_platform_permissions()
