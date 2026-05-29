"""GigLink Sverige backend API tests (Swedish marketplace, applications flow, profile fields, reports)."""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ["EXPO_PUBLIC_BACKEND_URL"].rstrip("/")
API = f"{BASE_URL}/api"

RUN_ID = uuid.uuid4().hex[:8]


# ---------- helpers ----------
def _signup(email, *, username, password="pass123", name="User",
            dob="1990-01-01", gender="man", has_vehicle=False, vehicle_info=""):
    return requests.post(f"{API}/auth/signup", json={
        "email": email, "password": password, "name": name, "username": username,
        "date_of_birth": dob, "gender": gender,
        "has_vehicle": has_vehicle, "vehicle_info": vehicle_info,
    })


def _login(email, password="pass123"):
    return requests.post(f"{API}/auth/login", json={"email": email, "password": password})


def _auth(token):
    return {"Authorization": f"Bearer {token}"}


# ---------- shared fixtures: two users for end-to-end flow ----------
@pytest.fixture(scope="module")
def users():
    email_a = f"test_a_{RUN_ID}@test.se"
    email_b = f"test_b_{RUN_ID}@test.se"
    r1 = _signup(email_a, username=f"alice_{RUN_ID}", name="Alice", has_vehicle=True, vehicle_info="Volvo V70")
    r2 = _signup(email_b, username=f"bob_{RUN_ID}", name="Bob")
    assert r1.status_code == 200, r1.text
    assert r2.status_code == 200, r2.text
    a = r1.json(); b = r2.json()
    return {
        "a": {"email": email_a, "token": a["access_token"], "id": a["user"]["id"], "user": a["user"]},
        "b": {"email": email_b, "token": b["access_token"], "id": b["user"]["id"], "user": b["user"]},
    }


# ---------- Auth / signup edge cases ----------
class TestAuth:
    def test_signup_grants_1000_sek_and_age(self):
        email = f"adult_{RUN_ID}@test.se"
        r = _signup(email, username=f"adult_{RUN_ID}", dob="2000-05-05", name="Adult",
                    gender="kvinna", has_vehicle=True, vehicle_info="Toyota")
        assert r.status_code == 200, r.text
        body = r.json()
        assert "access_token" in body and body["token_type"] == "bearer"
        u = body["user"]
        assert u["email"] == email
        assert u["wallet_balance"] == 1000.0
        assert u["age"] >= 18
        assert u["gender"] == "kvinna"
        assert u["has_vehicle"] is True
        assert u["vehicle_info"] == "Toyota"
        assert u["username"] == f"adult_{RUN_ID}"

    def test_signup_rejects_under_18(self):
        r = _signup(f"minor_{RUN_ID}@test.se", username=f"minor_{RUN_ID}",
                    dob="2015-01-01")
        assert r.status_code == 422, r.text

    def test_signup_duplicate_email(self):
        email = f"dupe_{RUN_ID}@test.se"
        r1 = _signup(email, username=f"dupe1_{RUN_ID}")
        assert r1.status_code == 200, r1.text
        r2 = _signup(email, username=f"dupe2_{RUN_ID}")
        assert r2.status_code == 400, r2.text

    def test_signup_duplicate_username(self):
        username = f"shared_{RUN_ID}"
        r1 = _signup(f"ux1_{RUN_ID}@test.se", username=username)
        assert r1.status_code == 200, r1.text
        r2 = _signup(f"ux2_{RUN_ID}@test.se", username=username)
        assert r2.status_code == 400, r2.text

    def test_login_returns_token_and_user(self, users):
        r = _login(users["a"]["email"])
        assert r.status_code == 200
        data = r.json()
        assert data["token_type"] == "bearer"
        assert data["user"]["id"] == users["a"]["id"]
        assert data["user"]["wallet_balance"] >= 1000.0

    def test_login_invalid(self):
        r = _login(f"noone_{RUN_ID}@test.se", "wrong")
        assert r.status_code == 401


