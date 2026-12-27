"""Unified leaderboard calculation service (single source of truth).

Scoring formula (configurable via Django settings / env vars):
    score = (likes * LEADERBOARD_WEIGHT_LIKE)
          + (comments * LEADERBOARD_WEIGHT_COMMENT)
          + (followers * LEADERBOARD_WEIGHT_FOLLOW)
"""

from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.db.models import Count, Sum
from django.utils import timezone

from engagement.models import Follow
from posts.models import Post
from .constants import CATEGORY_KEYS, LEADERBOARD_PERIOD_KEYS
from .models import UserFieldRanking


def get_scoring_weights() -> dict[str, int]:
    return {
        'like': getattr(settings, 'LEADERBOARD_WEIGHT_LIKE', 2),
        'comment': getattr(settings, 'LEADERBOARD_WEIGHT_COMMENT', 3),
        'follow': getattr(settings, 'LEADERBOARD_WEIGHT_FOLLOW', 5),
    }


def calculate_all_rankings() -> dict[str, int]:
    """Recalculate rankings across every category + 'all' and every period."""
    fields = list(CATEGORY_KEYS) + ['all']
    updated_entries = 0
    for field in fields:
        for period in LEADERBOARD_PERIOD_KEYS:
            updated_entries += calculate_field_period_ranking(field, period)
    return {'entries_updated': updated_entries, 'fields_processed': len(fields)}


@transaction.atomic
def calculate_field_period_ranking(field: str, period: str) -> int:
    """Recalculate rankings for a single (field, period) using aggregated SQL queries."""
    weights = get_scoring_weights()
    now = timezone.now()

    if period == 'weekly':
        start_date = now - timedelta(days=7)
    elif period == 'monthly':
        start_date = now - timedelta(days=30)
    else:
        start_date = None

    posts_qs = Post.objects.all()
    follows_qs = Follow.objects.all()

    if field != 'all':
        posts_qs = posts_qs.filter(category__iexact=field)
    if start_date:
        posts_qs = posts_qs.filter(created_at__gte=start_date)
        follows_qs = follows_qs.filter(created_at__gte=start_date)

    post_stats = posts_qs.values('user_id').annotate(
        total_likes=Sum('like_count'),
        total_comments=Sum('comment_count'),
    )

    metrics: dict[int, dict[str, int]] = {}
    for row in post_stats:
        uid = row['user_id']
        metrics[uid] = {
            'likes': int(row['total_likes'] or 0),
            'comments': int(row['total_comments'] or 0),
            'follows': 0,
        }

    # Include follower counts (for 'all' include everyone who gained followers; for categories
    # include users active in that category or whose primary field_of_interest matches).
    if field == 'all':
        follower_qs = follows_qs
    else:
        follower_qs = follows_qs.filter(
            following__field_of_interest__iexact=field
        )
        if metrics:
            follower_qs = follows_qs.filter(
                following_id__in=metrics.keys()
            ) | follower_qs

    follower_stats = follower_qs.values('following_id').annotate(
        total_follows=Count('id', distinct=True)
    )
    for row in follower_stats:
        uid = row['following_id']
        entry = metrics.setdefault(uid, {'likes': 0, 'comments': 0, 'follows': 0})
        entry['follows'] = int(row['total_follows'] or 0)

    scored = []
    for uid, m in metrics.items():
        score = (
            m['likes'] * weights['like']
            + m['comments'] * weights['comment']
            + m['follows'] * weights['follow']
        )
        if score > 0:
            scored.append((uid, score, m))

    # Deterministic sort: highest score first, then lowest user_id
    scored.sort(key=lambda item: (-item[1], item[0]))

    active_ids = [item[0] for item in scored]
    UserFieldRanking.objects.filter(field=field, period=period).exclude(
        user_id__in=active_ids
    ).delete()

    # Standard competition ranking (ties share same rank)
    prev_score = None
    current_rank = 0
    for idx, (uid, score, m) in enumerate(scored, start=1):
        if score != prev_score:
            current_rank = idx
            prev_score = score
        UserFieldRanking.objects.update_or_create(
            user_id=uid,
            field=field,
            period=period,
            defaults={
                'rank': current_rank,
                'score': score,
                'total_likes': m['likes'],
                'total_comments': m['comments'],
                'total_follows': m['follows'],
            },
        )

    return len(scored)
