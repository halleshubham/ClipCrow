"""Editing one clip after the AI planned it.

An edit is a small, closed set of fields (``ClipEdit``), never a raw EDL: a person can change the title, the
hook, the lower third, a stat, the captions, the cut points and how the picture is framed, and nothing else.
``apply_edit`` is a pure function: it returns a new, fully validated EDL, or raises ``ValueError`` with a
message written for a person. Slow work (re-planning the framing, rendering) happens afterwards, in the job
runner, so a request never waits for it.

Honesty: the AI's own decisions stay in ``clip.ai.decided``; what a person changed is added to
``clip.ai.notes`` ("edited by a person: ..."), so the usage record never claims the AI wrote a line it did not.
"""
from __future__ import annotations

import re
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, ValidationError

from .. import branding, fonts
from ..edl import EDL, Clip, ClipAI, HexColor
from ..punch import plan_punch_ins, sentence_spans
from ..transitions import hard_cuts

MIN_SECONDS, MAX_SECONDS = 3.0, 90.0
MAX_SCRIPT_WORDS = 40_000   # the whole script offered for picking a start and an end (a two-hour talk is about 20,000 words)
WORD_CONTEXT = 6.0          # seconds of transcript shown around the clip for picking cut points


class _M(BaseModel):
    model_config = ConfigDict(extra="forbid")


class CaptionsEdit(_M):
    enabled: Optional[bool] = None
    max_words: Optional[int] = Field(default=None, ge=1, le=8)
    color: Optional[HexColor] = None
    highlight_color: Optional[HexColor] = None
    top_px: Optional[int] = Field(default=None, ge=0, le=1800)
    font_family: Optional[str] = None
    animation: Optional[Literal["pop", "fade", "slide", "karaoke"]] = None


class ClipEdit(_M):
    """``None`` leaves a field alone; for the text fields ``""`` removes the overlay."""
    title: Optional[str] = Field(default=None, max_length=120)
    source_in: Optional[float] = Field(default=None, ge=0)
    source_out: Optional[float] = Field(default=None, gt=0)
    captions: Optional[CaptionsEdit] = None
    hook: Optional[str] = Field(default=None, max_length=120)
    speaker_name: Optional[str] = Field(default=None, max_length=60)
    speaker_title: Optional[str] = Field(default=None, max_length=60)
    stat: Optional[str] = Field(default=None, max_length=40)
    framing: Optional[Literal["auto", "cover", "fit_blur"]] = None
    follow: Optional[int] = Field(default=None, ge=-1, le=9)    # a person on screen to stay on for the whole clip (0 = the first from the left); -1 = back to following the voice
    multi: Optional[Literal["switch", "split", "off"]] = None
    punch_ins: Optional[bool] = None            # slow push-ins at sentence starts: on or off
    drop_pictures: Optional[list[str]] = Field(default=None, max_length=8)   # ids of picture overlays to remove
    cover: Optional[bool] = None                # the bold title for the first frames: on or off
    cover_text: Optional[str] = Field(default=None, max_length=80)   # its words ("" = back to the hook / title)
    logo: Optional[bool] = None                 # the brand logo (only when the job has one)
    banner: Optional[bool] = None               # the "watch the full video" banner (only when the job has one)
    outro: Optional[bool] = None                # the ending video (only when the job has one)
    transition: Optional[Literal["none", "flash", "blur", "dip", "whip"]] = None   # a look for every hard cut, or none
    music: Optional[bool] = None                # the background track (only when the job has one)
    sfx: Optional[bool] = None                  # the quiet sound cues: on or off (the level stays as it was made)


def _first_line(e: ValidationError) -> str:
    err = e.errors()[0]
    where = ".".join(str(x) for x in err["loc"] if x not in ("clips",))
    return f"{where}: {err['msg']}" if where else err["msg"]


def _overlay(overlays: list[dict], kind: str) -> Optional[dict]:
    return next((o for o in overlays if o["kind"] == kind), None)


