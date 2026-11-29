# backend/payments/urls.py
from django.urls import path

from .views import InitializeSubscriptionView, PaystackWebhookView

urlpatterns = [
    path("initialize/", InitializeSubscriptionView.as_view(), name="paystack-initialize"),
    path("webhook/", PaystackWebhookView.as_view(), name="paystack-webhook"),
]