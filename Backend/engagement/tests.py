from datetime import timedelta

from django.contrib.contenttypes.models import ContentType
from django.core.cache import cache
from django.db import IntegrityError, transaction
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from posts.models import Post
from users.models import CustomUser
from .models import Engagement, Event, Follow, Notification, Skill


class EngagementAPITestCase(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.user = CustomUser.objects.create_user(
            username='alice', email='alice@bennett.edu.in', password='StrongPassword123!', field_of_interest='tech'
        )
        self.other = CustomUser.objects.create_user(
            username='bob', email='bob@bennett.edu.in', password='StrongPassword123!', field_of_interest='music'
        )
        self.list_url = reverse('engagement:list_create')

    def test_create_like_engagement(self):
        self.client.force_authenticate(self.user)
        ct = ContentType.objects.get_for_model(self.other)
        resp = self.client.post(
            self.list_url,
            {'content_type': ct.model, 'object_id': self.other.id, 'type': Engagement.LIKE},
            format='json',
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Engagement.objects.count(), 1)

    def test_create_comment_requires_text(self):
        self.client.force_authenticate(self.user)
        ct = ContentType.objects.get_for_model(self.other)
        resp = self.client.post(
            self.list_url,
            {'content_type': ct.model, 'object_id': self.other.id, 'type': Engagement.COMMENT},
            format='json',
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('comment', resp.data)

    def test_list_engagements_for_object(self):
        Engagement.objects.create(user=self.user, content_object=self.other, type=Engagement.LIKE)
        Engagement.objects.create(user=self.other, content_object=self.user, type=Engagement.COMMENT, comment='Nice')

        ct = ContentType.objects.get_for_model(self.other)
        resp = self.client.get(self.list_url, {'content_type': ct.model, 'object_id': self.other.id})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(resp.data['results']), 1)

    def test_non_owner_engagement_delete_returns_403(self):
        eng = Engagement.objects.create(user=self.user, content_object=self.other, type=Engagement.LIKE)
        self.client.force_authenticate(self.other)
        resp = self.client.delete(reverse('engagement:detail', kwargs={'pk': eng.id}))
        self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN)

    def test_self_follow_db_constraint(self):
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Follow.objects.create(follower=self.user, following=self.user)


