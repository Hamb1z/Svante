"""GigLink backend API tests"""
import os
import uuid
import time
import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "https://labor-link-41.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

# Unique suffix for this run to avoid collisions
RUN_ID = uuid.uuid4().hex[:8]


def _signup(email, password="pass123", name="User", dob="1990-01-01"):
    return requests.post(f"{API}/auth/signup", json={
        "email": email, "password": password, "name": name, "date_of_birth": dob
    })


def _login(email, password="pass123"):
    return requests.post(f"{API}/auth/login", json={"email": email, "password": password})


def _auth(token):
    return {"Authorization": f"Bearer {token}"}


# ----------------- Shared fixtures: two users for end-to-end flow -----------------
@pytest.fixture(scope="module")
def users():
    email_a = f"test_a_{RUN_ID}@test.com"
    email_b = f"test_b_{RUN_ID}@test.com"
    r1 = _signup(email_a, name="Alice")
    r2 = _signup(email_b, name="Bob")
    assert r1.status_code == 200, r1.text
    assert r2.status_code == 200, r2.text
    la = _login(email_a).json()
    lb = _login(email_b).json()
    return {
        "a": {"email": email_a, "token": la["access_token"], "id": la["user"]["id"]},
        "b": {"email": email_b, "token": lb["access_token"], "id": lb["user"]["id"]},
    }


# ----------------- Auth tests -----------------
class TestAuth:
    def test_signup_rejects_under_18(self):
        r = _signup(f"minor_{RUN_ID}@test.com", dob="2015-01-01")
        assert r.status_code == 422, r.text

    def test_signup_accepts_adult_and_grants_100(self):
        email = f"adult_{RUN_ID}@test.com"
        r = _signup(email, dob="2000-05-05", name="Adult")
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["email"] == email
        assert body["wallet_balance"] == 100.0
        assert "id" in body and body["id"]

    def test_signup_duplicate_email(self):
        email = f"dup_{RUN_ID}@test.com"
        assert _signup(email).status_code == 200
        r = _signup(email)
        assert r.status_code == 400, r.text

    def test_login_invalid(self):
        r = _login(f"nouser_{RUN_ID}@test.com", "wrong")
        assert r.status_code == 401

    def test_login_valid_returns_token(self, users):
        r = _login(users["a"]["email"])
        assert r.status_code == 200
        data = r.json()
        assert "access_token" in data and data["token_type"] == "bearer"
        assert data["user"]["email"] == users["a"]["email"]

    def test_me_without_token(self):
        r = requests.get(f"{API}/auth/me")
        assert r.status_code == 401

    def test_me_with_token(self, users):
        r = requests.get(f"{API}/auth/me", headers=_auth(users["a"]["token"]))
        assert r.status_code == 200
        assert r.json()["id"] == users["a"]["id"]


# ----------------- Jobs lifecycle: create, list, accept, complete -----------------
class TestJobsFlow:
    def test_create_job_requires_auth(self):
        r = requests.post(f"{API}/jobs", json={
            "title": "X", "description": "Y", "pay": 10, "category": "general",
            "location_name": "NY", "lat": 1.0, "lng": 2.0
        })
        assert r.status_code == 401

    def test_full_job_lifecycle(self, users):
        # Create job by user A
        payload = {
            "title": f"Mow lawn {RUN_ID}", "description": "Front yard",
            "pay": 25, "category": "outdoor", "location_name": "NY",
            "lat": 40.7128, "lng": -74.0060
        }
        r = requests.post(f"{API}/jobs", json=payload, headers=_auth(users["a"]["token"]))
        assert r.status_code == 200, r.text
        job = r.json()
        assert job["status"] == "open" and job["poster_id"] == users["a"]["id"]
        jid = job["id"]

        # List jobs (open) - should include
        r = requests.get(f"{API}/jobs", headers=_auth(users["b"]["token"]))
        assert r.status_code == 200
        ids = [j["id"] for j in r.json()]
        assert jid in ids

        # Filter by category
        r = requests.get(f"{API}/jobs?category=outdoor", headers=_auth(users["b"]["token"]))
        assert r.status_code == 200
        assert all(j["category"] == "outdoor" for j in r.json())

        # Poster cannot accept own job
        r = requests.post(f"{API}/jobs/{jid}/accept", headers=_auth(users["a"]["token"]))
        assert r.status_code == 400

        # User B accepts
        r = requests.post(f"{API}/jobs/{jid}/accept", headers=_auth(users["b"]["token"]))
        assert r.status_code == 200
        assert r.json()["status"] == "accepted"
        assert r.json()["worker_id"] == users["b"]["id"]

        # Only poster can complete -> B fails
        r = requests.post(f"{API}/jobs/{jid}/complete", headers=_auth(users["b"]["token"]))
        assert r.status_code == 403

        # capture balances pre-complete
        bal_a_pre = requests.get(f"{API}/wallet", headers=_auth(users["a"]["token"])).json()["balance"]
        bal_b_pre = requests.get(f"{API}/wallet", headers=_auth(users["b"]["token"])).json()["balance"]

        # Poster A completes
        r = requests.post(f"{API}/jobs/{jid}/complete", headers=_auth(users["a"]["token"]))
        assert r.status_code == 200, r.text
        assert r.json()["status"] == "completed"

        # Verify wallet transfer
        bal_a_post = requests.get(f"{API}/wallet", headers=_auth(users["a"]["token"])).json()["balance"]
        bal_b_post = requests.get(f"{API}/wallet", headers=_auth(users["b"]["token"])).json()["balance"]
        assert round(bal_a_pre - bal_a_post, 2) == 25.0
        assert round(bal_b_post - bal_b_pre, 2) == 25.0

        # /jobs/mine for A returns it
        r = requests.get(f"{API}/jobs/mine", headers=_auth(users["a"]["token"]))
        assert r.status_code == 200
        assert any(j["id"] == jid for j in r.json())

        # /jobs/mine for B returns it (as worker)
        r = requests.get(f"{API}/jobs/mine", headers=_auth(users["b"]["token"]))
        assert any(j["id"] == jid for j in r.json())

        # save jid for ratings tests via class attr
        TestJobsFlow.completed_jid = jid