def _set_text(overlays: list[dict], kind: str, field: str, value: str, new: dict) -> bool:
    """Set/add/remove a one-text overlay. Returns whether anything changed."""
    o = _overlay(overlays, kind)
    value = value.strip()
    if not value:
        if o is None:
            return False
        overlays.remove(o)
        return True
    if o is None:
        overlays.append({**new, field: value})
        return True
    if o[field] == value:
        return False
    o[field] = value
    return True


def _brand_edit(edl: EDL, clip: Clip, d: dict, edit: ClipEdit) -> list[str]:
    """Cover title, logo and ending video: switched on and off, never re-styled here (the style stays as it was made)."""
    changed: list[str] = []
    cur = d.get("cover")
    hook = next((o["text"] for o in d["overlays"] if o["kind"] == "hook" and o.get("text", "").strip()), "")
    default = re.sub(r"\s+", " ", hook or d.get("title", "")).strip()[:80]
    was = branding.cover_text(clip)                                   # what the cover said by default before this edit (the hook, else the title)
    # A cover whose words nobody wrote follows the hook line / title: change those and the cover changes with them. Words a person typed stay as they are.
    follows = bool(cur and cur.get("enabled", True) and edit.cover_text is None and cur.get("text") == was and default and default != was)
    if edit.cover is not None or edit.cover_text is not None or follows:
        text = (cur or {}).get("text") or default
        if follows:
            text = default
        if edit.cover_text is not None:
            text = edit.cover_text.strip() or default          # "" goes back to the hook (or title)
        if edit.cover is False:
            if cur and cur.get("enabled", True):
                cur["enabled"] = False
                changed.append("cover")
        else:                                                   # giving the words switches it on
            if not text:
                raise ValueError("The cover needs some words: this clip has no hook or title to use.")
            base = cur
            if base is None:
                made = branding.make_cover(clip, branding.BrandKit(), text)
                if made is None:
                    raise ValueError("This clip is too short for a cover title.")
                base = made.model_dump(exclude_none=True)
            new = {**base, "text": text[:80], "enabled": True}
            if new != cur:
                d["cover"] = new
                changed.append("cover")
    for name, label, asset in (("logo", "logo", "brand-logo"), ("outro", "ending video", "brand-outro"), ("music", "background music", "brand-music")):
        want = getattr(edit, name)
        if want is None:
            continue
        cur = d.get(name)
        if want:
            if cur is None:
                if not any(a.id == asset for a in edl.assets):
                    raise ValueError(f"This job has no {label}: add one on the Brand page and make the clips again.")
                d[name] = {"asset": asset}
                changed.append(label)
            elif not cur.get("enabled", True):
                cur["enabled"] = True
                changed.append(label)
        elif cur and cur.get("enabled", True):
            cur["enabled"] = False
            changed.append(label)
    if edit.banner is not None:
        cur = d.get("banner")
        if edit.banner and cur is None:
            raise ValueError("This job has no banner: set one up on the Brand page and make the clips again.")
        if cur and cur.get("enabled", True) != edit.banner:
            cur["enabled"] = edit.banner
            changed.append("banner")
    if edit.transition is not None:
        cur = d.get("transition")
        if edit.transition == "none":
            if cur and cur.get("enabled", True):
                cur["enabled"] = False
                changed.append("transition")
        elif not cur or not cur.get("enabled", True) or cur.get("style") != edit.transition:
            d["transition"] = {"style": edit.transition, "enabled": True}
            changed.append("transition")
    if edit.sfx is not None:
        cur = d.get("sfx")
        if edit.sfx:
            if cur is None:
                d["sfx"] = {}
                changed.append("sound cues")
            elif not cur.get("enabled", True):
                cur["enabled"] = True
                changed.append("sound cues")
        elif cur and cur.get("enabled", True):
            cur["enabled"] = False
            changed.append("sound cues")
    return changed