class EventsSkillsNotificationsAPITestCase(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.alice = CustomUser.objects.create_user(
            username='alice', email='alice@bennett.edu.in', password='StrongPassword123!',
            first_name='Alice', field_of_interest='tech', campus_verified=True
        )
        self.bob = CustomUser.objects.create_user(
            username='bob', email='bob@bennett.edu.in', password='StrongPassword123!',
            first_name='Bob', field_of_interest='tech', campus_verified=True
        )
        self.charlie = CustomUser.objects.create_user(
            username='charlie', email='charlie@bennett.edu.in', password='StrongPassword123!',
            first_name='Charlie', field_of_interest='academics', campus_verified=True
        )

    def test_events_crud_permissions_and_capacity(self):
        self.client.force_authenticate(self.alice)
        start = timezone.now() + timedelta(days=3)
        created = self.client.post(
            '/api/events/',
            {
                'title': 'AI Workshop',
                'description': 'Hands-on session',
                'category': 'tech',
                'start_at': start.isoformat(),
                'location': 'Auditorium A',
                'capacity': 1,
            },
            format='json',
        )
        self.assertEqual(created.status_code, status.HTTP_201_CREATED)
        event_id = created.data['id']
        self.assertNotIn('email', created.data['organizer'])

        # Non-organizer cannot edit/delete event
        self.client.force_authenticate(self.bob)
        self.assertEqual(
            self.client.patch(f'/api/events/{event_id}/', {'title': 'Hacked'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Bob registers (fills capacity=1) and organizer gets notification
        reg = self.client.post(f'/api/events/{event_id}/register/')
        self.assertEqual(reg.status_code, status.HTTP_201_CREATED)
        self.assertEqual(reg.data['attendees_count'], 1)
        self.assertTrue(
            Notification.objects.filter(recipient=self.alice, notification_type='event', target_event_id=event_id).exists()
        )

        # Charlie blocked by capacity
        self.client.force_authenticate(self.charlie)
        full = self.client.post(f'/api/events/{event_id}/register/')
        self.assertEqual(full.status_code, status.HTTP_400_BAD_REQUEST)

        # Bob appears in my-registrations, then cancels
        self.client.force_authenticate(self.bob)
        mine = self.client.get('/api/events/my-registrations/')
        self.assertEqual(len(mine.data['results']), 1)
        cancel = self.client.delete(f'/api/events/{event_id}/register/')
        self.assertEqual(cancel.status_code, status.HTTP_200_OK)
        self.assertEqual(cancel.data['attendees_count'], 0)

        # Now Charlie can register
        self.client.force_authenticate(self.charlie)
        self.assertEqual(self.client.post(f'/api/events/{event_id}/register/').status_code, status.HTTP_201_CREATED)

    def test_skills_and_endorsement_rules(self):
        self.client.force_authenticate(self.alice)
        s = self.client.post(
            '/api/skills/',
            {'name': 'Python', 'category': 'technical', 'level': 8},
            format='json',
        )
        self.assertEqual(s.status_code, status.HTTP_201_CREATED)
        skill_id = s.data['id']

        # Duplicate skill rejected
        dup = self.client.post('/api/skills/', {'name': 'python', 'category': 'technical', 'level': 5}, format='json')
        self.assertEqual(dup.status_code, status.HTTP_400_BAD_REQUEST)

        # Self-endorsement blocked
        self.assertEqual(self.client.post(f'/api/skills/{skill_id}/endorse/').status_code, status.HTTP_400_BAD_REQUEST)

        # Out-of-bounds level rejected by DB constraint
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Skill.objects.create(user=self.bob, name='Rust', level=15)

        # Bob endorses Alice's skill -> count=1 + notification
        self.client.force_authenticate(self.bob)
        end = self.client.post(f'/api/skills/{skill_id}/endorse/')
        self.assertEqual(end.status_code, status.HTTP_201_CREATED)
        self.assertEqual(end.data['endorsements'], 1)
        self.assertTrue(
            Notification.objects.filter(recipient=self.alice, notification_type='endorsement').exists()
        )

        # Unendorse decrements cleanly
        rem = self.client.delete(f'/api/skills/{skill_id}/endorse/')
        self.assertEqual(rem.status_code, status.HTTP_200_OK)
        self.assertEqual(rem.data['endorsements'], 0)

    def test_notifications_scoped_to_recipient(self):
        post = Post.objects.create(user=self.alice, title='My Post', description='Cool', category='tech')
        self.client.force_authenticate(self.bob)
        self.client.post(f'/api/posts/{post.id}/like/')
        self.client.post(f'/api/posts/{post.id}/comments/', {'text': 'Nice!'}, format='json')
        self.client.post(f'/api/users/{self.alice.id}/follow/')

        # Alice has 3 unread notifications
        self.client.force_authenticate(self.alice)
        unread = self.client.get('/api/notifications/unread-count/')
        self.assertEqual(unread.status_code, status.HTTP_200_OK)
        self.assertEqual(unread.data['unread_count'], 3)

        notif_list = self.client.get('/api/notifications/')
        first_id = notif_list.data['results'][0]['id']

        # Bob cannot mark Alice's notification read
        self.client.force_authenticate(self.bob)
        self.assertEqual(self.client.post(f'/api/notifications/{first_id}/read/').status_code, status.HTTP_404_NOT_FOUND)

        # Alice marks one read, then all read
        self.client.force_authenticate(self.alice)
        self.assertEqual(self.client.post(f'/api/notifications/{first_id}/read/').status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.get('/api/notifications/unread-count/').data['unread_count'], 2)
        self.assertEqual(self.client.post('/api/notifications/read-all/').status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.get('/api/notifications/unread-count/').data['unread_count'], 0)
