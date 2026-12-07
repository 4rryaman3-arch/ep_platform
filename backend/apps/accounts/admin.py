from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import Role, User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    fieldsets = BaseUserAdmin.fieldsets + (
        ("Platform", {"fields": ("phone", "job_title", "department", "roles")}),
    )
    filter_horizontal = ("roles", "groups", "user_permissions")
    list_display = ("username", "email", "first_name", "last_name", "department", "is_active", "is_superuser")


@admin.register(Role)
class RoleAdmin(admin.ModelAdmin):
    list_display = ("name", "description", "is_system")
    search_fields = ("name",)
