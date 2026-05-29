"""Tests for Servora new features: is_premium flag, location sharing, branding."""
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


@pytest.fixture(scope="module")
def user():
    email = f"servora_{RUN_ID}@test.se"
    r = _signup(email, username=f"servora_{RUN_ID}", name="Servora Test")
    assert r.status_code == 200, r.text
    body = r.json()
    return {"email": email, "token": body["access_token"], "id": body["user"]["id"]}


# ---------- Branding ----------
class TestBranding:
    def test_root_message_is_servora(self):
        r = requests.get(f"{API}/")
        assert r.status_code == 200, r.text
        assert r.json() == {"message": "Servora API"}


# ---------- is_premium on Jobs ----------
class TestPremiumJobs:
    def _create_payload(self, is_premium=None, suffix=""):
        p = {
            "title": f"Job {suffix} {RUN_ID}", "description": "Test", "pay": 200,
            "category": "grasklippning", "location_name": "Stockholm",
            "lat": 59.33, "lng": 18.06, "estimated_time": "1h",
        }
        if is_premium is not None:
            p["is_premium"] = is_premium
        return p

    def test_create_job_is_premium_true(self, user):
        r = requests.post(f"{API}/jobs", json=self._create_payload(True, "prem"),
                          headers=_auth(user["token"]))
        assert r.status_code == 200, r.text
        j = r.json()
        assert "is_premium" in j
        assert j["is_premium"] is True
        # Verify persisted via GET
        r2 = requests.get(f"{API}/jobs/{j['id']}", headers=_auth(user["token"]))
        assert r2.status_code == 200
        assert r2.json()["is_premium"] is True

    def test_create_job_is_premium_false_explicit(self, user):
        r = requests.post(f"{API}/jobs", json=self._create_payload(False, "noprem"),
                          headers=_auth(user["token"]))
        assert r.status_code == 200, r.text
        assert r.json()["is_premium"] is False

    def test_create_job_is_premium_omitted_defaults_false(self, user):
        r = requests.post(f"{API}/jobs", json=self._create_payload(None, "default"),
                          headers=_auth(user["token"]))
        assert r.status_code == 200, r.text
        j = r.json()
        assert "is_premium" in j
        assert j["is_premium"] is False

    def test_list_jobs_all_have_is_premium_field(self, user):
        r = requests.get(f"{API}/jobs", headers=_auth(user["token"]))
        assert r.status_code == 200
        jobs = r.json()
        assert isinstance(jobs, list)
        assert len(jobs) > 0, "Should have at least the jobs we just created"
        for j in jobs:
            assert "is_premium" in j, f"Job {j.get('id')} missing is_premium"
            assert isinstance(j["is_premium"], bool)


# ---------- Location sharing ----------
class TestLocationSharing:
    def test_update_location_requires_auth(self):
        r = requests.post(f"{API}/users/me/location", json={"lat": 59.3, "lng": 18.0})
        assert r.status_code == 401, r.text

    def test_update_location_returns_ok(self, user):
        r = requests.post(f"{API}/users/me/location",
                          json={"lat": 59.3293, "lng": 18.0686},
                          headers=_auth(user["token"]))
        assert r.status_code == 200, r.text
        assert r.json() == {"ok": True}

    def test_get_user_includes_location_fields(self, user):
        # Set a known location
        r = requests.post(f"{API}/users/me/location",
                          json={"lat": 57.7089, "lng": 11.9746},
                          headers=_auth(user["token"]))
        assert r.status_code == 200

        r = requests.get(f"{API}/users/{user['id']}", headers=_auth(user["token"]))
        assert r.status_code == 200, r.text
        u = r.json()
        assert "current_lat" in u
        assert "current_lng" in u
        assert "location_updated_at" in u
        assert u["current_lat"] == 57.7089
        assert u["current_lng"] == 11.9746
        assert u["location_updated_at"] is not None

    def test_get_user_without_location_returns_none_fields(self, user):
        # Create a fresh user with no location set
        email = f"noloc_{RUN_ID}@test.se"
        r = _signup(email, username=f"noloc_{RUN_ID}", name="No Loc")
        assert r.status_code == 200, r.text
        body = r.json()
        new_uid = body["user"]["id"]

        r = requests.get(f"{API}/users/{new_uid}", headers=_auth(user["token"]))
        assert r.status_code == 200
        u = r.json()
        assert "current_lat" in u
        assert "current_lng" in u
        assert "location_updated_at" in u
        assert u["current_lat"] is None
        assert u["current_lng"] is None
        assert u["location_updated_at"] is None

    def test_update_location_invalid_body(self, user):
        r = requests.post(f"{API}/users/me/location",
                          json={"lat": "abc"},
                          headers=_auth(user["token"]))
        assert r.status_code == 422