# ---------- Profile update ----------
class TestProfileUpdate:
    def test_patch_me_updates_fields(self, users):
        new_username = f"alice2_{RUN_ID}"
        r = requests.patch(f"{API}/users/me", json={
            "avatar_b64": "data:image/png;base64,AAAA",
            "bio": "hej",
            "has_vehicle": False,
            "vehicle_info": "",
            "username": new_username,
        }, headers=_auth(users["a"]["token"]))
        assert r.status_code == 200, r.text
        u = r.json()
        assert u["avatar_b64"].startswith("data:image/png")
        assert u["bio"] == "hej"
        assert u["has_vehicle"] is False
        assert u["username"] == new_username
        # restore vehicle for later (not strictly needed but realistic)
        requests.patch(f"{API}/users/me", json={"has_vehicle": True, "vehicle_info": "Volvo V70"},
                       headers=_auth(users["a"]["token"]))

    def test_patch_me_rejects_taken_username(self, users):
        # B tries to take A's current username
        a_username = requests.get(f"{API}/auth/me",
                                  headers=_auth(users["a"]["token"])).json()["username"]
        r = requests.patch(f"{API}/users/me", json={"username": a_username},
                           headers=_auth(users["b"]["token"]))
        assert r.status_code == 400, r.text


# ---------- Categories ----------
class TestCategories:
    def test_categories_list(self):
        r = requests.get(f"{API}/categories")
        assert r.status_code == 200
        cats = r.json()
        assert isinstance(cats, list) and len(cats) == 8
        expected = {"grasklippning", "snoskottning", "flytthjalp", "skraphamtning",
                    "bilrekond", "montering", "fonsterputsning", "ovrigt"}
        assert set(cats) == expected


# ---------- Jobs create/list/filter ----------
class TestJobs:
    def test_create_job_requires_auth(self):
        r = requests.post(f"{API}/jobs", json={
            "title": "X", "description": "Y", "pay": 10, "category": "grasklippning",
            "location_name": "Sthlm", "lat": 59.3, "lng": 18.0,
            "estimated_time": "1h",
        })
        assert r.status_code == 401

    def test_create_job_invalid_category(self, users):
        r = requests.post(f"{API}/jobs", json={
            "title": "Bad", "description": "test", "pay": 10, "category": "general",
            "location_name": "Sthlm", "lat": 59.3, "lng": 18.0, "estimated_time": "1h",
        }, headers=_auth(users["a"]["token"]))
        assert r.status_code == 422, r.text

    def test_create_and_filter_by_category(self, users):
        payload = {
            "title": f"Klipp gräs {RUN_ID}", "description": "Framsida",
            "pay": 200, "category": "grasklippning",
            "location_name": "Stockholm", "lat": 59.33, "lng": 18.06,
            "estimated_time": "ca 2 timmar",
            "image_b64": "data:image/png;base64,AAAA",
        }
        r = requests.post(f"{API}/jobs", json=payload, headers=_auth(users["a"]["token"]))
        assert r.status_code == 200, r.text
        job = r.json()
        assert job["status"] == "open"
        assert job["category"] == "grasklippning"
        assert job["estimated_time"] == "ca 2 timmar"
        assert job["image_b64"].startswith("data:image/png")
        # filter
        r = requests.get(f"{API}/jobs?category=grasklippning", headers=_auth(users["b"]["token"]))
        assert r.status_code == 200
        ids = [j["id"] for j in r.json()]
        assert job["id"] in ids
        assert all(j["category"] == "grasklippning" for j in r.json())
        # filter for other cat should not include
        r = requests.get(f"{API}/jobs?category=snoskottning", headers=_auth(users["b"]["token"]))
        assert job["id"] not in [j["id"] for j in r.json()]
        TestJobs.shared_jid = job["id"]


# ---------- Applications flow (apply -> accept -> auto-reject others) ----------
@pytest.fixture(scope="module")
def third_user():
    email = f"test_c_{RUN_ID}@test.se"
    r = _signup(email, username=f"carol_{RUN_ID}", name="Carol")
    assert r.status_code == 200, r.text
    body = r.json()
    return {"email": email, "token": body["access_token"], "id": body["user"]["id"]}


