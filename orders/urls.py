from django.urls import path
from rest_framework.routers import DefaultRouter
from .views import (
    CustomerViewSet, SofaOrderViewSet, account_profile, account_summary,
    change_password, dashboard_summary, user_management, user_management_detail,
)

router = DefaultRouter()
router.register("customers", CustomerViewSet)
router.register("orders", SofaOrderViewSet)

urlpatterns = router.urls + [
    path("dashboard/summary/", dashboard_summary, name="dashboard-summary"),
    path("account/", account_summary, name="account-summary"),
    path("account/profile/", account_profile, name="account-profile"),
    path("account/password/", change_password, name="change-password"),
    path("users/", user_management, name="user-management"),
    path("users/<int:user_id>/", user_management_detail, name="user-management-detail"),
]
