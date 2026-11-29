# Backend operations

## Paystack subscriptions

Create a monthly subscription plan in the Paystack dashboard. Set
`PAYSTACK_SECRET_KEY`, `PAYSTACK_PLAN_CODE`, and
`PAYSTACK_SUBSCRIPTION_AMOUNT_NAIRA` in the backend's ignored `.env` file. The
amount must match the Paystack plan amount. Configure the Paystack webhook URL
as `https://<your-backend-host>/api/v1/payments/webhook/`.

The backend verifies webhook signatures, activates a subscription only after a
valid successful charge, and applies successful recurring invoice updates once
per transaction reference. A working public HTTPS backend URL and Paystack
test/live credentials are required for an end-to-end payment test.

## Daily maintenance on Windows

The maintenance script expires overdue reservations (restoring reserved stock)
and deactivates subscriptions past their expiry date:

```powershell
.\run_daily_maintenance.ps1
```

To run it daily with Windows Task Scheduler:

1. Create a Basic Task and choose a daily trigger.
2. Set the action to **Start a program**.
3. Program: `powershell.exe`
4. Arguments: `-NoProfile -ExecutionPolicy Bypass -File "C:\path\to\medverify\backend\run_daily_maintenance.ps1"`
5. Use the backend directory as **Start in**, then run the task once manually and verify its exit status.

For a Linux deployment, schedule `python manage.py expire_reservations` and
`python manage.py expire_subscriptions` daily using the host's scheduler instead
of the PowerShell script.
