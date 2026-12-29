from decimal import Decimal

from django.db.models import Sum
from rest_framework import serializers
from .models import Customer, PaymentRecord, SofaOrder


class CustomerSerializer(serializers.ModelSerializer):
    orders_count = serializers.IntegerField(read_only=True)
    class Meta:
        model = Customer
        fields = ["id", "name", "phone", "email", "address", "created_at", "orders_count"]
        read_only_fields = ["id", "created_at"]


class SofaOrderSerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source="customer.name", read_only=True)
    customer_phone = serializers.CharField(source="customer.phone", read_only=True)
    created_by = serializers.CharField(source="created_by.username", read_only=True)
    amount_paid = serializers.SerializerMethodField()
    balance_due = serializers.SerializerMethodField()
    advance_paid = serializers.SerializerMethodField()

    class Meta:
        model = SofaOrder
        fields = [
            "id", "customer", "customer_name", "customer_phone", "created_by", "sofa_category",
            "customization", "quantity", "total_price", "order_status",
            "payment_status", "amount_paid", "advance_paid", "balance_due", "expected_delivery_date", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_by", "payment_status", "amount_paid", "advance_paid", "balance_due", "created_at", "updated_at"]

    def _amount_paid(self, obj):
        if hasattr(obj, "amount_paid"):
            return obj.amount_paid or Decimal("0.00")
        return obj.payments.aggregate(total=Sum("amount"))["total"] or Decimal("0.00")

    def get_amount_paid(self, obj):
        return self._amount_paid(obj)

    def get_advance_paid(self, obj):
        return obj.payments.filter(payment_type=PaymentRecord.PaymentType.ADVANCE).aggregate(total=Sum("amount"))["total"] or Decimal("0.00")

    def get_balance_due(self, obj):
        return max(Decimal(obj.total_price) - self._amount_paid(obj), Decimal("0.00"))

    def validate_total_price(self, value):
        instance = getattr(self, "instance", None)
        if instance and value < self._amount_paid(instance):
            raise serializers.ValidationError("Total price cannot be less than payments already received.")
        return value

    def update(self, instance, validated_data):
        instance = super().update(instance, validated_data)
        received = self._amount_paid(instance)
        if received:
            instance.payment_status = (
                SofaOrder.PaymentStatus.PAID if received >= instance.total_price else SofaOrder.PaymentStatus.PARTIAL
            )
            instance.save(update_fields=["payment_status", "updated_at"])
        return instance


class PaymentRecordSerializer(serializers.ModelSerializer):
    recorded_by = serializers.CharField(source="recorded_by.username", read_only=True)

    class Meta:
        model = PaymentRecord
        fields = ["id", "payment_type", "amount", "recorded_by", "created_at"]
        read_only_fields = fields
