"""
URL configuration for config project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/6.1/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.urls import include, path
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from orders.views import customers_page, dashboard_page, login_page, new_order_page, orders_page, reports_page, settings_page

urlpatterns = [
    path('admin/', admin.site.urls),
    path('login/', login_page, name='login-page'),
    path('', dashboard_page, name='dashboard-page'),
    path('orders/', orders_page, name='orders-page'),
    path('customers/', customers_page, name='customers-page'),
    path('new-order/', new_order_page, name='new-order-page'),
    path('reports/', reports_page, name='reports-page'),
    path('settings/', settings_page, name='settings-page'),
    path('api/auth/token/', TokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('api/auth/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('api/', include('orders.urls')),
]
