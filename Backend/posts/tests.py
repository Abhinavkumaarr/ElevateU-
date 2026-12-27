import io
import tempfile

from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from PIL import Image
from rest_framework import status
from rest_framework.test import APIClient

from engagement.models import Comment, Follow, Like
from users.models import CustomUser
from .models import Achievement, Post


def _make_png(name='proof.png'):
    buf = io.BytesIO()
    Image.new('RGB', (40, 40), color=(37, 99, 235)).save(buf, format='PNG')
    buf.seek(0)
    return SimpleUploadedFile(name, buf.read(), content_type='image/png')


class PostModelTestCase(TestCase):
    def setUp(self):
        self.user = CustomUser.objects.create_user(
            username='alice',
            email='alice@bennett.edu.in',
            password='StrongPassword123!',
            field_of_interest='tech',
        )

    def test_create_post(self):
        p = Post.objects.create(user=self.user, title='Hello', description='World')
        self.assertEqual(Post.objects.count(), 1)
        self.assertEqual(p.like_count, 0)
        self.assertEqual(p.comment_count, 0)

    def test_like_and_comment_update_counts(self):
        p = Post.objects.create(user=self.user, title='Hello', description='World')
        other = CustomUser.objects.create_user(
            username='bob',
            email='bob@bennett.edu.in',
            password='StrongPassword123!',
            field_of_interest='tech',
        )
        like = Like.objects.create(user=other, post=p)
        p.refresh_from_db()
        self.assertEqual(p.like_count, 1)

        comment = Comment.objects.create(user=other, post=p, text='Nice post')
        p.refresh_from_db()
        self.assertEqual(p.comment_count, 1)

        like.delete()
        comment.delete()
        p.refresh_from_db()
        self.assertEqual(p.like_count, 0)
        self.assertEqual(p.comment_count, 0)


class PostsAndAchievementsAPITestCase(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()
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
            field_of_interest='academics',
            campus_verified=True,
        )

    def test_post_crud_permissions_and_no_email_leak(self):
        self.client.force_authenticate(self.alice)
        create = self.client.post(
            '/api/posts/',
            {'title': 'Hackathon Win', 'description': 'First place!', 'category': 'tech'},
            format='json',
        )
        self.assertEqual(create.status_code, status.HTTP_201_CREATED)
        post_id = create.data['id']
        self.assertNotIn('email', create.data['user'])

        # Anonymous read works and never exposes email
        self.client.force_authenticate(None)
        public_list = self.client.get('/api/posts/')
        self.assertEqual(public_list.status_code, status.HTTP_200_OK)
        self.assertNotIn('email', public_list.data['results'][0]['user'])

        # Non-owner edit/delete returns 403 (not 500)
        self.client.force_authenticate(self.bob)
        self.assertEqual(
            self.client.patch(f'/api/posts/{post_id}/', {'title': 'Hijack'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.delete(f'/api/posts/{post_id}/').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Owner can edit & delete
        self.client.force_authenticate(self.alice)
        update = self.client.patch(f'/api/posts/{post_id}/', {'title': 'Updated Win'}, format='json')
        self.assertEqual(update.status_code, status.HTTP_200_OK)
        self.assertEqual(update.data['title'], 'Updated Win')
        self.assertEqual(self.client.delete(f'/api/posts/{post_id}/').status_code, status.HTTP_204_NO_CONTENT)

    def test_post_image_upload_validation(self):
        self.client.force_authenticate(self.alice)
        with tempfile.TemporaryDirectory() as tmpdir:
            with override_settings(MEDIA_ROOT=tmpdir):
                ok = self.client.post(
                    '/api/posts/',
                    {
                        'title': 'With Photo',
                        'description': 'Real PNG',
                        'category': 'academics',
                        'image_file': _make_png(),
                    },
                    format='multipart',
                )
                self.assertEqual(ok.status_code, status.HTTP_201_CREATED)
                self.assertTrue(ok.data['image'])

                bad = self.client.post(
                    '/api/posts/',
                    {
                        'title': 'Spoofed',
                        'description': 'Fake file',
                        'category': 'academics',
                        'image_file': SimpleUploadedFile('evil.png', b'fake', content_type='image/png'),
                    },
                    format='multipart',
                )
                self.assertEqual(bad.status_code, status.HTTP_400_BAD_REQUEST)

    def test_following_feed_like_and_comments(self):
        post_alice = Post.objects.create(user=self.alice, title='Alice Post', description='Hi', category='tech')
        Post.objects.create(user=self.bob, title='Bob Post', description='Hello', category='academics')
        Follow.objects.create(follower=self.bob, following=self.alice)

        self.client.force_authenticate(self.bob)
        feed = self.client.get('/api/posts/', {'feed': 'following'})
        self.assertEqual(feed.status_code, status.HTTP_200_OK)
        self.assertEqual(len(feed.data['results']), 1)
        self.assertEqual(feed.data['results'][0]['id'], post_alice.id)
        self.assertFalse(feed.data['results'][0]['is_liked_by_user'])

        # Like is idempotent (no double-counting)
        l1 = self.client.post(f'/api/posts/{post_alice.id}/like/')
        l2 = self.client.post(f'/api/posts/{post_alice.id}/like/')
        self.assertEqual(l1.status_code, status.HTTP_201_CREATED)
        self.assertEqual(l2.status_code, status.HTTP_200_OK)
        self.assertEqual(l2.data['like_count'], 1)

        # Annotated feed shows is_liked_by_user=True
        liked_feed = self.client.get('/api/posts/', {'feed': 'following'})
        self.assertTrue(liked_feed.data['results'][0]['is_liked_by_user'])

        # Comment create, non-owner delete 403, owner delete 204
        c = self.client.post(f'/api/posts/{post_alice.id}/comments/', {'text': 'Awesome!'}, format='json')
        self.assertEqual(c.status_code, status.HTTP_201_CREATED)
        comment_id = c.data['id']
        post_alice.refresh_from_db()
        self.assertEqual(post_alice.comment_count, 1)

        self.client.force_authenticate(self.alice)
        self.assertEqual(
            self.client.delete(f'/api/comments/{comment_id}/').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.client.force_authenticate(self.bob)
        self.assertEqual(
            self.client.delete(f'/api/comments/{comment_id}/').status_code,
            status.HTTP_204_NO_CONTENT,
        )
        post_alice.refresh_from_db()
        self.assertEqual(post_alice.comment_count, 0)

        # Unlike
        unlike = self.client.delete(f'/api/posts/{post_alice.id}/like/')
        self.assertEqual(unlike.status_code, status.HTTP_200_OK)
        self.assertEqual(unlike.data['like_count'], 0)

    def test_achievements_crud_and_permissions(self):
        self.client.force_authenticate(self.alice)
        created = self.client.post(
            '/api/achievements/',
            {'title': 'Deans List', 'category': 'academics', 'description': 'Top 5%'},
            format='json',
        )
        self.assertEqual(created.status_code, status.HTTP_201_CREATED)
        ach_id = created.data['id']
        self.assertNotIn('email', created.data['author'])

        self.client.force_authenticate(self.bob)
        self.assertEqual(
            self.client.delete(f'/api/achievements/{ach_id}/').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.client.force_authenticate(self.alice)
        self.assertEqual(
            self.client.delete(f'/api/achievements/{ach_id}/').status_code,
            status.HTTP_204_NO_CONTENT,
        )
        self.assertEqual(Achievement.objects.count(), 0)
