from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("jobs", views.JobPostingViewSet)
router.register("candidates", views.CandidateViewSet)
router.register("applications", views.ApplicationViewSet)
router.register("interviews", views.InterviewViewSet)

urlpatterns = router.urls
