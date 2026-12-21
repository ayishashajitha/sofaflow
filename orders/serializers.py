from rest_framework import serializers
from .models import Customer, SofaOrder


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

    class Meta:
        model = SofaOrder
        fields = [
            "id", "customer", "customer_name", "customer_phone", "created_by", "sofa_category",
            "customization", "quantity", "total_price", "order_status",
            "payment_status", "expected_delivery_date", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_by", "created_at", "updated_at"]
