from rest_framework import serializers

from .models import Application, Candidate, Interview, JobPosting


class JobPostingSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source="department.name", default=None, read_only=True)
    hiring_manager_name = serializers.CharField(source="hiring_manager.get_full_name", default=None, read_only=True)
    application_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = JobPosting
        fields = "__all__"
        read_only_fields = ["created_by", "created_at", "updated_at"]

    def validate(self, attrs):
        lo = attrs.get("salary_min", getattr(self.instance, "salary_min", None))
        hi = attrs.get("salary_max", getattr(self.instance, "salary_max", None))
        if lo is not None and hi is not None and lo > hi:
            raise serializers.ValidationError({"salary_max": "Must be greater than or equal to minimum salary."})
        return attrs


class CandidateSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)
    application_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Candidate
        fields = "__all__"
        read_only_fields = ["created_by", "created_at", "updated_at"]


class ApplicationSerializer(serializers.ModelSerializer):
    candidate_name = serializers.CharField(source="candidate.full_name", read_only=True)
    candidate_email = serializers.CharField(source="candidate.email", read_only=True)
    job_title = serializers.CharField(source="job.title", read_only=True)

    class Meta:
        model = Application
        fields = "__all__"
        read_only_fields = ["created_by", "created_at", "updated_at"]


class InterviewSerializer(serializers.ModelSerializer):
    candidate_name = serializers.CharField(source="application.candidate.full_name", read_only=True)
    job_title = serializers.CharField(source="application.job.title", read_only=True)
    interviewer_name = serializers.CharField(source="interviewer.get_full_name", default=None, read_only=True)

    class Meta:
        model = Interview
        fields = "__all__"
        read_only_fields = ["created_by", "created_at", "updated_at"]