def max_seconds_for(clip) -> float:
    """Shorts stay within 90 s; a long clip (a whole cleaned recording) may be trimmed but not made longer than it is."""
    return max(MAX_SECONDS, clip.duration)


def apply_edit(edl: EDL, clip_id: str, edit: ClipEdit, *, source_duration: float, seat_cx: list[float] | None = None) -> tuple[EDL, Optional[str]]:
    """The edited EDL and, when the framing must be planned again, the multi-speaker mode to plan with.

    Framing is re-planned when a person asks for ``auto`` (or a ``multi`` mode), or when they move the cut
    points of a clip whose framing followed faces: the old keyframes belong to the old window."""
    clip = next((c for c in edl.clips if c.id == clip_id), None)
    if clip is None:
        raise ValueError("No such clip.")
    d = clip.model_dump(exclude_none=True)
    changed: list[str] = []

    if edit.title is not None and edit.title.strip() != clip.title:
        d["title"] = edit.title.strip()
        changed.append("title")

    t_in = clip.source_in if edit.source_in is None else edit.source_in
    t_out = clip.source_out if edit.source_out is None else edit.source_out
    trimmed = (t_in, t_out) != (clip.source_in, clip.source_out)
    if trimmed:
        if t_out - t_in < MIN_SECONDS:
            raise ValueError(f"A clip needs at least {MIN_SECONDS:.0f} seconds.")
        limit = max_seconds_for(clip)
        if t_out - t_in > limit:
            raise ValueError(f"A clip can be at most {limit:.0f} seconds.")
        if t_out > source_duration + 0.05:
            raise ValueError(f"The end is past the end of the video ({source_duration:.0f} s).")
        d["source_in"], d["source_out"] = round(t_in, 3), round(t_out, 3)
        changed.append("cut points")
        # overlays that would appear after the new end are dropped; word-anchored ones keep their anchor
        d["overlays"] = [o for o in d["overlays"] if o.get("t_in") is None or o["t_in"] < (t_out - t_in) - 0.3]
        shift = t_in - clip.source_in                            # punch-in times are clip time: they move with the start
        d["layout"]["punch_ins"] = [{**p, "t": round(p["t"] - shift, 3)} for p in d["layout"].get("punch_ins", [])
                                    if p["t"] - shift >= 0 and p["t"] - shift + p["duration"] <= (t_out - t_in) - 0.3]

    if edit.captions is not None:
        cap = d["captions"]
        for name, value in edit.captions.model_dump(exclude_none=True).items():
            if name == "font_family" and value not in fonts.KNOWN:
                raise ValueError(f"Unknown caption font; choose one of: {', '.join(sorted(fonts.KNOWN))}.")
            if cap.get(name) != value:
                cap[name] = value
                if "captions" not in changed:
                    changed.append("captions")

    ov = d["overlays"]
    if edit.hook is not None and _set_text(ov, "hook", "text", edit.hook, {"kind": "hook", "id": "hook", "t_in": 0.3, "duration": 2.5}):
        changed.append("hook")
    if edit.stat is not None and _set_text(ov, "stat_pill", "text", edit.stat, {"kind": "stat_pill", "id": "stat", "t_in": 1.0, "duration": 2.5}):
        changed.append("stat")
    if edit.speaker_name is not None or edit.speaker_title is not None:
        lt = _overlay(ov, "lower_third")
        name = (edit.speaker_name if edit.speaker_name is not None else (lt or {}).get("title", "")).strip()
        role = (edit.speaker_title if edit.speaker_title is not None else (lt or {}).get("subtitle", "")).strip()
        before = [(o.get("title"), o.get("subtitle")) for o in ov if o["kind"] == "lower_third"]
        if not name:
            ov[:] = [o for o in ov if o["kind"] != "lower_third"]
        elif lt is None:
            ov.append({"kind": "lower_third", "id": "speaker", "t_in": 1.0, "duration": 3.0, "title": name, "subtitle": role})
        else:
            lt["title"], lt["subtitle"] = name, role
        if before != [(o.get("title"), o.get("subtitle")) for o in ov if o["kind"] == "lower_third"]:
            changed.append("lower third")

    if edit.drop_pictures:
        gone = set(edit.drop_pictures)
        if any(not re.fullmatch(r"[A-Za-z0-9_-]{1,40}", g) for g in gone):
            raise ValueError("Unknown picture.")
        before = len(ov)
        ov[:] = [o for o in ov if not (o["kind"] == "media" and o["id"] in gone)]
        if len(ov) != before:
            changed.append("pictures")

    changed += _brand_edit(edl, clip, d, edit)

    replan: Optional[str] = None
    layout = d["layout"]
    if edit.follow is not None and edit.follow >= 0:
        if not seat_cx or edit.follow >= len(seat_cx):
            raise ValueError("This video has no such person to follow.")
        d["layout"] = {**layout, "framing": "track", "reframe": [{"t": 0.0, "cx": seat_cx[edit.follow]}], "split": [], "fit_spans": []}
        changed.append("framing")
    elif edit.framing in ("cover", "fit_blur"):
        if layout["framing"] != edit.framing or layout.get("reframe") or layout.get("split"):
            d["layout"] = {**layout, "framing": edit.framing, "reframe": [], "split": [], "fit_spans": []}
            changed.append("framing")
    elif edit.follow == -1 or edit.framing == "auto" or edit.multi is not None:
        replan = edit.multi or "switch"
        changed.append("framing")
    elif trimmed and layout["framing"] in ("track", "split"):
        replan = "switch"
    if replan:
        d["layout"] = {**d["layout"], "framing": "cover", "reframe": [], "split": [], "fit_spans": []}      # apply_framing plans it afresh
    if edit.punch_ins is not None:
        have = bool(d["layout"].get("punch_ins"))
        if edit.punch_ins and not have:
            if d["layout"]["framing"] in ("split", "fit_blur") or edit.framing == "fit_blur":
                raise ValueError("Push-ins do not suit stacked people or a blurred whole-frame fit.")
            spans = sentence_spans(edl.transcript, d["source_in"], d["source_out"])
            plan = plan_punch_ins(spans, d["source_out"] - d["source_in"])
            if not plan:
                raise ValueError("This clip has no sentence start where a push-in would fit.")
            d["layout"]["punch_ins"] = plan
            changed.append("push-ins")
        elif not edit.punch_ins and have:
            d["layout"]["punch_ins"] = []
            changed.append("push-ins")

    if not changed and replan is None:
        return edl, None

    if clip.ai is not None and changed:
        notes = [n for n in d["ai"]["notes"] if not n.startswith("edited by a person")]
        d["ai"]["notes"] = notes + ["edited by a person: " + ", ".join(sorted(set(changed)))]

    try:
        new = Clip.model_validate(d)
        clips = [new if c.id == clip_id else c for c in edl.clips]
        used = {o.asset for c in clips for o in c.overlays if o.kind == "media"}
        # a removed picture must not keep counting: an unused AI image would still ask for an AI disclosure
        assets = [a for a in edl.assets if a.origin not in ("capture", "ai_image") or a.id in used]
        return EDL.model_validate({**edl.model_dump(exclude_none=True), "assets": [a.model_dump(exclude_defaults=True) for a in assets],
                                   "clips": [c.model_dump(exclude_none=True) for c in clips]}), replan
    except ValidationError as e:
        raise ValueError(f"That change is not allowed. {_first_line(e)}") from e


