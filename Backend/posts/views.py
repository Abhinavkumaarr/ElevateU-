from django.db.models import BooleanField, Exists, OuterRef, Value
from django.shortcuts import get_object_or_404
from rest_framework import generics, parsers, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from core.permissions import IsOwnerOrReadOnly
from engagement.models import Comment, Follow, Like
from engagement.serializers import CommentSerializer
from .models import Achievement, Post
from .serializers import AchievementSerializer, PostSerializer


def _annotated_posts(request_user):
    qs = Post.objects.select_related('user').all()
    if request_user and request_user.is_authenticated:
        qs = qs.annotate(
            is_liked_by_user=Exists(
                Like.objects.filter(user=request_user, post_id=OuterRef('pk'))
            )
        )
    else:
        qs = qs.annotate(is_liked_by_user=Value(False, output_field=BooleanField()))
    return qs


class PostListCreateAPIView(generics.ListCreateAPIView):
    serializer_class = PostSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]
    parser_classes = [parsers.JSONParser, parsers.MultiPartParser, parsers.FormParser]
    search_fields = ['title', 'description', 'category', 'user__username', 'user__first_name', 'user__last_name']
    ordering_fields = ['created_at', 'like_count', 'comment_count']
    ordering = ['-created_at']

    def get_queryset(self):
        qs = _annotated_posts(self.request.user)
        category = self.request.query_params.get('category')
        user_id = self.request.query_params.get('user')
        feed = self.request.query_params.get('feed')

        if category and category.lower() != 'all':
            qs = qs.filter(category__iexact=category.strip())
        if user_id:
            try:
                qs = qs.filter(user_id=int(user_id))
            except ValueError:
                return qs.none()
        if feed == 'following' and self.request.user.is_authenticated:
            following_ids = Follow.objects.filter(follower=self.request.user).values_list(
                'following_id', flat=True
            )
            qs = qs.filter(user_id__in=following_ids)
        return qs

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class PostDetailAPIView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = PostSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly, IsOwnerOrReadOnly]
    parser_classes = [parsers.JSONParser, parsers.MultiPartParser, parsers.FormParser]
    owner_field = 'user'

    def get_queryset(self):
        return _annotated_posts(self.request.user)


class PostLikeAPIView(APIView):
    """Idempotent like (POST) and unlike (DELETE) for a post.

    Post.like_count is maintained solely by engagement.signals (no double-counting).
    """

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk: int):
        post = get_object_or_404(Post, pk=pk)
        _, created = Like.objects.get_or_create(user=request.user, post=post)
        post.refresh_from_db(fields=['like_count'])
        return Response(
            {
                'post_id': post.id,
                'is_liked_by_user': True,
                'like_count': post.like_count,
                'message': 'Post liked.' if created else 'Already liked.',
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

    def delete(self, request, pk: int):
        post = get_object_or_404(Post, pk=pk)
        Like.objects.filter(user=request.user, post=post).delete()
        post.refresh_from_db(fields=['like_count'])
        return Response(
            {
                'post_id': post.id,
                'is_liked_by_user': False,
                'like_count': post.like_count,
                'message': 'Post unliked.',
            },
            status=status.HTTP_200_OK,
        )


class PostCommentListCreateAPIView(generics.ListCreateAPIView):
    """List and add comments for a specific post."""

    serializer_class = CommentSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        post_id = self.kwargs['pk']
        get_object_or_404(Post, pk=post_id)
        return Comment.objects.filter(post_id=post_id).select_related('user').order_by('created_at')

    def perform_create(self, serializer):
        post = get_object_or_404(Post, pk=self.kwargs['pk'])
        serializer.save(user=self.request.user, post=post)


# ==============================================================================
# Achievements Portfolio Endpoints (/api/achievements/)
# ==============================================================================


class AchievementListCreateAPIView(generics.ListCreateAPIView):
    serializer_class = AchievementSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]
    search_fields = ['title', 'description', 'category', 'author__username']
    ordering_fields = ['created_at', 'date_achieved']
    ordering = ['-created_at']

    def get_queryset(self):
        qs = Achievement.objects.select_related('author').all()
        category = self.request.query_params.get('category')
        author_id = self.request.query_params.get('author')
        mine = self.request.query_params.get('mine')

        if category and category.lower() != 'all':
            qs = qs.filter(category__iexact=category.strip())
        if author_id:
            try:
                qs = qs.filter(author_id=int(author_id))
            except ValueError:
                return qs.none()
        if mine and mine.lower() in ('true', '1') and self.request.user.is_authenticated:
            qs = qs.filter(author=self.request.user)
        return qs

    def perform_create(self, serializer):
        serializer.save(author=self.request.user)


class AchievementDetailAPIView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = AchievementSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly, IsOwnerOrReadOnly]
    queryset = Achievement.objects.select_related('author').all()
    owner_field = 'author'
