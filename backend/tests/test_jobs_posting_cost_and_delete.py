"""Tests for Servora: POST /api/jobs cost deduction & DELETE /api/jobs/{id}."""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ["EXPO_PUBLIC_BACKEND_URL"].rstrip("/")
API = f"{BASE_URL}/api"
RUN_ID = uuid.uuid4().hex[:8]


def _signup(email, *, username, password="pass123", name="User",
            dob="1990-01-01", gender="man", has_vehicle=False, vehicle_info=""):
    return requests.post(f"{API}/auth/signup", json={
        "email": email, "password": password, "name": name, "username": username,
        "date_of_birth": dob, "gender": gender,
        "has_vehicle": has_vehicle, "vehicle_info": vehicle_info,
    })


def _auth(token):
    return {"Authorization": f"Bearer {token}"}


def _wallet_balance(token):
    r = requests.get(f"{API}/wallet", headers=_auth(token))
    assert r.status_code == 200, r.text
    return r.json()["balance"]


def _job_payload(is_premium=None, suffix=""):
    p = {
        "title": f"Job {suffix} {RUN_ID}", "description": "Test job",
        "pay": 200, "category": "grasklippning",
        "location_name": "Stockholm", "lat": 59.33, "lng": 18.06,
        "estimated_time": "1h",
    }
    if is_premium is not None:
        p["is_premium"] = is_premium
    return p


@pytest.fixture(scope="module")
def poster():
    email = f"poster_{RUN_ID}@test.se"
    r = _signup(email, username=f"poster_{RUN_ID}", name="Poster")
    assert r.status_code == 200, r.text
    body = r.json()
    return {"email": email, "token": body["access_token"],
            "id": body["user"]["id"]}


@pytest.fixture(scope="module")
def other_user():
    email = f"other_{RUN_ID}@test.se"
    r = _signup(email, username=f"other_{RUN_ID}", name="Other")
    assert r.status_code == 200, r.text
    body = r.json()
    return {"email": email, "token": body["access_token"],
            "id": body["user"]["id"]}


