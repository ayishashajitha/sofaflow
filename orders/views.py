from datetime import timedelta
from decimal import Decimal, InvalidOperation
from uuid import UUID

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.db.models import Count, DecimalField, Q, Sum, Value
from django.db.models.functions import Coalesce
from django.shortcuts import render
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.response import Response
from .models import Customer, PaymentRecord, SofaOrder
from .permissions import StoreAdminPermission, StoreRolePermission
from .serializers import CustomerSerializer, PaymentRecordSerializer, SofaOrderSerializer


def dashboard_page(request):
    return render(request, "orders/dashboard.html")


def orders_page(request):
    return render(request, "orders/orders_page.html")


def customers_page(request):
    return render(request, "orders/customers_page.html")


def new_order_page(request):
    return render(request, "orders/new_order_page.html")


def reports_page(request):
    return render(request, "orders/reports_page.html")


def settings_page(request):
    return render(request, "orders/settings_page.html")


def login_page(request):
    return render(request, "orders/login.html")


class CustomerViewSet(viewsets.ModelViewSet):
    queryset = Customer.objects.annotate(orders_count=Count("orders"))
    serializer_class = CustomerSerializer
    permission_classes = [StoreRolePermission]
    search_fields = ["name", "phone", "email"]
    ordering_fields = ["name", "created_at"]

    def destroy(self, request, *args, **kwargs):
        customer = self.get_object()
        if customer.orders.exists():
            return Response(
                {"detail": "This customer has orders. Delete their orders first, then try again."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        customer.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["get"])
    def orders(self, request, pk=None):
        customer = self.get_object()
        orders = customer.orders.select_related("customer", "created_by").all()
        return Response(SofaOrderSerializer(orders, many=True).data)


class SofaOrderViewSet(viewsets.ModelViewSet):
    queryset = SofaOrder.objects.select_related("customer", "created_by").annotate(
        amount_paid=Coalesce(
            Sum("payments__amount"), Value(Decimal("0.00")),
            output_field=DecimalField(max_digits=12, decimal_places=2),
        )
    )
    serializer_class = SofaOrderSerializer
    permission_classes = [StoreRolePermission]
    search_fields = ["customer__name", "customer__phone", "sofa_category", "customization"]
    ordering_fields = ["created_at", "expected_delivery_date", "total_price"]

    def get_queryset(self):
        orders = super().get_queryset()
        status_value = self.request.query_params.get("status")
        payment_status = self.request.query_params.get("payment_status")
        customer_id = self.request.query_params.get("customer")
        date_from = self.request.query_params.get("date_from")
        date_to = self.request.query_params.get("date_to")
        if status_value:
            orders = orders.filter(order_status=status_value)
        if payment_status:
            orders = orders.filter(payment_status=payment_status)
        if customer_id:
            orders = orders.filter(customer_id=customer_id)
        if date_from:
            orders = orders.filter(created_at__date__gte=date_from)
        if date_to:
            orders = orders.filter(created_at__date__lte=date_to)
        return orders

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    @action(detail=True, methods=["get", "post"])
    def payments(self, request, pk=None):
        order = self.get_object()
        if request.method == "GET":
            return Response(_payment_summary(order))

        try:
            idempotency_key = UUID(str(request.data.get("idempotency_key", "")))
        except (ValueError, TypeError, AttributeError):
            return Response({"detail": "A valid payment request key is required."}, status=status.HTTP_400_BAD_REQUEST)
        payment_type = request.data.get("payment_type")
        if payment_type not in PaymentRecord.PaymentType.values:
            return Response({"payment_type": ["Choose Advance payment or Balance payment."]}, status=status.HTTP_400_BAD_REQUEST)
        try:
            amount = Decimal(str(request.data.get("amount", "")))
        except (InvalidOperation, TypeError, ValueError):
            return Response({"amount": ["Enter a valid payment amount."]}, status=status.HTTP_400_BAD_REQUEST)
        if not amount.is_finite() or amount <= 0 or amount.as_tuple().exponent < -2:
            return Response({"amount": ["Enter an amount greater than zero with up to two decimal places."]}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            order = SofaOrder.objects.select_for_update().get(pk=order.pk)
            existing = PaymentRecord.objects.filter(idempotency_key=idempotency_key).first()
            if existing:
                if existing.order_id != order.pk or existing.amount != amount or existing.payment_type != payment_type:
                    return Response({"detail": "This payment request key was already used for another payment."}, status=status.HTTP_409_CONFLICT)
                return Response(_payment_summary(order, duplicate=True))

            received = order.payments.aggregate(total=Sum("amount"))["total"] or Decimal("0.00")
            due = max(order.total_price - received, Decimal("0.00"))
            if amount > due:
                return Response({"amount": [f"Payment cannot exceed the remaining balance of {due}."]}, status=status.HTTP_400_BAD_REQUEST)
            if payment_type == PaymentRecord.PaymentType.ADVANCE and received > 0:
                return Response({"payment_type": ["An advance is already recorded. Choose Balance payment."]}, status=status.HTTP_400_BAD_REQUEST)
            if payment_type == PaymentRecord.PaymentType.BALANCE and received <= 0:
                return Response({"payment_type": ["Record an advance payment before recording the balance."]}, status=status.HTTP_400_BAD_REQUEST)

            PaymentRecord.objects.create(
                order=order, payment_type=payment_type, amount=amount,
                idempotency_key=idempotency_key, recorded_by=request.user,
            )
            received += amount
            order.payment_status = (
                SofaOrder.PaymentStatus.PAID if received >= order.total_price else SofaOrder.PaymentStatus.PARTIAL
            )
            order.save(update_fields=["payment_status", "updated_at"])
            return Response(_payment_summary(order), status=status.HTTP_201_CREATED)


def _payment_summary(order, duplicate=False):
    payments = order.payments.select_related("recorded_by").all()
    totals = payments.aggregate(
        total=Sum("amount"),
        advance=Sum("amount", filter=Q(payment_type=PaymentRecord.PaymentType.ADVANCE)),
    )
    received = totals["total"] or Decimal("0.00")
    return {
        "order_id": order.pk,
        "total_amount": order.total_price,
        "amount_paid": received,
        "advance_paid": totals["advance"] or Decimal("0.00"),
        "balance_due": max(order.total_price - received, Decimal("0.00")),
        "payment_status": order.payment_status,
        "payments": PaymentRecordSerializer(payments, many=True).data,
        "duplicate": duplicate,
    }


@api_view(["GET"])
@permission_classes([StoreRolePermission])
def dashboard_summary(request):
    today = timezone.localdate()
    order_counts = SofaOrder.objects.aggregate(
        pending=Count("id", filter=Q(order_status=SofaOrder.OrderStatus.PENDING)),
        in_progress=Count("id", filter=Q(order_status=SofaOrder.OrderStatus.IN_PROGRESS)),
        completed=Count("id", filter=Q(order_status=SofaOrder.OrderStatus.COMPLETED)),
        delivered=Count("id", filter=Q(order_status=SofaOrder.OrderStatus.DELIVERED)),
    )
    return Response({
        "customers": Customer.objects.count(),
        "orders": SofaOrder.objects.count(),
        "orders_by_status": order_counts,
        "paid_revenue": PaymentRecord.objects.aggregate(total=Sum("amount"))["total"] or 0,
        "weekly_orders": [
            {
                "date": (today - timedelta(days=offset)).isoformat(),
                "count": SofaOrder.objects.filter(
                    created_at__date=today - timedelta(days=offset)
                ).count(),
            }
            for offset in range(6, -1, -1)
        ],
        "orders_awaiting_payment": SofaOrder.objects.exclude(
            payment_status=SofaOrder.PaymentStatus.PAID
        ).count(),
    })


@api_view(["GET"])
@permission_classes([StoreRolePermission])
def account_summary(request):
    is_admin = StoreRolePermission().is_admin(request.user)
    return Response({
        "username": request.user.get_username(),
        "role": "Admin" if is_admin else "Staff",
        "can_delete": is_admin,
        "first_name": request.user.first_name,
        "last_name": request.user.last_name,
        "email": request.user.email,
    })


def _store_role(user):
    return "Admin" if StoreRolePermission().is_admin(user) else "Staff"


def _user_data(user):
    return {
        "id": user.pk,
        "username": user.get_username(),
        "first_name": user.first_name,
        "last_name": user.last_name,
        "email": user.email,
        "is_active": user.is_active,
        "role": _store_role(user),
        "last_login": user.last_login,
    }


@api_view(["PATCH"])
@permission_classes([StoreRolePermission])
def account_profile(request):
    user = request.user
    for field in ("first_name", "last_name", "email"):
        if field in request.data:
            value = str(request.data[field]).strip()
            if field == "email" and value and "@" not in value:
                return Response({field: ["Enter a valid email address."]}, status=status.HTTP_400_BAD_REQUEST)
            setattr(user, field, value)
    user.save(update_fields=["first_name", "last_name", "email"])
    return Response(_user_data(user))


@api_view(["POST"])
@permission_classes([StoreRolePermission])
def change_password(request):
    user = request.user
    current = request.data.get("current_password", "")
    new_password = request.data.get("new_password", "")
    if not current or not user.check_password(current):
        return Response({"current_password": ["The current password is incorrect."]}, status=status.HTTP_400_BAD_REQUEST)
    if not new_password:
        return Response({"new_password": ["Enter a new password."]}, status=status.HTTP_400_BAD_REQUEST)
    try:
        validate_password(new_password, user)
    except DjangoValidationError as error:
        return Response({"new_password": list(error.messages)}, status=status.HTTP_400_BAD_REQUEST)
    user.set_password(new_password)
    user.save(update_fields=["password"])
    return Response({"detail": "Password changed. Sign in again on this device."})


@api_view(["GET", "POST"])
@permission_classes([StoreAdminPermission])
def user_management(request):
    User = get_user_model()
    if request.method == "GET":
        users = User.objects.order_by("username")
        return Response([_user_data(user) for user in users])

    data = request.data
    username = str(data.get("username", "")).strip()
    password = data.get("password", "")
    role = data.get("role", "Staff")
    if not username or not password or role not in ("Admin", "Staff"):
        return Response({"detail": "Username, password and a valid role are required."}, status=status.HTTP_400_BAD_REQUEST)
    if User.objects.filter(username=username).exists():
        return Response({"username": ["That username is already in use."]}, status=status.HTTP_400_BAD_REQUEST)
    user = User(username=username, first_name=str(data.get("first_name", "")).strip(),
                last_name=str(data.get("last_name", "")).strip(), email=str(data.get("email", "")).strip())
    try:
        validate_password(password, user)
    except DjangoValidationError as error:
        return Response({"password": list(error.messages)}, status=status.HTTP_400_BAD_REQUEST)
    user.set_password(password)
    user.is_active = True
    user.save()
    group, _ = Group.objects.get_or_create(name=role)
    user.groups.set([group])
    return Response(_user_data(user), status=status.HTTP_201_CREATED)


@api_view(["PATCH"])
@permission_classes([StoreAdminPermission])
def user_management_detail(request, user_id):
    User = get_user_model()
    try:
        user = User.objects.get(pk=user_id)
    except User.DoesNotExist:
        return Response({"detail": "User not found."}, status=status.HTTP_404_NOT_FOUND)

    data = request.data
    role = data.get("role", _store_role(user))
    if role not in ("Admin", "Staff"):
        return Response({"role": ["Choose Admin or Staff."]}, status=status.HTTP_400_BAD_REQUEST)
    active = data.get("is_active", user.is_active)
    if request.user.pk == user.pk and (not active or role != "Admin"):
        return Response({"detail": "You cannot deactivate or remove your own Admin access."}, status=status.HTTP_400_BAD_REQUEST)
    was_admin = StoreRolePermission().is_admin(user)
    if was_admin and (not active or role != "Admin"):
        remaining = User.objects.filter(is_active=True).filter(
            Q(is_superuser=True) | Q(groups__name="Admin")
        ).exclude(pk=user.pk).distinct().exists()
        if not remaining:
            return Response({"detail": "Keep at least one active Admin account."}, status=status.HTTP_400_BAD_REQUEST)

    if "username" in data:
        username = str(data["username"]).strip()
        if not username or User.objects.exclude(pk=user.pk).filter(username=username).exists():
            return Response({"username": ["Enter a unique username."]}, status=status.HTTP_400_BAD_REQUEST)
        user.username = username
    for field in ("first_name", "last_name", "email"):
        if field in data:
            setattr(user, field, str(data[field]).strip())
    user.is_active = bool(active)
    user.save()
    group, _ = Group.objects.get_or_create(name=role)
    user.groups.set([group])
    return Response(_user_data(user))
