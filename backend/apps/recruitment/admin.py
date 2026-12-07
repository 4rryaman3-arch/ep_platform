from django.contrib import admin

from .models import Application, Candidate, Interview, JobPosting

admin.site.register(JobPosting, list_display=("title", "department", "status", "openings", "created_at"))
admin.site.register(Candidate, list_display=("first_name", "last_name", "email", "source"))
admin.site.register(Application, list_display=("candidate", "job", "stage", "rating"))
admin.site.register(Interview, list_display=("application", "round_name", "scheduled_at", "result"))
