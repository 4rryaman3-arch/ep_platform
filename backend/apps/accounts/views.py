from rest_framework import generics, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from apps.core.mixins import AuditedModelViewSet, write_audit

from .models import Role, User
from .rbac import PERMISSION_CATALOG
from .serializers import (
    ChangePasswordSerializer,
    LoginSerializer,
    MeSerializer,
    RoleSerializer,
    UserSerializer,
)

ADMIN_PERMS = {
    a: "admin.users"
    for a in ("list", "retrieve", "create", "update", "partial_update", "destroy")
}


class LoginView(TokenObtainPairView):
    serializer_class = LoginSerializer
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"

    def post(self, request, *args, **kwargs):
        response = super().post(request, *args, **kwargs)
        if response.status_code == 200:
            user = User.objects.get(username=request.data.get("username"))
            request.user = user
            write_audit(request, "login", user, "admin", description=f"{user.username} signed in")
        return response


class LogoutView(APIView):
    def post(self, request):
        try:
            RefreshToken(request.data.get("refresh")).blacklist()
        except (TokenError, TypeError):
            pass
        return Response(status=status.HTTP_205_RESET_CONTENT)


class MeView(generics.RetrieveUpdateAPIView):
    serializer_class = MeSerializer

    def get_object(self):
        return self.request.user


class ChangePasswordView(APIView):
    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data["new_password"])
        request.user.save()
        write_audit(request, "action", request.user, "admin", description="Password changed")
        return Response({"detail": "Password updated."})


class PermissionCatalogView(APIView):
    def get(self, request):
        return Response(PERMISSION_CATALOG)


class UserViewSet(AuditedModelViewSet):
    queryset = User.objects.select_related("department").prefetch_related("roles")
    serializer_class = UserSerializer
    rbac_module = "admin"
    rbac_action_perms = ADMIN_PERMS
    search_fields = ["username", "email", "first_name", "last_name"]
    filterset_fields = ["is_active", "department", "roles"]
    ordering_fields = ["username", "date_joined", "last_login"]

    def perform_destroy(self, instance):
        if instance == self.request.user:
            from rest_framework.exceptions import ValidationError

            raise ValidationError("You cannot delete your own account.")
        super().perform_destroy(instance)


class RoleViewSet(AuditedModelViewSet):
    queryset = Role.objects.prefetch_related("users")
    serializer_class = RoleSerializer
    rbac_module = "admin"
    rbac_action_perms = ADMIN_PERMS
    search_fields = ["name"]

    def perform_destroy(self, instance):
        if instance.is_system:
            from rest_framework.exceptions import ValidationError

            raise ValidationError("System roles cannot be deleted.")
        super().perform_destroy(instance)
