from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import User


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    list_display = ("email", "username", "role", "email_verified", "is_staff", "is_active")
    list_filter = ("role", "email_verified", "is_staff", "is_active")
    search_fields = ("email", "username", "phone_number")
