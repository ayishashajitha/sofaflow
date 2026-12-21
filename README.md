# SofaFlow

SofaFlow is a staff workspace for sofa stores to manage customer records and follow orders from creation through production, payment and delivery. It combines a Django REST Framework API with a responsive dashboard.

## What it includes

- Staff sign-in with JWT access and refresh tokens
- Separate Overview, Orders, Customers, New Order, Reports and Settings pages
- Customer directory with search, pagination, editing and customer order history
- Sofa orders with type, quantity, specifications, delivery date, price, order status and payment status; staff can edit these from the order book
- Search and filters for orders, inline status and payment updates, and CSV order reports
- Dashboard metrics for orders, production, ready orders, paid revenue and payment follow-ups
- Role-based access: Staff can view, create and update; Admins can also delete orders. Customers with orders are protected from deletion.
- Admin-only user management to create team accounts, edit roles and activate or deactivate users
- Account profile and password controls; sign-out for the current browser session
- A responsive interface using an espresso, ivory, sage and terracotta palette

## Run locally

```powershell
python -m venv venv
venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

Open `http://127.0.0.1:8000/` for Overview. The other pages are `/orders/`, `/customers/`, `/new-order/`, `/reports/` and `/settings/`. Admin users can manage team accounts in Settings. Staff can use the profile and password controls there, but cannot access user management. The Django admin remains available at `/admin/` to superusers and users with Django staff status.

## API

- `GET, POST /api/customers/` — list and add customers
- `GET, PUT, PATCH, DELETE /api/customers/<id>/` — manage one customer
- `GET, POST /api/orders/` — list and add sofa orders
- `GET, PUT, PATCH, DELETE /api/orders/<id>/` — manage one order
- `GET /api/customers/<id>/orders/` — view a customer’s order history
- `GET /api/dashboard/summary/` — dashboard metrics and weekly order activity
- `GET /api/account/` — current account and role
- `PATCH /api/account/profile/` — update profile details
- `POST /api/account/password/` — change password
- `GET, POST /api/users/` and `PATCH /api/users/<id>/` — Admin-only account management
- `POST /api/auth/token/` — obtain JWT access and refresh tokens
- `POST /api/auth/token/refresh/` — refresh an access token

Examples: `/api/orders/?search=sectional`, `/api/orders/?status=in_progress`, and `/api/customers/?search=maya`.

## Database

SQLite is the default for local development. To use MySQL, install MySQL 8.4+ and `mysqlclient`, create a separate `sofaflow_db` database and user, then set `DB_ENGINE=mysql`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, and `DB_PORT` in the environment before running migrations. Keep this project on its own database.

## Deployment note

Set a private `DJANGO_SECRET_KEY`, turn `DEBUG` off, and configure `ALLOWED_HOSTS`, HTTPS and a production database before deploying. The fallback secret key is for local development only.
