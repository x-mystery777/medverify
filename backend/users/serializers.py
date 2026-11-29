from django.contrib.auth import get_user_model
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

User = get_user_model()


class UserRegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    role = serializers.ChoiceField(
        choices=[User.Role.PATIENT, User.Role.PHARMACY],
        default=User.Role.PATIENT,
        required=False,
    )

    class Meta:
        model = User
        fields = ["id", "email", "username", "phone_number", "password", "role"]
        extra_kwargs = {"username": {"required": False, "allow_blank": True}}

    def create(self, validated_data):
        email = validated_data["email"].strip().lower()
        username = validated_data.get("username") or email.split("@")[0]
        # Ensure unique username fallback if needed
        base_username = username
        counter = 1
        while User.objects.filter(username=username).exists():
            username = f"{base_username}_{counter}"
            counter += 1

        user = User.objects.create_user(
            email=email,
            username=username,
            phone_number=validated_data.get("phone_number", ""),
            password=validated_data["password"],
            role=validated_data.get("role", User.Role.PATIENT),
            is_active=False,
            email_verified=False,
        )
        return user


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        email = attrs.get(User.USERNAME_FIELD, "")
        password = attrs.get("password", "")
        user = User.objects.filter(email__iexact=email).first()
        if (
            user
            and not user.email_verified
            and user.check_password(password)
        ):
            raise serializers.ValidationError(
                {"detail": "Verify your email address before signing in."}
            )

        data = super().validate(attrs)
        data["user"] = {
            "id": self.user.id,
            "email": self.user.email,
            "role": self.user.role,
            "phone_number": self.user.phone_number,
        }
        return data


class EmailCodeSerializer(serializers.Serializer):
    email = serializers.EmailField()
    code = serializers.CharField(min_length=6, max_length=6, trim_whitespace=True)


class ResendEmailCodeSerializer(serializers.Serializer):
    email = serializers.EmailField()