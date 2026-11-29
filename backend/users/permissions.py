from rest_framework.permissions import BasePermission


class IsPharmacyUser(BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == "PHARMACY"
        )


class IsApprovedPharmacy(BasePermission):
    message = "Your pharmacy account must be approved by an administrator first."

    def has_permission(self, request, view):
        if not (
            request.user
            and request.user.is_authenticated
            and request.user.role == "PHARMACY"
        ):
            return False
        pharmacy = getattr(request.user, "pharmacy", None)
        return bool(pharmacy and pharmacy.verification_status == "APPROVED")


class IsAdminRole(BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (request.user.role == "ADMIN" or request.user.is_staff)
        )