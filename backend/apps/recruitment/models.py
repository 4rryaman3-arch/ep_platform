from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from apps.core.models import TimeStampedModel


class JobPosting(TimeStampedModel):
    STATUS_CHOICES = [("draft", "Draft"), ("open", "Open"), ("on_hold", "On hold"), ("closed", "Closed")]
    TYPE_CHOICES = [
        ("full_time", "Full time"), ("part_time", "Part time"),
        ("contract", "Contract"), ("internship", "Internship"),
    ]

    title = models.CharField(max_length=160)
    department = models.ForeignKey("core.Department", null=True, blank=True, on_delete=models.SET_NULL)
    location = models.CharField(max_length=120, blank=True)
    employment_type = models.CharField(max_length=20, choices=TYPE_CHOICES, default="full_time")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="draft")
    openings = models.PositiveIntegerField(default=1)
    salary_min = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    salary_max = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    hiring_manager = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="managed_jobs"
    )
    description = models.TextField(blank=True)
    closing_date = models.DateField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.title


class Candidate(TimeStampedModel):
    SOURCE_CHOICES = [
        ("website", "Company website"), ("referral", "Referral"), ("linkedin", "LinkedIn"),
        ("job_board", "Job board"), ("agency", "Agency"), ("other", "Other"),
    ]

    first_name = models.CharField(max_length=80)
    last_name = models.CharField(max_length=80)
    email = models.EmailField(unique=True)
    phone = models.CharField(max_length=30, blank=True)
    current_title = models.CharField(max_length=120, blank=True)
    experience_years = models.PositiveIntegerField(default=0)
    skills = models.CharField(max_length=500, blank=True, help_text="Comma separated")
    source = models.CharField(max_length=20, choices=SOURCE_CHOICES, default="website")
    resume_url = models.URLField(blank=True)
    notes = models.TextField(blank=True)

    class Meta:
        ordering = ["last_name", "first_name"]

    @property
    def full_name(self):
        return f"{self.first_name} {self.last_name}"

    def __str__(self):
        return self.full_name


class Application(TimeStampedModel):
    STAGE_CHOICES = [
        ("applied", "Applied"), ("screening", "Screening"), ("interview", "Interview"),
        ("offer", "Offer"), ("hired", "Hired"), ("rejected", "Rejected"),
    ]

    job = models.ForeignKey(JobPosting, on_delete=models.CASCADE, related_name="applications")
    candidate = models.ForeignKey(Candidate, on_delete=models.CASCADE, related_name="applications")
    stage = models.CharField(max_length=20, choices=STAGE_CHOICES, default="applied")
    rating = models.PositiveSmallIntegerField(
        null=True, blank=True, validators=[MinValueValidator(1), MaxValueValidator(5)]
    )
    expected_salary = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    notes = models.TextField(blank=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["job", "candidate"], name="unique_application_per_job")
        ]

    def __str__(self):
        return f"{self.candidate} → {self.job}"


class Interview(TimeStampedModel):
    MODE_CHOICES = [("onsite", "On-site"), ("video", "Video"), ("phone", "Phone")]
    RESULT_CHOICES = [("pending", "Pending"), ("pass", "Pass"), ("fail", "Fail"), ("no_show", "No show")]

    application = models.ForeignKey(Application, on_delete=models.CASCADE, related_name="interviews")
    round_name = models.CharField(max_length=80, default="Interview")
    scheduled_at = models.DateTimeField()
    duration_minutes = models.PositiveIntegerField(default=60)
    mode = models.CharField(max_length=20, choices=MODE_CHOICES, default="video")
    interviewer = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="interviews"
    )
    result = models.CharField(max_length=20, choices=RESULT_CHOICES, default="pending")
    feedback = models.TextField(blank=True)

    class Meta:
        ordering = ["-scheduled_at"]

    def __str__(self):
        return f"{self.round_name} – {self.application}"
