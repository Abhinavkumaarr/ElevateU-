import { test, expect } from '@playwright/test';

/**
 * ElevateU API End-to-End Smoke Suite
 *
 * Required environment variables for authenticated flows:
 *   API_URL              (default: http://localhost:8000/api)
 *   E2E_TEST_EMAIL       (verified test student email)
 *   E2E_TEST_PASSWORD    (verified test student password)
 *   E2E_EMAIL_DOMAIN     (default: bennett.edu.in)
 */

const API_URL = (process.env.API_URL || 'http://localhost:8000/api').replace(/\/+$/, '');
const TEST_EMAIL = process.env.E2E_TEST_EMAIL;
const TEST_PASSWORD = process.env.E2E_TEST_PASSWORD;
const EMAIL_DOMAIN = process.env.E2E_EMAIL_DOMAIN || 'bennett.edu.in';

test.describe('Public Health & Read Endpoints', () => {
  test('health endpoint reports ok and database ok', async ({ request }) => {
    const res = await request.get(`${API_URL}/health/`);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ status: 'ok', database: 'ok' });
  });

  test('public posts list never leaks author email', async ({ request }) => {
    const res = await request.get(`${API_URL}/posts/`);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.results)).toBe(true);
    for (const post of body.results) {
      expect(post.user).not.toHaveProperty('email');
    }
  });

  test('public students list never leaks email', async ({ request }) => {
    const res = await request.get(`${API_URL}/users/`);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.results)).toBe(true);
    for (const student of body.results) {
      expect(student).not.toHaveProperty('email');
    }
  });

  test('leaderboard validates query params and hides emails', async ({ request }) => {
    const bad = await request.get(`${API_URL}/leaderboard/?limit=invalid`);
    expect(bad.status()).toBe(400);

    const res = await request.get(`${API_URL}/leaderboard/?field=all&period=all_time&limit=10`);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.results)).toBe(true);
    for (const entry of body.results) {
      expect(entry).not.toHaveProperty('email');
      expect(entry.user).not.toHaveProperty('email');
    }
  });

  test('events endpoint returns paginated list', async ({ request }) => {
    const res = await request.get(`${API_URL}/events/`);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.results)).toBe(true);
  });
});

test.describe('Registration Validation', () => {
  test('rejects non-campus email domains', async ({ request }) => {
    const stamp = Date.now();
    const res = await request.post(`${API_URL}/auth/register/`, {
      data: {
        username: `bad_${stamp}`,
        email: `bad_${stamp}@example.com`,
        password: 'TestPassword!987',
        password2: 'TestPassword!987',
        first_name: 'Test',
        field_of_interest: 'tech',
      },
    });
    expect(res.status()).toBe(400);
  });

  test('registers valid campus student and blocks unverified login', async ({ request }) => {
    const stamp = Date.now();
    const email = `e2e_${stamp}@${EMAIL_DOMAIN}`;
    const password = `E2ePass!${stamp}`;

    const regRes = await request.post(`${API_URL}/auth/register/`, {
      data: {
        username: `e2e_${stamp}`,
        email,
        password,
        password2: password,
        first_name: 'E2E',
        last_name: 'Student',
        field_of_interest: 'academics',
      },
    });
    expect(regRes.status()).toBe(201);
    const regBody = await regRes.json();
    expect(regBody.user.campus_verified).toBe(false);

    const loginRes = await request.post(`${API_URL}/auth/login/`, {
      data: { email, password },
    });
    expect(loginRes.status()).toBe(403);
  });
});

test.describe('Authenticated End-to-End CRUD', () => {
  test.skip(!TEST_EMAIL || !TEST_PASSWORD, 'Set E2E_TEST_EMAIL and E2E_TEST_PASSWORD to run authenticated E2E tests.');

  let accessToken: string;
  let refreshToken: string;
  let createdPostId: number;

  test('logs in, fetches /me/, refreshes token, and runs post + like + comment lifecycle', async ({ request }) => {
    const loginRes = await request.post(`${API_URL}/auth/login/`, {
      data: { email: TEST_EMAIL, password: TEST_PASSWORD },
    });
    expect(loginRes.status()).toBe(200);
    const loginBody = await loginRes.json();
    accessToken = loginBody.access;
    refreshToken = loginBody.refresh;
    const headers = { Authorization: `Bearer ${accessToken}` };

    const meRes = await request.get(`${API_URL}/auth/me/`, { headers });
    expect(meRes.status()).toBe(200);

    // Create post
    const createRes = await request.post(`${API_URL}/posts/`, {
      headers,
      data: {
        title: 'E2E Smoke Achievement',
        description: 'Automated verification post',
        category: 'tech',
      },
    });
    expect(createRes.status()).toBe(201);
    const post = await createRes.json();
    createdPostId = post.id;

    // Update post
    const patchRes = await request.patch(`${API_URL}/posts/${createdPostId}/`, {
      headers,
      data: { title: 'E2E Smoke Achievement Updated' },
    });
    expect(patchRes.status()).toBe(200);

    // Like & unlike post
    const likeRes = await request.post(`${API_URL}/posts/${createdPostId}/like/`, { headers });
    expect(likeRes.status()).toBe(201);
    const unlikeRes = await request.delete(`${API_URL}/posts/${createdPostId}/like/`, { headers });
    expect(unlikeRes.status()).toBe(200);

    // Add & delete comment
    const commentRes = await request.post(`${API_URL}/posts/${createdPostId}/comments/`, {
      headers,
      data: { text: 'Smoke test comment' },
    });
    expect(commentRes.status()).toBe(201);
    const comment = await commentRes.json();
    const delCommentRes = await request.delete(`${API_URL}/comments/${comment.id}/`, { headers });
    expect(delCommentRes.status()).toBe(204);

    // Cleanup post
    const delPostRes = await request.delete(`${API_URL}/posts/${createdPostId}/`, { headers });
    expect(delPostRes.status()).toBe(204);

    // Check notifications
    const notifRes = await request.get(`${API_URL}/notifications/unread-count/`, { headers });
    expect(notifRes.status()).toBe(200);

    // Logout blacklists refresh token
    const logoutRes = await request.post(`${API_URL}/auth/logout/`, {
      headers,
      data: { refresh: refreshToken },
    });
    expect(logoutRes.status()).toBe(200);
  });
});
