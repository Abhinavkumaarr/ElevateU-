from io import StringIO

from django.core.cache import cache
from django.core.management import call_command
from django.db import IntegrityError, transaction
from django.test import TestCase, override_settings
from rest_framework import status
from rest_framework.test import APIClient

from engagement.models import Comment, Follow, Like
from posts.models import Post
from users.models import CustomUser
from .models import Endorsement, UserFieldRanking
from .services import calculate_all_rankings


class CoreHealthAndLeaderboardAPITestCase(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.admin = CustomUser.objects.create_superuser(
            username='admin',
            email='admin@bennett.edu.in',
            password='StrongAdminPassword123!',
            field_of_interest='tech',
        )
        self.alice = CustomUser.objects.create_user(
            username='alice',
            email='alice@bennett.edu.in',
            password='StrongPassword123!',
            field_of_interest='tech',
            campus_verified=True,
        )
        self.bob = CustomUser.objects.create_user(
            username='bob',
            email='bob@bennett.edu.in',
            password='StrongPassword123!',
            field_of_interest='tech',
            campus_verified=True,
        )
        self.carol = CustomUser.objects.create_user(
            username='carol',
            email='carol@bennett.edu.in',
            password='StrongPassword123!',
            field_of_interest='academics',
            campus_verified=True,
        )

    def test_health_endpoint_checks_database(self):
        resp = self.client.get('/api/health/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.json(), {'status': 'ok', 'database': 'ok'})

    @override_settings(
        LEADERBOARD_WEIGHT_LIKE=2,
        LEADERBOARD_WEIGHT_COMMENT=3,
        LEADERBOARD_WEIGHT_FOLLOW=5,
    )
    def test_leaderboard_scoring_ties_no_email_and_stale_cleanup(self):
        post_alice = Post.objects.create(user=self.alice, title='AI Paper', category='tech')
        post_bob = Post.objects.create(user=self.bob, title='Web App', category='tech')

        # Alice: 2 likes (4) + 1 comment (3) + 1 follower (5) = 12
        Like.objects.create(user=self.bob, post=post_alice)
        Like.objects.create(user=self.carol, post=post_alice)
        Comment.objects.create(user=self.bob, post=post_alice, text='Great work!')
        Follow.objects.create(follower=self.carol, following=self.alice)

        # Bob: 1 like (2) + 0 comments (0) + 1 follower (5) = 7
        Like.objects.create(user=self.alice, post=post_bob)
        Follow.objects.create(follower=self.alice, following=self.bob)

        calculate_all_rankings()

        resp = self.client.get('/api/leaderboard/', {'field': 'tech', 'period': 'all_time', 'limit': '10'})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        results = resp.data['results']
        self.assertEqual(len(results), 2)
        self.assertEqual(results[0]['user']['username'], 'alice')
        self.assertEqual(results[0]['score'], 12)
        self.assertEqual(results[0]['rank'], 1)
        self.assertEqual(results[1]['user']['username'], 'bob')
        self.assertEqual(results[1]['score'], 7)
        self.assertEqual(results[1]['rank'], 2)

        # Public leaderboard NEVER exposes student email
        for entry in results:
            self.assertNotIn('email', entry)
            self.assertNotIn('email', entry['user'])

        # Remove Bob's post and follow -> recalculation clears stale row
        post_bob.delete()
        Follow.objects.filter(following=self.bob).delete()
        calculate_all_rankings()
        self.assertFalse(UserFieldRanking.objects.filter(user=self.bob, field='tech', period='all_time').exists())

    def test_leaderboard_invalid_params_return_400(self):
        self.assertEqual(
            self.client.get('/api/leaderboard/', {'limit': 'abc'}).status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.get('/api/leaderboard/', {'field': 'unknown'}).status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.get('/api/leaderboard/', {'period': 'decade'}).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_recalculate_endpoint_is_admin_only(self):
        self.client.force_authenticate(self.alice)
        self.assertEqual(self.client.post('/api/rankings/calculate/').status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(self.admin)
        resp = self.client.post('/api/rankings/calculate/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertIn('entries_updated', resp.data)

    def test_recalculate_management_command(self):
        out = StringIO()
        call_command('recalculate_leaderboard', stdout=out)
        self.assertIn('Leaderboard updated', out.getvalue())

    def test_endorsements_crud_and_self_endorse_constraint(self):
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Endorsement.objects.create(endorser=self.alice, endorsed_user=self.alice, skill='Django')

        self.client.force_authenticate(self.alice)
        self_resp = self.client.post(
            '/api/endorsements/',
            {'endorsed_user_id': self.alice.id, 'skill': 'Django'},
            format='json',
        )
        self.assertEqual(self_resp.status_code, status.HTTP_400_BAD_REQUEST)

        created = self.client.post(
            '/api/endorsements/',
            {'endorsed_user_id': self.bob.id, 'skill': 'React'},
            format='json',
        )
        self.assertEqual(created.status_code, status.HTTP_201_CREATED)
        end_id = created.data['id']
        self.assertNotIn('email', created.data['endorser'])
        self.assertNotIn('email', created.data['endorsed_user'])

        dup = self.client.post(
            '/api/endorsements/',
            {'endorsed_user_id': self.bob.id, 'skill': 'React'},
            format='json',
        )
        self.assertEqual(dup.status_code, status.HTTP_409_CONFLICT)

        # Bob cannot delete Alice's endorsement
        self.client.force_authenticate(self.bob)
        self.assertEqual(
            self.client.delete(f'/api/endorsements/{end_id}/').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Alice can delete her own endorsement
        self.client.force_authenticate(self.alice)
        self.assertEqual(
            self.client.delete(f'/api/endorsements/{end_id}/').status_code,
            status.HTTP_204_NO_CONTENT,
        )