# ----------------- Messages -----------------
class TestMessages:
    def test_send_and_fetch_thread(self, users):
        r = requests.post(f"{API}/messages", json={
            "to_user_id": users["b"]["id"], "text": f"hi-{RUN_ID}"
        }, headers=_auth(users["a"]["token"]))
        assert r.status_code == 200, r.text
        m = r.json()
        assert m["from_user_id"] == users["a"]["id"]

        # reply from B
        r2 = requests.post(f"{API}/messages", json={
            "to_user_id": users["a"]["id"], "text": "hey back"
        }, headers=_auth(users["b"]["token"]))
        assert r2.status_code == 200

        # thread fetch
        r = requests.get(f"{API}/messages/{users['b']['id']}", headers=_auth(users["a"]["token"]))
        assert r.status_code == 200
        texts = [m["text"] for m in r.json()]
        assert f"hi-{RUN_ID}" in texts and "hey back" in texts

        # threads list
        r = requests.get(f"{API}/messages/threads", headers=_auth(users["a"]["token"]))
        assert r.status_code == 200
        assert any(t["user_id"] == users["b"]["id"] for t in r.json())


# ----------------- Friends -----------------
class TestFriends:
    def test_request_accept_and_list(self, users):
        # A requests B
        r = requests.post(f"{API}/friends/request",
                          json={"to_user_id": users["b"]["id"]},
                          headers=_auth(users["a"]["token"]))
        assert r.status_code == 200, r.text

        # B accepts (the from_id passed via to_user_id field per backend)
        r = requests.post(f"{API}/friends/accept",
                          json={"to_user_id": users["a"]["id"]},
                          headers=_auth(users["b"]["token"]))
        assert r.status_code == 200, r.text

        # list friends for A
        r = requests.get(f"{API}/friends", headers=_auth(users["a"]["token"]))
        assert r.status_code == 200
        data = r.json()
        assert any(f["id"] == users["b"]["id"] for f in data["friends"])


# ----------------- Wallet -----------------
class TestWallet:
    def test_get_wallet_and_topup(self, users):
        r = requests.get(f"{API}/wallet", headers=_auth(users["a"]["token"]))
        assert r.status_code == 200
        before = r.json()["balance"]
        assert "transactions" in r.json()

        r = requests.post(f"{API}/wallet/topup?amount=50",
                          headers=_auth(users["a"]["token"]))
        assert r.status_code == 200, r.text
        assert round(r.json()["balance"] - before, 2) == 50.0

        # Verify via GET
        r = requests.get(f"{API}/wallet", headers=_auth(users["a"]["token"]))
        assert round(r.json()["balance"] - before, 2) == 50.0
        types = [t["type"] for t in r.json()["transactions"]]
        assert "topup" in types


# ----------------- Ratings -----------------
class TestRatings:
    def test_rating_on_completed_job(self, users):
        # Depends on TestJobsFlow having run; create+complete a fresh job to be safe
        payload = {
            "title": f"Rate job {RUN_ID}", "description": "rate me", "pay": 5,
            "category": "general", "location_name": "NY", "lat": 1.0, "lng": 2.0
        }
        jr = requests.post(f"{API}/jobs", json=payload, headers=_auth(users["a"]["token"]))
        assert jr.status_code == 200, jr.text
        jid = jr.json()["id"]
        requests.post(f"{API}/jobs/{jid}/accept", headers=_auth(users["b"]["token"]))
        requests.post(f"{API}/jobs/{jid}/complete", headers=_auth(users["a"]["token"]))

        # A rates B
        r = requests.post(f"{API}/ratings",
                          json={"job_id": jid, "rating": 5, "review": "great"},
                          headers=_auth(users["a"]["token"]))
        assert r.status_code == 200, r.text

        # Cannot rate same job twice
        r = requests.post(f"{API}/ratings",
                          json={"job_id": jid, "rating": 4, "review": "again"},
                          headers=_auth(users["a"]["token"]))
        assert r.status_code == 400

        # Get ratings for B
        r = requests.get(f"{API}/ratings/{users['b']['id']}",
                         headers=_auth(users["a"]["token"]))
        assert r.status_code == 200
        assert any(rt["job_id"] == jid for rt in r.json())

        # Verify user rating_avg updated
        r = requests.get(f"{API}/users/{users['b']['id']}",
                         headers=_auth(users["a"]["token"]))
        assert r.status_code == 200
        u = r.json()
        assert u["rating_count"] >= 1
        assert u["rating_avg"] >= 1.0