def script_view(edl: EDL) -> dict:
    """The WHOLE transcript as ``[word, start, end]`` rows, for choosing a clip's first and last word anywhere in the recording (``clip_view`` only carries the words around the clip)."""
    rows = [[w.w, round(w.s, 2), round(w.e, 2)] for w in edl.transcript[:MAX_SCRIPT_WORDS]]
    return {"words": rows, "truncated": len(edl.transcript) > MAX_SCRIPT_WORDS}


def clip_view(edl: EDL, clip_id: str, *, source_duration: float) -> dict:
    """Everything the editor form shows for one clip, with plain values the UI can put in inputs."""
    clip = next((c for c in edl.clips if c.id == clip_id), None)
    if clip is None:
        raise KeyError(clip_id)
    ov = {o.kind: o for o in clip.overlays}
    cap = clip.captions
    lo, hi = clip.source_in - WORD_CONTEXT, clip.source_out + WORD_CONTEXT
    words = [{"i": i, "w": w.w, "s": round(w.s, 2), "e": round(w.e, 2)}
             for i, w in enumerate(edl.transcript) if hi >= w.s and w.e >= lo]
    return {
        "id": clip.id, "title": clip.title, "source_in": clip.source_in, "source_out": clip.source_out,
        "source_duration": source_duration, "min_seconds": MIN_SECONDS, "max_seconds": max_seconds_for(clip),
        "hook": getattr(ov.get("hook"), "text", ""),
        "stat": getattr(ov.get("stat_pill"), "text", ""),
        "speaker_name": getattr(ov.get("lower_third"), "title", ""),
        "speaker_title": getattr(ov.get("lower_third"), "subtitle", ""),
        "captions": {"enabled": cap.enabled, "max_words": cap.max_words, "color": cap.color,
                     "highlight_color": cap.highlight_color, "top_px": cap.top_px, "font_family": cap.font_family, "animation": cap.animation},
        "fonts": sorted(fonts.KNOWN),
        "framing": clip.layout.framing, "people": len(clip.layout.split) or None,
        "punch_ins": bool(clip.layout.punch_ins),
        "pictures": [{"id": o.id, "caption": o.caption, "t": o.t_in, "placement": o.placement,
                      "ai": next((a.ai for a in edl.assets if a.id == o.asset), "none"),
                      "source": next((a.source_url for a in edl.assets if a.id == o.asset), "")}
                     for o in clip.overlays if o.kind == "media"],
        "cover": {"on": bool(clip.cover and clip.cover.enabled), "text": clip.cover.text if clip.cover else branding.cover_text(clip),
                  "ms": clip.cover.duration_ms if clip.cover else 250},
        "logo": {"available": any(a.id == "brand-logo" for a in edl.assets), "on": bool(clip.logo and clip.logo.enabled)},
        "banner": {"available": clip.banner is not None, "on": bool(clip.banner and clip.banner.enabled)},
        "outro": {"available": any(a.id == "brand-outro" for a in edl.assets), "on": bool(clip.outro and clip.outro.enabled)},
        "music": {"available": any(a.id == "brand-music" for a in edl.assets), "on": bool(clip.music and clip.music.enabled)},
        "sfx": {"on": bool(clip.sfx and clip.sfx.enabled)},
        "transition": {"style": clip.transition.style if clip.transition and clip.transition.enabled else "none", "cuts": len(hard_cuts(clip))},
        "canvas": {"width": edl.render.width, "height": edl.render.height},
        "words": words,
        "edited": any(n.startswith("edited by a person") for n in (clip.ai.notes if clip.ai else [])),
    }