# ---------- Posting cost ----------
class TestPostingCost:
    def test_post_job_non_premium_deducts_20(self, poster):
        before = _wallet_balance(poster["token"])
        r = requests.post(f"{API}/jobs", json=_job_payload(False, "p20"),
                          headers=_auth(poster["token"]))
        assert r.status_code == 200, r.text
        after = _wallet_balance(poster["token"])
        assert round(before - after, 2) == 20.0, f"Expected -20, got {before - after}"

    def test_post_job_premium_deducts_30(self, poster):
        before = _wallet_balance(poster["token"])
        r = requests.post(f"{API}/jobs", json=_job_payload(True, "p30"),
                          headers=_auth(poster["token"]))
        assert r.status_code == 200, r.text
        assert r.json()["is_premium"] is True
        after = _wallet_balance(poster["token"])
        assert round(before - after, 2) == 30.0, f"Expected -30, got {before - after}"

    def test_post_job_creates_transaction_with_publiceringsavgift_type(self, poster):
        # create a non-premium job and check most recent transactions
        r = requests.post(f"{API}/jobs", json=_job_payload(False, "txn_n"),
                          headers=_auth(poster["token"]))
        assert r.status_code == 200, r.text
        jid_non = r.json()["id"]
        # create a premium job
        r = requests.post(f"{API}/jobs", json=_job_payload(True, "txn_p"),
                          headers=_auth(poster["token"]))
        assert r.status_code == 200, r.text
        jid_prem = r.json()["id"]

        w = requests.get(f"{API}/wallet", headers=_auth(poster["token"]))
        assert w.status_code == 200
        txns = w.json()["transactions"]
        # find both
        t_non = next((t for t in txns if t.get("job_id") == jid_non), None)
        t_prem = next((t for t in txns if t.get("job_id") == jid_prem), None)
        assert t_non is not None, "non-premium publish txn not found"
        assert t_prem is not None, "premium publish txn not found"
        assert t_non["type"].startswith("publiceringsavgift"), t_non
        assert t_prem["type"].startswith("publiceringsavgift"), t_prem
        assert t_non["amount"] == -20.0
        assert t_prem["amount"] == -30.0
        # premium type should differentiate
        assert "premium" in t_prem["type"]

    def test_post_job_insufficient_balance_returns_400_non_premium(self):
        # Fresh user, drain wallet first by posting many jobs? Easier: create user, manually drain via topup -negative not allowed.
        # Use direct approach: a new user has 1000 kr → 50 non-premium posts drains. Too many.
        # Better: simulate by spending in completed jobs? Complex.
        # Strategy: create new user, post jobs until balance < 20.
        email = f"broke_{RUN_ID}@test.se"
        r = _signup(email, username=f"broke_{RUN_ID}", name="Broke")
        assert r.status_code == 200, r.text
        token = r.json()["access_token"]
        # Each post costs 20. Starting 1000 → 50 posts → 0. Then 51st should 400.
        # 50 successful posts is a lot but acceptable in test.
        success_count = 0
        for i in range(50):
            rr = requests.post(f"{API}/jobs",
                               json=_job_payload(False, f"drain{i}"),
                               headers=_auth(token))
            if rr.status_code != 200:
                break
            success_count += 1
        assert success_count == 50, f"Expected 50 successful posts, got {success_count}"
        # Balance now 0 → next post should 400
        bal = _wallet_balance(token)
        assert bal == 0.0, f"Balance after draining = {bal}"
        rr = requests.post(f"{API}/jobs", json=_job_payload(False, "fail"),
                           headers=_auth(token))
        assert rr.status_code == 400, rr.text
        assert "saldo" in rr.text.lower() or "20" in rr.text

    def test_post_job_insufficient_balance_returns_400_premium(self):
        # Create user, topup to 25 kr (so non-premium 20 works but premium 30 fails)
        email = f"prem_short_{RUN_ID}@test.se"
        r = _signup(email, username=f"premshort_{RUN_ID}", name="PremShort")
        assert r.status_code == 200, r.text
        token = r.json()["access_token"]
        # Drain to 25 kr: balance starts at 1000.
        # Post (1000-25)/20 = 48.75 → must use exact arithmetic.
        # Each non-premium post costs 20. 1000 → 25 ⇒ need to lose 975 kr.
        # 975 / 20 = 48.75 → not integer. So drain to 20 (48 posts = -960, balance=40), then need 40→25.
        # We can topup negative? No. Adjust strategy: drain to 30 kr exactly = (1000-30)/20=48.5 → not integer either.
        # Alternate: drain to 0, then topup 25.
        for i in range(50):
            rr = requests.post(f"{API}/jobs",
                               json=_job_payload(False, f"drainp{i}"),
                               headers=_auth(token))
            if rr.status_code != 200:
                break
        bal = _wallet_balance(token)
        assert bal == 0.0, f"Balance after draining = {bal}"
        r = requests.post(f"{API}/wallet/topup?amount=25",
                          headers=_auth(token))
        assert r.status_code == 200, r.text
        bal = _wallet_balance(token)
        assert bal == 25.0
        # Premium post should 400 (needs 30)
        rr = requests.post(f"{API}/jobs", json=_job_payload(True, "premfail"),
                           headers=_auth(token))
        assert rr.status_code == 400, rr.text
        # Non-premium should still succeed (needs 20)
        rr = requests.post(f"{API}/jobs", json=_job_payload(False, "nonprem_ok"),
                           headers=_auth(token))
        assert rr.status_code == 200, rr.text


