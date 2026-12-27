import io
import tempfile
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from django.utils import timezone
from PIL import Image
from rest_framework import status
from rest_framework.test import APIClient

from .email_utils import generate_otp
from .models import EmailVerification

User = get_user_model()


def _make_png(name='avatar.png', size=(32, 32), color=(79, 70, 229)):
    buf = io.BytesIO()
    Image.new('RGB', size, color=color).save(buf, format='PNG')
    buf.seek(0)
    return SimpleUploadedFile(name, buf.read(), content_type='image/png')


class OTPGenerationTestCase(TestCase):
    """Test OTP generation utility."""

    def test_otp_generation_length(self):
        self.assertEqual(len(generate_otp()), 6)

    def test_otp_is_numeric(self):
        self.assertTrue(generate_otp().isdigit())

    def test_otp_uniqueness(self):
        otps = {generate_otp() for _ in range(10)}
        self.assertGreater(len(otps), 1)


@override_settings(EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend')
class AuthFlowAPITestCase(TestCase):
    """Test registration, OTP verification, lockout, resend, login, logout, and /me/."""

    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.register_url = '/api/auth/register/'
        self.verify_url = '/api/auth/verify-email/'
        self.resend_url = '/api/auth/resend-otp/'
        self.login_url = '/api/auth/login/'
        self.logout_url = '/api/auth/logout/'
        self.me_url = '/api/auth/me/'
        self.change_pw_url = '/api/auth/change-password/'

    def _register_payload(self, username='student1', email='student1@bennett.edu.in', **overrides):
        data = {
            'username': username,
            'email': email,
            'password': 'StrongPassword123!',
            'password2': 'StrongPassword123!',
            'first_name': 'Aarav',
            'last_name': 'Sharma',
            'field_of_interest': 'tech',
        }
        data.update(overrides)
        return data

    def test_register_valid_campus_email(self):
        resp = self.client.post(self.register_url, self._register_payload(email='UPPER@Bennett.EDU.IN'), format='json')
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(username='student1')
        self.assertEqual(user.email, 'upper@bennett.edu.in')
        self.assertFalse(user.campus_verified)
        self.assertEqual(EmailVerification.objects.filter(user=user, is_verified=False).count(), 1)

    def test_register_rejects_non_campus_email(self):
        resp = self.client.post(self.register_url, self._register_payload(email='user@gmail.com'), format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('email', resp.data)

    def test_register_rejects_case_insensitive_duplicate_email(self):
        self.client.post(self.register_url, self._register_payload(username='u1', email='dup@bennett.edu.in'), format='json')
        resp = self.client.post(self.register_url, self._register_payload(username='u2', email='DUP@bennett.edu.in'), format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('email', resp.data)

    def test_register_rejects_mismatched_passwords(self):
        resp = self.client.post(self.register_url, self._register_payload(password2='Mismatch123!'), format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('password2', resp.data)

    def test_verify_email_and_login_by_email_and_username(self):
        self.client.post(self.register_url, self._register_payload(), format='json')
        user = User.objects.get(username='student1')
        otp = EmailVerification.objects.get(user=user).otp_code

        # Unverified user cannot log in
        unverified_login = self.client.post(
            self.login_url,
            {'email': 'student1@bennett.edu.in', 'password': 'StrongPassword123!'},
            format='json',
        )
        self.assertEqual(unverified_login.status_code, status.HTTP_403_FORBIDDEN)

        # Verify OTP -> returns tokens
        verify_resp = self.client.post(
            self.verify_url,
            {'email': 'student1@bennett.edu.in', 'otp_code': otp},
            format='json',
        )
        self.assertEqual(verify_resp.status_code, status.HTTP_200_OK)
        self.assertIn('access', verify_resp.data)
        self.assertIn('refresh', verify_resp.data)

        # Login with email works
        email_login = self.client.post(
            self.login_url,
            {'email': 'STUDENT1@bennett.edu.in', 'password': 'StrongPassword123!'},
            format='json',
        )
        self.assertEqual(email_login.status_code, status.HTTP_200_OK)

        # Login with username works
        username_login = self.client.post(
            self.login_url,
            {'username': 'student1', 'password': 'StrongPassword123!'},
            format='json',
        )
        self.assertEqual(username_login.status_code, status.HTTP_200_OK)

        # Logout blacklists refresh token
        access = username_login.data['access']
        refresh = username_login.data['refresh']
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access}')
        logout_resp = self.client.post(self.logout_url, {'refresh': refresh}, format='json')
        self.assertEqual(logout_resp.status_code, status.HTTP_200_OK)

        # Reusing blacklisted refresh token fails
        refresh_resp = self.client.post('/api/auth/token/refresh/', {'refresh': refresh}, format='json')
        self.assertEqual(refresh_resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_verify_email_expired_otp(self):
        user = User.objects.create_user(
            username='expuser',
            email='exp@bennett.edu.in',
            password='StrongPassword123!',
            field_of_interest='academics',
        )
        ev = EmailVerification.objects.create(user=user, otp_code='123456')
        EmailVerification.objects.filter(pk=ev.pk).update(created_at=timezone.now() - timedelta(minutes=15))

        resp = self.client.post(self.verify_url, {'email': user.email, 'otp_code': '123456'}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        errors = resp.data.get('non_field_errors', [])
        self.assertTrue(any('expired' in str(msg).lower() for msg in errors))

    @override_settings(OTP_MAX_ATTEMPTS=3)
    def test_verify_email_attempt_lockout(self):
        user = User.objects.create_user(
            username='lockuser',
            email='lock@bennett.edu.in',
            password='StrongPassword123!',
            field_of_interest='academics',
        )
        ev = EmailVerification.objects.create(user=user, otp_code='654321')

        for _ in range(3):
            resp = self.client.post(self.verify_url, {'email': user.email, 'otp_code': '000000'}, format='json')
            self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

        ev.refresh_from_db()
        self.assertEqual(ev.attempts, 3)

        # Even valid OTP is now locked out
        locked = self.client.post(self.verify_url, {'email': user.email, 'otp_code': '654321'}, format='json')
        self.assertEqual(locked.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(any('too many' in str(msg).lower() for msg in locked.data.get('non_field_errors', [])))

    def test_resend_otp_cooldown_and_neutral_response(self):
        # Non-existent email returns neutral 200
        neutral = self.client.post(self.resend_url, {'email': 'nobody@bennett.edu.in'}, format='json')
        self.assertEqual(neutral.status_code, status.HTTP_200_OK)

        user = User.objects.create_user(
            username='resenduser',
            email='resend@bennett.edu.in',
            password='StrongPassword123!',
            field_of_interest='tech',
        )
        EmailVerification.objects.create(user=user, otp_code='111111', last_sent_at=timezone.now())

        # Immediate resend hits cooldown 429
        cooldown_resp = self.client.post(self.resend_url, {'email': user.email}, format='json')
        self.assertEqual(cooldown_resp.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

    def test_me_profile_update_and_avatar_validation(self):
        user = User.objects.create_user(
            username='meuser',
            email='me@bennett.edu.in',
            password='StrongPassword123!',
            field_of_interest='tech',
            campus_verified=True,
        )
        self.client.force_authenticate(user)

        with tempfile.TemporaryDirectory() as tmpdir:
            with override_settings(MEDIA_ROOT=tmpdir):
                resp = self.client.patch(
                    self.me_url,
                    {
                        'bio': 'Building campus tools',
                        'department': 'CSE',
                        'year_of_study': 3,
                        'avatar': _make_png(),
                    },
                    format='multipart',
                )
                self.assertEqual(resp.status_code, status.HTTP_200_OK)
                self.assertEqual(resp.data['bio'], 'Building campus tools')
                self.assertEqual(resp.data['department'], 'CSE')
                self.assertEqual(resp.data['year_of_study'], 3)
                self.assertTrue(resp.data['avatar'])

                # Reject spoofed fake PNG
                fake = SimpleUploadedFile('evil.png', b'not an image', content_type='image/png')
                bad = self.client.patch(self.me_url, {'avatar': fake}, format='multipart')
                self.assertEqual(bad.status_code, status.HTTP_400_BAD_REQUEST)

    def test_change_password(self):
        user = User.objects.create_user(
            username='pwuser',
            email='pw@bennett.edu.in',
            password='OldPassword123!',
            field_of_interest='tech',
            campus_verified=True,
        )
        self.client.force_authenticate(user)

        wrong = self.client.post(
            self.change_pw_url,
            {'old_password': 'WrongPassword!', 'new_password': 'NewPassword456!', 'new_password2': 'NewPassword456!'},
            format='json',
        )
        self.assertEqual(wrong.status_code, status.HTTP_400_BAD_REQUEST)

        ok = self.client.post(
            self.change_pw_url,
            {'old_password': 'OldPassword123!', 'new_password': 'NewPassword456!', 'new_password2': 'NewPassword456!'},
            format='json',
        )
        self.assertEqual(ok.status_code, status.HTTP_200_OK)
        user.refresh_from_db()
        self.assertTrue(user.check_password('NewPassword456!'))


class StudentDiscoveryAndFollowAPITestCase(TestCase):
    """Test public profiles (no PII email leak), search/filtering, and follow toggle."""

    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.alice = User.objects.create_user(
            username='alice',
            email='alice@bennett.edu.in',
            password='StrongPassword123!',
            first_name='Alice',
            last_name='Verma',
            field_of_interest='tech',
            campus_verified=True,
        )
        self.bob = User.objects.create_user(
            username='bob',
            email='bob@bennett.edu.in',
            password='StrongPassword123!',
            first_name='Bob',
            last_name='Roy',
            field_of_interest='music',
            campus_verified=True,
        )

    def test_public_profile_never_exposes_email(self):
        list_resp = self.client.get('/api/users/')
        self.assertEqual(list_resp.status_code, status.HTTP_200_OK)
        for item in list_resp.data['results']:
            self.assertNotIn('email', item)

        detail_resp = self.client.get(f'/api/users/{self.bob.id}/')
        self.assertEqual(detail_resp.status_code, status.HTTP_200_OK)
        self.assertNotIn('email', detail_resp.data)

    def test_student_discovery_search_and_field_filter(self):
        resp = self.client.get('/api/users/', {'field': 'music'})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(resp.data['results']), 1)
        self.assertEqual(resp.data['results'][0]['username'], 'bob')

        search_resp = self.client.get('/api/users/', {'search': 'Alice'})
        self.assertEqual(search_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(search_resp.data['results']), 1)
        self.assertEqual(search_resp.data['results'][0]['username'], 'alice')

    def test_follow_unfollow_and_self_follow_blocked(self):
        self.client.force_authenticate(self.alice)

        self_follow = self.client.post(f'/api/users/{self.alice.id}/follow/')
        self.assertEqual(self_follow.status_code, status.HTTP_400_BAD_REQUEST)

        follow_resp = self.client.post(f'/api/users/{self.bob.id}/follow/')
        self.assertEqual(follow_resp.status_code, status.HTTP_201_CREATED)
        self.assertTrue(follow_resp.data['is_following'])
        self.assertEqual(follow_resp.data['followers_count'], 1)

        # Idempotent re-follow
        again = self.client.post(f'/api/users/{self.bob.id}/follow/')
        self.assertEqual(again.status_code, status.HTTP_200_OK)
        self.assertEqual(again.data['followers_count'], 1)

        # Followers list reflects Alice
        followers_resp = self.client.get(f'/api/users/{self.bob.id}/followers/')
        self.assertEqual(followers_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(followers_resp.data['results'][0]['username'], 'alice')
        self.assertNotIn('email', followers_resp.data['results'][0])

        # Unfollow
        unfollow_resp = self.client.delete(f'/api/users/{self.bob.id}/follow/')
        self.assertEqual(unfollow_resp.status_code, status.HTTP_200_OK)
        self.assertFalse(unfollow_resp.data['is_following'])
        self.assertEqual(unfollow_resp.data['followers_count'], 0)