# --- the transcript: look at it, correct its words ----------------------------------------------------------------------

MAX_SENTENCE_CHARS = 600
MAX_TRANSCRIPT_EDITS = 400


class SentenceEdit(_M):
    id: int = Field(ge=0, le=1_000_000)
    start: float = Field(ge=0, le=86_400)           # the sentence as the person saw it: a stale page is refused, never applied to other words
    text: str = Field(max_length=MAX_SENTENCE_CHARS)


class TranscriptEdit(_M):
    edits: list[SentenceEdit] = Field(min_length=1, max_length=MAX_TRANSCRIPT_EDITS)


def _sentences(edl: EDL):
    """The plan's words cut into sentences exactly as the planner did (same function, same words)."""
    from ..planner.transcript import parse_transcript
    if not edl.transcript:
        raise ValueError("This plan has no transcript.")
    if any(b.s < a.s for a, b in zip(edl.transcript, edl.transcript[1:])):
        raise ValueError("The transcript of this plan cannot be edited.")
    return parse_transcript({"language": edl.language.primary,
                             "words": [{"w": w.w, "s": w.s, "e": w.e} for w in edl.transcript]}).sentences


def transcript_view(edl: EDL, raw_words: Optional[list] = None) -> dict:
    """Sentences with their times and the clips that show them. ``raw_words`` (what the recogniser first wrote, same timeline) marks the
    sentences the AI corrected, with the original text."""
    out = []
    for s in _sentences(edl):
        row = {"id": s.id, "start": round(s.start, 3), "end": round(s.end, 3), "text": s.text,
               "clips": [c.id for c in edl.clips if s.end > c.source_in and s.start < c.source_out]}
        if raw_words is not None:
            was = " ".join(str(w.get("w", "")).strip() for w in raw_words if s.start - 0.02 <= float(w.get("s", -1)) < s.end - 0.01)
            if was and was != s.text:
                row["original"] = was[:MAX_SENTENCE_CHARS * 2]
        out.append(row)
    return {"language": edl.language.primary, "sentences": out}