# ---------- DELETE /api/jobs/{id} ----------
class TestDeleteJob:
    def test_delete_own_open_job_succeeds(self, poster):
        r = requests.post(f"{API}/jobs", json=_job_payload(False, "del1"),
                          headers=_auth(poster["token"]))
        assert r.status_code == 200, r.text
        jid = r.json()["id"]
        r = requests.delete(f"{API}/jobs/{jid}", headers=_auth(poster["token"]))
        assert r.status_code == 200, r.text
        assert r.json().get("ok") is True
        # Verify gone
        r = requests.get(f"{API}/jobs/{jid}", headers=_auth(poster["token"]))
        assert r.status_code == 404

    def test_delete_by_non_poster_returns_403(self, poster, other_user):
        r = requests.post(f"{API}/jobs", json=_job_payload(False, "del403"),
                          headers=_auth(poster["token"]))
        assert r.status_code == 200, r.text
        jid = r.json()["id"]
        r = requests.delete(f"{API}/jobs/{jid}",
                            headers=_auth(other_user["token"]))
        assert r.status_code == 403, r.text
        # Cleanup
        requests.delete(f"{API}/jobs/{jid}", headers=_auth(poster["token"]))

    def test_delete_accepted_job_returns_400(self, poster, other_user):
        # Create a job
        r = requests.post(f"{API}/jobs", json=_job_payload(False, "del400acc"),
                          headers=_auth(poster["token"]))
        assert r.status_code == 200, r.text
        jid = r.json()["id"]
        # Other user applies
        r = requests.post(f"{API}/jobs/{jid}/apply", json={"message": "hi"},
                          headers=_auth(other_user["token"]))
        assert r.status_code == 200, r.text
        aid = r.json()["id"]
        # Poster accepts
        r = requests.post(f"{API}/applications/{aid}/accept",
                          headers=_auth(poster["token"]))
        assert r.status_code == 200, r.text
        # Now job is accepted → delete should 400
        r = requests.delete(f"{API}/jobs/{jid}", headers=_auth(poster["token"]))
        assert r.status_code == 400, r.text

    def test_delete_job_with_pending_application_returns_400(self, poster, other_user):
        r = requests.post(f"{API}/jobs", json=_job_payload(False, "del400pend"),
                          headers=_auth(poster["token"]))
        assert r.status_code == 200, r.text
        jid = r.json()["id"]
        # Other user applies (pending)
        r = requests.post(f"{API}/jobs/{jid}/apply", json={"message": "hi"},
                          headers=_auth(other_user["token"]))
        assert r.status_code == 200, r.text
        aid = r.json()["id"]
        # Delete should 400
        r = requests.delete(f"{API}/jobs/{jid}", headers=_auth(poster["token"]))
        assert r.status_code == 400, r.text
        # Reject the application
        r = requests.post(f"{API}/applications/{aid}/reject",
                          headers=_auth(poster["token"]))
        assert r.status_code == 200, r.text
        # Now delete should succeed
        r = requests.delete(f"{API}/jobs/{jid}", headers=_auth(poster["token"]))
        assert r.status_code == 200, r.text

    def test_delete_job_removes_related_applications(self, poster, other_user):
        # Create job, get application, reject it (pending blocks delete), then delete and ensure applications gone
        r = requests.post(f"{API}/jobs", json=_job_payload(False, "delapps"),
                          headers=_auth(poster["token"]))
        assert r.status_code == 200, r.text
        jid = r.json()["id"]
        # Apply
        r = requests.post(f"{API}/jobs/{jid}/apply", json={"message": "hi"},
                          headers=_auth(other_user["token"]))
        assert r.status_code == 200, r.text
        aid = r.json()["id"]
        # Reject so we can delete the job
        r = requests.post(f"{API}/applications/{aid}/reject",
                          headers=_auth(poster["token"]))
        assert r.status_code == 200, r.text
        # Verify application exists for other_user
        r = requests.get(f"{API}/applications/mine",
                         headers=_auth(other_user["token"]))
        assert r.status_code == 200
        assert any(a["id"] == aid for a in r.json())
        # Delete the job
        r = requests.delete(f"{API}/jobs/{jid}", headers=_auth(poster["token"]))
        assert r.status_code == 200, r.text
        # Application should be gone from other_user's list
        r = requests.get(f"{API}/applications/mine",
                         headers=_auth(other_user["token"]))
        assert r.status_code == 200
        assert not any(a["id"] == aid for a in r.json()), \
            "Application not removed when job was deleted"

    def test_delete_nonexistent_job_returns_404(self, poster):
        r = requests.delete(f"{API}/jobs/nonexistent-{RUN_ID}",
                            headers=_auth(poster["token"]))
        assert r.status_code == 404, r.text
