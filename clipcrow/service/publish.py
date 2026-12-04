"""Publishing finished clips to social channels through SocioBird (a Postiz-style scheduler with a public API).

Verified against SocioBird's own published tool schemas (the per-platform settings below are exactly what it says each
platform requires), NOT against its live REST API from the build environment (no credentials there): the request
shapes follow the Postiz-style public API that those tools mirror (``GET /public/v1/integrations``,
``POST /public/v1/upload`` multipart, ``POST /public/v1/posts``) and every network call goes through one injectable
function, so the tests use a fake and a mismatch would be fixed in this one file.

Scope and safety:
  * With accounts turned on, each person posts only through THEIR OWN SocioBird connection (OAuth, or a key they paste); the server's own
    key is never used for them and there is no shared mode (it once leaked the operator's channels to everyone).
  * Only platforms whose required settings were checked are allowed (``SUPPORTED``).
  * Captions are plain text from a person: they are escaped and wrapped in ``<p>`` here, never passed through as HTML.
  * If a clip includes AI-generated media the person must confirm they will label it; TikTok's own AI label is set for them.
  * Errors shown to a person are fixed sentences, never the service's raw answer.
"""
from __future__ import annotations

import html
import json
import os
import re
import time
import urllib.error
import urllib.request
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Callable, Optional

from ..httpsafe import https_or_loopback

# Only platforms whose post settings were read from SocioBird's own schema (integrationSchema) are allowed. Left out on purpose: dev.to and
# the others are articles, botsab is a WhatsApp group bot (no schema was checked for either).
SUPPORTED = ("youtube", "instagram", "instagram-standalone", "tiktok", "facebook", "x", "linkedin", "linkedin-page", "telegram", "threads")
MAX_UPLOAD = 250 * 1024 * 1024
LIMITS = {"youtube": 5000, "instagram": 2200, "instagram-standalone": 2200, "tiktok": 2000, "facebook": 63206, "x": 280,
          "linkedin": 3000, "linkedin-page": 3000, "telegram": 4096, "threads": 500}
_CTRL = re.compile(r"[\x00-\x08\x0b-\x1f\x7f]")


class PublishError(RuntimeError):
    """A sentence that is safe to show a person. ``transient``: asking again may work (a busy or unreachable server); ``rate_limited``: SocioBird said "slow down"
    before doing anything, so even a request that creates something can be repeated."""

    def __init__(self, message: str = "", *, transient: bool = False, rate_limited: bool = False):
        super().__init__(message)
        self.transient, self.rate_limited = transient, rate_limited