class TestApplicationsFlow:
    def _create_job(self, token, title="App job"):
        return requests.post(f"{API}/jobs", json={
            "title": f"{title} {RUN_ID}", "description": "do it",
            "pay": 150, "category": "flytthjalp", "location_name": "Sthlm",
            "lat": 59.3, "lng": 18.0, "estimated_time": "3 timmar",
        }, headers=_auth(token)).json()

    def test_poster_cannot_apply_own_job(self, users):
        job = self._create_job(users["a"]["token"], "own")
        r = requests.post(f"{API}/jobs/{job['id']}/apply", json={"message": "me!"},
                          headers=_auth(users["a"]["token"]))
        assert r.status_code == 400, r.text

    def test_apply_duplicate_returns_400(self, users):
        job = self._create_job(users["a"]["token"], "dup")
        r1 = requests.post(f"{API}/jobs/{job['id']}/apply", json={"message": "hi"},
                           headers=_auth(users["b"]["token"]))
        assert r1.status_code == 200, r1.text
        r2 = requests.post(f"{API}/jobs/{job['id']}/apply", json={"message": "again"},
                           headers=_auth(users["b"]["token"]))
        assert r2.status_code == 400, r2.text

    def test_accept_application_auto_rejects_others_and_completes(self, users, third_user):
        job = self._create_job(users["a"]["token"], "accept")
        jid = job["id"]
        # B applies
        rb = requests.post(f"{API}/jobs/{jid}/apply", json={"message": "B"},
                           headers=_auth(users["b"]["token"]))
        assert rb.status_code == 200, rb.text
        aid_b = rb.json()["id"]
        # C applies
        rc = requests.post(f"{API}/jobs/{jid}/apply", json={"message": "C"},
                           headers=_auth(third_user["token"]))
        assert rc.status_code == 200, rc.text
        aid_c = rc.json()["id"]

        # GET /jobs/{id}/applications - only poster
        r = requests.get(f"{API}/jobs/{jid}/applications", headers=_auth(users["b"]["token"]))
        assert r.status_code == 403, r.text
        r = requests.get(f"{API}/jobs/{jid}/applications", headers=_auth(users["a"]["token"]))
        assert r.status_code == 200, r.text
        apps = r.json()
        assert len(apps) == 2
        # applicant profile data attached
        for a in apps:
            assert a["applicant"] is not None
            assert "username" in a["applicant"]
            assert "wallet_balance" in a["applicant"]

        # GET /applications/mine for B
        r = requests.get(f"{API}/applications/mine", headers=_auth(users["b"]["token"]))
        assert r.status_code == 200
        mine = r.json()
        assert any(a["id"] == aid_b and a["job"] and a["job"]["id"] == jid for a in mine)

        # Accept B
        r = requests.post(f"{API}/applications/{aid_b}/accept",
                          headers=_auth(users["a"]["token"]))
        assert r.status_code == 200, r.text

        # Job is now accepted, worker = B
        r = requests.get(f"{API}/jobs/{jid}", headers=_auth(users["a"]["token"]))
        j = r.json()
        assert j["status"] == "accepted"
        assert j["worker_id"] == users["b"]["id"]

        # C's pending app should now be auto-rejected
        r = requests.get(f"{API}/jobs/{jid}/applications", headers=_auth(users["a"]["token"]))
        statuses = {a["id"]: a["status"] for a in r.json()}
        assert statuses[aid_b] == "accepted"
        assert statuses[aid_c] == "rejected"

        # Complete job - wallet transfer in SEK
        pre_a = requests.get(f"{API}/wallet", headers=_auth(users["a"]["token"])).json()["balance"]
        pre_b = requests.get(f"{API}/wallet", headers=_auth(users["b"]["token"])).json()["balance"]
        r = requests.post(f"{API}/jobs/{jid}/complete", headers=_auth(users["a"]["token"]))
        assert r.status_code == 200, r.text
        assert r.json()["status"] == "completed"
        post_a = requests.get(f"{API}/wallet", headers=_auth(users["a"]["token"])).json()["balance"]
        post_b = requests.get(f"{API}/wallet", headers=_auth(users["b"]["token"])).json()["balance"]
        assert round(pre_a - post_a, 2) == 150.0
        assert round(post_b - pre_b, 2) == 150.0

        # Save for ratings test
        TestApplicationsFlow.completed_jid = jid

    def test_reject_application(self, users, third_user):
        job = self._create_job(users["a"]["token"], "reject")
        jid = job["id"]
        r = requests.post(f"{API}/jobs/{jid}/apply", json={"message": "pls"},
                          headers=_auth(third_user["token"]))
        assert r.status_code == 200
        aid = r.json()["id"]
        r = requests.post(f"{API}/applications/{aid}/reject",
                          headers=_auth(users["a"]["token"]))
        assert r.status_code == 200, r.text
        # status persisted
        r = requests.get(f"{API}/jobs/{jid}/applications", headers=_auth(users["a"]["token"]))
        assert any(a["id"] == aid and a["status"] == "rejected" for a in r.json())


