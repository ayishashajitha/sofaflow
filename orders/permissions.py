from rest_framework.permissions import BasePermission


class StoreRolePermission(BasePermission):
    """Store users may work with records; only Admins may delete them."""

    def is_admin(self, user):
        return user.is_authenticated and (
            user.is_superuser or user.groups.filter(name="Admin").exists()
        )

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        return self.is_admin(request.user) or request.user.groups.filter(name="Staff").exists()

    def has_object_permission(self, request, view, obj):
        if request.method == "DELETE":
            return self.is_admin(request.user)
        return True


class StoreAdminPermission(BasePermission):
    """Only signed-in store administrators may manage accounts."""

    def has_permission(self, request, view):
        return StoreRolePermission().is_admin(request.user)
