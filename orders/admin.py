from django.contrib import admin
from .models import Customer, PaymentRecord, SofaOrder

@admin.register(Customer)
class CustomerAdmin(admin.ModelAdmin):
    list_display = ("name", "phone", "email", "created_at")
    search_fields = ("name", "phone", "email")


@admin.register(SofaOrder)
class SofaOrderAdmin(admin.ModelAdmin):
    list_display = ("id", "customer", "sofa_category", "order_status", "payment_status", "expected_delivery_date")
    list_filter = ("order_status", "payment_status", "sofa_category")
    search_fields = ("customer__name", "customer__phone", "id")


@admin.register(PaymentRecord)
class PaymentRecordAdmin(admin.ModelAdmin):
    list_display = ("order", "payment_type", "amount", "recorded_by", "created_at")
    list_filter = ("payment_type", "created_at")
    search_fields = ("order__customer__name", "order__id", "recorded_by__username")
    readonly_fields = ("idempotency_key", "created_at")