def apply_transcript(edl: EDL, edit: TranscriptEdit) -> tuple[EDL, list[str]]:
    """The EDL with corrected words and the ids of the clips whose captions changed. A sentence keeps its time span: the new words are spread over
    it in proportion to their length (the same number of words keeps every word's own time). Cut points never move."""
    from ..textfix import _retime
    sents = {s.id: s for s in _sentences(edl)}
    words = [w.model_dump(exclude_none=True) for w in edl.transcript]
    replace: dict[int, list[dict]] = {}
    touched: list[tuple[float, float]] = []
    for e in edit.edits:
        s = sents.get(e.id)
        if s is None or abs(s.start - e.start) > 0.05:
            raise ValueError("The transcript has changed since you opened it. Reload the page and try again.")
        text = " ".join(e.text.split())
        if not text or len(text) > MAX_SENTENCE_CHARS or any(c in e.text for c in "\r\n\x00"):
            raise ValueError("Each sentence needs some text on one line (up to 600 characters). Leave a sentence as it is instead of emptying it.")
        old = edl.transcript[s.first:s.last + 1]
        if text == " ".join(w.w for w in old) or e.id in replace:
            continue
        new = _retime(old, text.split())
        for d in new:
            if edl.transcript[s.first].speaker:
                d["speaker"] = edl.transcript[s.first].speaker
        replace[e.id] = new
        touched.append((s.start, s.end))
    if not replace:
        return edl, []
    out: list[dict] = []
    skip: set[int] = set()
    first_of = {sents[i].first: i for i in replace}
    for idx, w in enumerate(words):
        if idx in first_of:
            out.extend(replace[first_of[idx]])
            skip.update(range(sents[first_of[idx]].first, sents[first_of[idx]].last + 1))
        elif idx not in skip:
            out.append(w)
    hit = [c.id for c in edl.clips if any(b > c.source_in and a < c.source_out for a, b in touched)]
    clips = []
    for c in edl.clips:
        if c.id in hit:
            note = "edited by a person: transcript"
            ai = c.ai or ClipAI()
            c = c.model_copy(update={"ai": ai.model_copy(update={"notes": ai.notes if note in ai.notes else [*ai.notes, note]})})
        clips.append(c)
    try:
        new_edl = EDL.model_validate({**edl.model_dump(exclude_none=True), "transcript": out,
                                      "clips": [c.model_dump(exclude_none=True) for c in clips]})
    except ValidationError as err:
        raise ValueError(_first_line(err)) from None
    return new_edl, hit