class _MultipartFile:
    """A ``multipart/form-data`` body with one file field, read from the disk as it is sent: a clip is never held in memory (twice) while it uploads."""

    def __init__(self, name: str, path: Path, ctype: str, boundary: str):
        safe = re.sub(r'[\r\n"]', "_", name)
        self._head = (f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="{safe}"\r\nContent-Type: {ctype}\r\n\r\n').encode()
        self._tail = f"\r\n--{boundary}--\r\n".encode()
        self._path = Path(path)
        self._size = self._path.stat().st_size
        self._file = None
        self._stage, self._pos = 0, 0                 # 0 head, 1 file, 2 tail, 3 done

    def __len__(self) -> int:
        return len(self._head) + self._size + len(self._tail)

    def read(self, n: int = -1) -> bytes:
        n = len(self) if n is None or n < 0 else n
        out = bytearray()
        while n > 0 and self._stage < 3:
            if self._stage == 1:
                if self._file is None:
                    self._file = open(self._path, "rb")
                chunk = self._file.read(n)
                if not chunk:
                    self.close()
                    self._stage, self._pos = 2, 0
                    continue
            else:
                part = self._head if self._stage == 0 else self._tail
                chunk = part[self._pos:self._pos + n]
                self._pos += len(chunk)
                if self._pos >= len(part):
                    self._stage, self._pos = self._stage + 1, 0
            out += chunk
            n -= len(chunk)
        return bytes(out)

    def close(self) -> None:
        if self._file is not None:
            self._file.close()
            self._file = None


@dataclass
class Channel:
    id: str
    name: str
    platform: str
    brand: str = ""             # SocioBird's "customer" (group) the channel belongs to: Lokayat, Thet Marathi, ...


def caption_html(text: str, platform: str) -> str:
    """Plain text in, the small HTML subset SocioBird accepts out: one ``<p>`` per line, everything escaped."""
    text = _CTRL.sub(" ", text or "").strip()[: LIMITS.get(platform, 2000)]
    lines = [ln.strip() for ln in text.splitlines()]
    return "".join(f"<p>{html.escape(ln, quote=False)}</p>" for ln in lines if ln) or "<p></p>"


def settings_for(platform: str, *, title: str, privacy: str = "public", made_for_kids: bool = False,
                 ai_generated: bool = False) -> dict:
    """The per-platform settings SocioBird's schema requires. ``privacy``: public | unlisted | private."""
    if privacy not in ("public", "unlisted", "private"):
        raise PublishError("Choose public, unlisted or private.")
    title = _CTRL.sub(" ", title or "").strip()
    if platform == "youtube":
        if len(title) < 2:
            raise PublishError("YouTube needs a title of at least 2 characters.")
        return {"__type": platform, "title": title[:100], "type": privacy,
                "selfDeclaredMadeForKids": "yes" if made_for_kids else "no"}
    if platform in ("instagram", "instagram-standalone"):
        return {"__type": platform, "post_type": "post"}                         # a video post is published as a Reel
    if platform == "tiktok":
        level = {"public": "PUBLIC_TO_EVERYONE", "unlisted": "FOLLOWER_OF_CREATOR", "private": "SELF_ONLY"}[privacy]
        return {"__type": platform, "title": title[:90], "privacy_level": level, "duet": True, "stitch": True, "comment": True,
                "autoAddMusic": "no", "brand_content_toggle": False, "brand_organic_toggle": False,
                "content_posting_method": "DIRECT_POST", "video_made_with_ai": bool(ai_generated)}
    if platform == "facebook":
        return {"__type": platform, "post_type": "post"}                         # a video post (not a story)
    if platform == "x":
        return {"__type": platform, "who_can_reply_post": "everyone", "made_with_ai": bool(ai_generated)}
    if platform in ("linkedin", "linkedin-page"):
        return {"__type": platform, "post_as_images_carousel": False}
    if platform in ("telegram", "threads"):
        return {"__type": platform}                                              # SocioBird's schema: "No additional settings required" (Threads: at most 500 characters)
    raise PublishError("That platform is not supported yet.")


USER_AGENT = "ClipCrow/1.0 (+https://github.com/halleshubham/ClipCrow)"


class SocioBird:
    def __init__(self, base_url: str, api_key: str, *, request: Callable[..., dict] | None = None, check_remote: Callable[[str], Optional[int]] | None = None,
                 sleep: Callable[[float], None] = time.sleep):
        if not (base_url and api_key):
            raise ValueError("SocioBird needs a base URL and an API key")
        if not https_or_loopback(base_url):
            raise ValueError("the SocioBird address must be https")
        self.base, self._key = base_url.rstrip("/"), api_key
        self._request = request or self._http
        # How big is the uploaded copy? Only asked of the real network client: an injected ``request`` (a test) never reaches out.
        self._remote_size = check_remote if check_remote is not None else (None if request is not None else _remote_size)
        self._sleep = sleep

    @classmethod
    def from_env(cls) -> Optional["SocioBird"]:
        url, key = os.environ.get("SOCIOBIRD_API_URL", ""), os.environ.get("SOCIOBIRD_API_KEY", "")
        return cls(url, key) if url and key else None

    # --- transport ----------------------------------------------------------------------------------
    def _http(self, method: str, path: str, *, json_body: dict | None = None, file: tuple[str, "bytes | Path", str] | None = None) -> dict | list:
        headers = {"Authorization": self._key, "User-Agent": USER_AGENT}      # Cloudflare in front of SocioBird refuses urllib's own (error 1010)
        data = None
        body_file = None
        if file is not None:
            name, content, ctype = file
            boundary = uuid.uuid4().hex
            headers["Content-Type"] = f"multipart/form-data; boundary={boundary}"
            if isinstance(content, (bytes, bytearray)):
                data = (f"--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"{name}\"\r\n"
                        f"Content-Type: {ctype}\r\n\r\n").encode() + bytes(content) + f"\r\n--{boundary}--\r\n".encode()
            else:                                                              # a path: sent from the disk, with its length known up front
                body_file = data = _MultipartFile(name, Path(content), ctype, boundary)
                headers["Content-Length"] = str(len(body_file))
        elif json_body is not None:
            data = json.dumps(json_body).encode()
            headers["Content-Type"] = "application/json"
        req = urllib.request.Request(self.base + path, method=method, data=data, headers=headers)
        try:
            with urllib.request.urlopen(req, timeout=300 if file else 30) as r:     # noqa: S310 (operator-configured https)
                return json.loads(r.read(5_000_000) or b"{}")
        except urllib.error.HTTPError as e:
            raise PublishError(f"SocioBird refused the request ({e.code}).", transient=e.code in (408, 429) or e.code >= 500, rate_limited=e.code == 429) from None
        except ValueError:                                                      # it answered, but not with JSON: usually the web page, not the API
            raise PublishError("SocioBird did not answer like its API. Check SOCIOBIRD_API_URL: it should end in /api.") from None
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            raise PublishError("SocioBird could not be reached.", transient=True) from None
        finally:
            if body_file is not None:
                body_file.close()

    # --- calls --------------------------------------------------------------------------------------
    def channels(self) -> list[Channel]:
        raw = self._request("GET", "/public/v1/integrations")
        out = []
        for c in raw if isinstance(raw, list) else []:
            if not isinstance(c, dict) or c.get("disabled"):
                continue
            platform = str(c.get("identifier") or c.get("providerIdentifier") or "")
            if platform in SUPPORTED and c.get("id"):
                cust = c.get("customer") if isinstance(c.get("customer"), dict) else {}
                out.append(Channel(str(c["id"]), str(c.get("name") or platform)[:80], platform, str(cust.get("name") or "")[:60]))
        return out

    def upload(self, path: Path, *, attempts: int = 3) -> dict:
        """Send the clip and make sure the copy SocioBird holds is all of it. A busy or unreachable server, or a copy of the wrong size, is tried again (up to
        ``attempts`` times, with a pause): uploading twice only costs a duplicate in SocioBird's library, publishing a short video costs the post."""
        size = path.stat().st_size
        if size > MAX_UPLOAD:
            raise PublishError("That video is too large to upload.")
        last: PublishError | None = None
        for n in range(attempts):
            if n:
                self._sleep(2.0 * 3 ** (n - 1))                                 # 2 s, then 6 s
            try:
                res = self._request("POST", "/public/v1/upload", file=(path.name, path, "video/mp4"))
            except PublishError as e:
                if not e.transient:
                    raise
                last = e
                continue
            if not isinstance(res, dict) or not res.get("id") or not res.get("path"):
                raise PublishError("SocioBird did not accept the video.")
            media = {"id": str(res["id"]), "path": str(res["path"])}
            got = self._remote_size(media["path"]) if self._remote_size else None
            if got is None or got == size:                                      # None: the copy could not be measured, which is not a reason to refuse it
                return media
            last = PublishError(f"The video reached SocioBird incomplete ({got:,} of {size:,} bytes).", transient=True)
        raise last or PublishError("The video could not be uploaded.")

    def post(self, channel: Channel, content: str, media: dict, settings: dict, *, when: datetime | None) -> str:
        body = {"type": "schedule" if when else "now", "date": (when or datetime.now(timezone.utc)).strftime("%Y-%m-%dT%H:%M:%S.000Z"),
                "shortLink": False, "tags": [],
                "posts": [{"integration": {"id": channel.id}, "value": [{"content": content, "image": [media]}], "settings": settings}]}
        for n in range(3):                                                      # only "slow down" is repeated: any other failure may have created the post already
            try:
                res = self._request("POST", "/public/v1/posts", json_body=body)
                break
            except PublishError as e:
                if not e.rate_limited or n == 2:
                    raise
                self._sleep(5.0 * (n + 1))
        first = (res[0] if isinstance(res, list) and res else res) or {}
        return str(first.get("postId") or first.get("id") or "") if isinstance(first, dict) else ""


def _remote_size(url: str) -> Optional[int]:
    """The size in bytes of the file at ``url`` as the server holds it (one byte requested, the answer says the total), or None when it cannot be told."""
    if not https_or_loopback(url):
        return None
    req = urllib.request.Request(url, headers={"Range": "bytes=0-0", "User-Agent": USER_AGENT})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:                      # noqa: S310 (a link SocioBird just gave us, https only)
            total = (r.headers.get("Content-Range") or "").rpartition("/")[2]
            if total.isdigit():
                return int(total)
            if r.status == 200 and (r.headers.get("Content-Length") or "").isdigit():
                return int(r.headers["Content-Length"])
    except (urllib.error.URLError, TimeoutError, ConnectionError, ValueError):
        pass
    return None


def validate_when(when: Optional[str]) -> Optional[datetime]:
    if not when:
        return None
    try:
        dt = datetime.fromisoformat(when.replace("Z", "+00:00"))
    except ValueError:
        raise PublishError("That date is not valid.") from None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    now = datetime.now(timezone.utc)
    if dt < now + timedelta(minutes=2):
        raise PublishError("Pick a time at least a few minutes from now, or leave it empty to post now.")
    if dt > now + timedelta(days=365):
        raise PublishError("That is more than a year away.")
    return dt.astimezone(timezone.utc)
