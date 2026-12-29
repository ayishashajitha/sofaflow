import uuid

from django.db import models
from django.conf import settings


class Customer(models.Model):
    name = models.CharField(max_length=120)
    phone = models.CharField(max_length=20)
    email = models.EmailField(blank=True)
    address = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return f"{self.name} ({self.phone})"


class SofaOrder(models.Model):
    class SofaCategory(models.TextChoices):
        SECTIONAL = "sectional", "Sectional"
        CORNER_SOFA = "corner_sofa", "Corner sofa"
        L_SHAPE_SOFA = "l_shape_sofa", "L shape sofa"
        SOFA_BED = "sofa_bed", "Sofa bed"
        SOFA_CUM_BED = "sofa_cum_bed", "Sofa cum bed"
        RECLINER = "recliner", "Recliner"
        LOVESEAT = "loveseat", "Loveseat"
        WOODEN_SOFA = "wooden_sofa", "Wooden sofa"
        CUSTOM = "custom", "Custom design"
        OTHER = "other", "Other"

    class OrderStatus(models.TextChoices):
        PENDING = "pending", "Pending"
        IN_PROGRESS = "in_progress", "In progress"
        COMPLETED = "completed", "Completed"
        DELIVERED = "delivered", "Delivered"

    class PaymentStatus(models.TextChoices):
        PENDING = "pending", "Pending"
        PARTIAL = "partial", "Partially paid"
        PAID = "paid", "Paid"

    customer = models.ForeignKey(Customer, on_delete=models.PROTECT, related_name="orders")
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="sofa_orders"
    )
    sofa_category = models.CharField(max_length=20, choices=SofaCategory.choices)
    customization = models.TextField(blank=True)
    quantity = models.PositiveIntegerField(default=1)
    total_price = models.DecimalField(max_digits=10, decimal_places=2)
    order_status = models.CharField(max_length=20, choices=OrderStatus.choices, default=OrderStatus.PENDING)
    payment_status = models.CharField(max_length=20, choices=PaymentStatus.choices, default=PaymentStatus.PENDING)
    expected_delivery_date = models.DateField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Order #{self.pk} — {self.customer.name}"


class PaymentRecord(models.Model):
    class PaymentType(models.TextChoices):
        ADVANCE = "advance", "Advance payment"
        BALANCE = "balance", "Balance payment"

    order = models.ForeignKey(SofaOrder, on_delete=models.CASCADE, related_name="payments")
    payment_type = models.CharField(max_length=12, choices=PaymentType.choices)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    idempotency_key = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    recorded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="sofa_payments"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "pk"]
        constraints = [models.CheckConstraint(condition=models.Q(amount__gt=0), name="payment_amount_positive")]

    def __str__(self):
        return f"{self.get_payment_type_display()} ₹{self.amount} for order #{self.order_id}"
