from django.db.models import Count
from rest_framework import serializers
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.core.mixins import AuditedModelViewSet, write_audit

from .models import Application, Candidate, Interview, JobPosting
from .serializers import (
    ApplicationSerializer,
    CandidateSerializer,
    InterviewSerializer,
    JobPostingSerializer,
)


class JobPostingViewSet(AuditedModelViewSet):
    queryset = JobPosting.objects.select_related("department", "hiring_manager").annotate(
        application_count=Count("applications")
    )
    serializer_class = JobPostingSerializer
    rbac_module = "recruitment"
    search_fields = ["title", "location", "description"]
    filterset_fields = ["status", "employment_type", "department"]
    ordering_fields = ["title", "created_at", "closing_date"]


class CandidateViewSet(AuditedModelViewSet):
    queryset = Candidate.objects.annotate(application_count=Count("applications"))
    serializer_class = CandidateSerializer
    rbac_module = "recruitment"
    search_fields = ["first_name", "last_name", "email", "skills", "current_title"]
    filterset_fields = ["source"]
    ordering_fields = ["last_name", "created_at", "experience_years"]


class ApplicationViewSet(AuditedModelViewSet):
    queryset = Application.objects.select_related("job", "candidate")
    serializer_class = ApplicationSerializer
    rbac_module = "recruitment"
    search_fields = ["candidate__first_name", "candidate__last_name", "candidate__email", "job__title"]
    filterset_fields = ["stage", "job"]
    ordering_fields = ["created_at", "rating", "stage"]

    @action(detail=True, methods=["post"])
    def move(self, request, pk=None):
        """Move an application to a different pipeline stage."""
        application = self.get_object()
        stage = request.data.get("stage")
        if stage not in dict(Application.STAGE_CHOICES):
            raise serializers.ValidationError({"stage": "Invalid stage."})
        old = application.stage
        application.stage = stage
        application.save(update_fields=["stage", "updated_at"])
        write_audit(request, "action", application, "recruitment",
                    description=f"Stage {old} → {stage}", changes={"stage": [old, stage]})
        return Response(self.get_serializer(application).data)


class InterviewViewSet(AuditedModelViewSet):
    queryset = Interview.objects.select_related("application__candidate", "application__job", "interviewer")
    serializer_class = InterviewSerializer
    rbac_module = "recruitment"
    search_fields = ["round_name", "application__candidate__first_name", "application__candidate__last_name"]
    filterset_fields = ["result", "mode", "interviewer"]
    ordering_fields = ["scheduled_at"]
