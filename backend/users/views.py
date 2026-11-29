# backend/users/views.py
import smtplib

from django.contrib.auth.hashers import check_password
from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import EmailVerificationOTP
from .serializers import (
    CustomTokenObtainPairSerializer,
    EmailCodeSerializer,
    ResendEmailCodeSerializer,
    UserRegisterSerializer,
)
from .verification import (
    EmailDeliveryError,
    VerificationCooldownError,
    send_verification_code,
)

User = get_user_model()


class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = UserRegisterSerializer
    permission_classes = [permissions.AllowAny]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            user = serializer.save()
            try:
                send_verification_code(user, enforce_cooldown=False)
            except (EmailDeliveryError, OSError, smtplib.SMTPException, ValueError):
                return Response(
                    {
                        "detail": (
                            "Account was created, but the verification email could not "
                            "be sent. Check SMTP configuration and request a new code."
                        )
                    },
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
        return Response(
            {
                "detail": "Account created. A verification code has been sent to your email.",
                "email": user.email,
            },
            status=status.HTTP_201_CREATED,
        )


class LoginView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer
    permission_classes = [permissions.AllowAny]


class VerifyEmailView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = EmailCodeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"].strip().lower()
        code = serializer.validated_data["code"]

        with transaction.atomic():
            record = (
                EmailVerificationOTP.objects.select_for_update()
                .select_related("user")
                .filter(user__email__iexact=email)
                .first()
            )
            if not record or not record.code_hash or not record.expires_at:
                return Response(
                    {"detail": "Invalid or expired verification code."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if record.attempts >= 5:
                return Response(
                    {"detail": "Too many incorrect attempts. Request a new code."},
                    status=status.HTTP_429_TOO_MANY_REQUESTS,
                )
            if record.expires_at <= timezone.now():
                return Response(
                    {"detail": "This code has expired. Request a new code."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if not check_password(code, record.code_hash):
                record.attempts += 1
                record.save(update_fields=["attempts"])
                return Response(
                    {"detail": "Invalid or expired verification code."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            user = record.user
            user.email_verified = True
            user.is_active = True
            user.save(update_fields=["email_verified", "is_active"])
            record.delete()

        return Response({"detail": "Email verified. You can now sign in."})


class ResendEmailCodeView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = ResendEmailCodeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"].strip().lower()
        user = User.objects.filter(email__iexact=email, email_verified=False).first()

        if user:
            try:
                send_verification_code(user)
            except VerificationCooldownError as exc:
                return Response(
                    {
                        "detail": "Please wait before requesting another code.",
                        "retry_after": exc.retry_after,
                    },
                    status=status.HTTP_429_TOO_MANY_REQUESTS,
                )
            except (EmailDeliveryError, OSError, smtplib.SMTPException, ValueError):
                return Response(
                    {"detail": "The verification email could not be sent. Check SMTP configuration."},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )

        return Response(
            {
                "detail": (
                    "If the account exists and still needs verification, a new code has been sent."
                )
            }
        )


class MeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        return Response(
            {
                "id": user.id,
                "email": user.email,
                "role": user.role,
                "phone_number": user.phone_number,
            }
        )