# ---------- Messages ----------
class TestMessages:
    def test_send_and_thread(self, users):
        r = requests.post(f"{API}/messages", json={
            "to_user_id": users["b"]["id"], "text": f"hej-{RUN_ID}"
        }, headers=_auth(users["a"]["token"]))
        assert r.status_code == 200, r.text
        r2 = requests.post(f"{API}/messages", json={
            "to_user_id": users["a"]["id"], "text": "tjena"
        }, headers=_auth(users["b"]["token"]))
        assert r2.status_code == 200
        r = requests.get(f"{API}/messages/{users['b']['id']}",
                         headers=_auth(users["a"]["token"]))
        assert r.status_code == 200
        texts = [m["text"] for m in r.json()]
        assert f"hej-{RUN_ID}" in texts and "tjena" in texts
        r = requests.get(f"{API}/messages/threads", headers=_auth(users["a"]["token"]))
        assert r.status_code == 200
        assert any(t["user_id"] == users["b"]["id"] for t in r.json())


# ---------- Friends ----------
class TestFriends:
    def test_request_accept_list(self, users):
        r = requests.post(f"{API}/friends/request",
                          json={"to_user_id": users["b"]["id"]},
                          headers=_auth(users["a"]["token"]))
        assert r.status_code == 200, r.text
        r = requests.post(f"{API}/friends/accept",
                          json={"to_user_id": users["a"]["id"]},
                          headers=_auth(users["b"]["token"]))
        assert r.status_code == 200, r.text
        r = requests.get(f"{API}/friends", headers=_auth(users["a"]["token"]))
        assert r.status_code == 200
        data = r.json()
        assert any(f["id"] == users["b"]["id"] for f in data["friends"])


# ---------- Wallet ----------
class TestWallet:
    def test_topup_500(self, users):
        before = requests.get(f"{API}/wallet", headers=_auth(users["a"]["token"])).json()["balance"]
        r = requests.post(f"{API}/wallet/topup?amount=500",
                          headers=_auth(users["a"]["token"]))
        assert r.status_code == 200, r.text
        assert round(r.json()["balance"] - before, 2) == 500.0
        r = requests.get(f"{API}/wallet", headers=_auth(users["a"]["token"]))
        types = [t["type"] for t in r.json()["transactions"]]
        # Swedish 'insättning' per backend
        assert "insättning" in types


# ---------- Ratings ----------
class TestRatings:
    def test_rating_updates_avg(self, users):
        jid = getattr(TestApplicationsFlow, "completed_jid", None)
        assert jid, "Needs prior completed job from TestApplicationsFlow"
        # A rates B
        r = requests.post(f"{API}/ratings",
                          json={"job_id": jid, "rating": 5, "review": "bra"},
                          headers=_auth(users["a"]["token"]))
        assert r.status_code == 200, r.text
        # Duplicate prevented
        r = requests.post(f"{API}/ratings",
                          json={"job_id": jid, "rating": 4, "review": "again"},
                          headers=_auth(users["a"]["token"]))
        assert r.status_code == 400
        # B's avg updated
        r = requests.get(f"{API}/users/{users['b']['id']}",
                         headers=_auth(users["a"]["token"]))
        assert r.status_code == 200
        u = r.json()
        assert u["rating_count"] >= 1
        assert u["rating_avg"] >= 1.0


# ---------- Reports ----------
class TestReports:
    def test_report_job(self, users):
        # create a target job
        r = requests.post(f"{API}/jobs", json={
            "title": f"Bad job {RUN_ID}", "description": "report me",
            "pay": 10, "category": "ovrigt", "location_name": "x",
            "lat": 0, "lng": 0, "estimated_time": "1h",
        }, headers=_auth(users["a"]["token"]))
        jid = r.json()["id"]
        r = requests.post(f"{API}/reports", json={
            "target_type": "job", "target_id": jid, "reason": "scam"
        }, headers=_auth(users["b"]["token"]))
        assert r.status_code == 200, r.text
        assert r.json()["ok"] is True

    def test_report_user(self, users):
        r = requests.post(f"{API}/reports", json={
            "target_type": "user", "target_id": users["a"]["id"], "reason": "spam"
        }, headers=_auth(users["b"]["token"]))
        assert r.status_code == 200, r.text

    def test_report_invalid_type(self, users):
        r = requests.post(f"{API}/reports", json={
            "target_type": "other", "target_id": "x", "reason": "nope"
        }, headers=_auth(users["b"]["token"]))
        assert r.status_code == 400
