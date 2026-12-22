from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path


def health(_request):
    return JsonResponse({'status': 'ok', 'service': 'codexbase-django'})


admin.site.site_header = 'CodeXbase Admin Console'
admin.site.site_title = 'CodeXbase Admin'
admin.site.index_title = 'Curriculum, Relic Cards & User Login Operations'

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/health', health),
    path('api/', include('apps.accounts.urls')),
    path('api/', include('apps.curriculum.urls')),
    path('api/', include('apps.arena.urls')),
]
