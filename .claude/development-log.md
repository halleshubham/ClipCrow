# Development log

What was built, what real recordings taught us, and what is still open. Newest first. Add an entry (date, what, why, what to watch) whenever behaviour changes.
The rules that came out of these are in `development-rules.md`; this file is the story behind them.

## 2026-11-17 (job ba56794375f8: Marathi labelled Hindi)
- A 53-minute Marathi podcast was labelled Hindi (`vote_language`: Whisper's sound-only guess on 3 x 30 s windows, majority wins). The cost was visible: the planner wrote every title and hook in HINDI
  (`language_instruction("hi")`), while the captions (the speaker's words) stayed Marathi. The words themselves were unmistakable (852 Marathi-only function words against ~0 Hindi-only ones).
- Fix, two layers: `indic.settle_hi_mr` decodes the vote windows in the chosen language and lets `language_from_text` (Marathi-only vs Hindi-only function words, >= 8 of one and >= 3x the other) overrule the
  label BEFORE the long decode, and `make()` relabels after any transcription (a worker's, SraVaani's, a reused one) with the same rule. A language the person picked is never second-guessed.
  Workaround for older jobs: pick Marathi in "Spoken language" instead of Auto-detect.
- With `CLIPCROW_ASR=sravaani` Hindi and Marathi both go to SraVaani (it reads either), Whisper's vote only picks the engine and SraVaani's WORDS name the language (the Whisper-decode check is for the
  Whisper path only). A vote of another language (Nepali, Sanskrit) still goes to Whisper.

## 2026-11-17 (interface audit: icons, platform logos, short copy)
- Audited every page (new job, jobs, job, clip editor, share, styles, brand) at 360 px and desktop in both themes. Findings: text-only buttons and navigation, platform names as plain words on the share page, a long
  grey paragraph under almost every field and checkbox, an empty "Posts" card, unlabeled technical units on the brand page.
- Done: icon sheet (64 icons, `icons.css`), icons beside nav items/buttons/summaries/headings (from their words), platform logos with their colours on the share page and the posts list, long hints and checkbox
  explanations folded into "i" popovers (hover/focus/tap, Escape, hoverable), shorter file-limit labels on the brand page, an empty state for posts, a film icon in the jobs list. Rules in `docs/ui.md`.
- Not done: Styles page copy was not shortened beyond what `decorate()` does; the clip editor's long tooltips-by-title (`title=`) were left alone.

## 2026-11-17 (progress while telling people apart)
- The three slow steps of the speakers search now log a line at each quarter ("looking for the people on screen: 20 of 53 minutes", "listening for who speaks: 450 of 900 stretches", "matching voices to people: ..."), so
  a long video is no longer silent for many minutes (job ba56794375f8, a 53-minute video, showed one line for a long time).

## 2026-11-17 (the speakers task on the GPU worker)
- Built on the owner's request although the measurement said ~2 min saved: `speakers` task kind, `SpeakersIn` validation, `RemoteSpeakers` with server fallback, `worker.handle_speakers`, a GPU-capable
  `WavLMEmbedder(device="auto")`, `seats.analyse` split from caching. Workers need the new image AND a server that knows the kind (deploy the server first). Details and the CPU-torch limit: `docs/plan-speakers-on-worker.md`.

## 2026-11-17 (reel length)
- **Shortest / longest reel (seconds) replace the length dropdown** on the job form (15 and 60 prefilled). One end given: the other follows (`api.derive_lengths`: min only -> max = max(2 x min, min + 30);
  max only -> min = max/3). **Both empty: the whole video is one reel** (up to 15 minutes), in the UI and for API callers that send no length and no style (`whole` is implied). A style still sets the length.
  Cleaning a recording (a max of 90 s or less) empties both fields, as the old dropdown switched to "whole".

## 2026-11-17 (still later: metrics of job 9a4ddd051616, download all, stage times)
- **Download all reels**: `GET /api/jobs/<id>/clips.zip` (stored zip of the ready clips, named like the single downloads; bucket-only clips are fetched for it) and a button over the clips of a finished job.
- **Stage times**: `Stage.started/seconds`, shown on the job page ("took 2 min 10 s"). The log had no timings, so the frame stage of the first real several-people job (6 seats found for 4 people,
  3 voices, 10 clips) could not be read back; jobs from now on record it.
- **Seats**: tracks of one head found twice are merged (`seats.merge_seats`); the job showed 6 seats for 4 people (1 and 2, 5 and 6 on top of each other).
- Worker plan measured, not built (see `docs/plan-speakers-on-worker.md`).

## 2026-11-17 (later: three improvement ideas)
- **One person is detected by itself.** `seats.count_faces` looks at 16 frames (a few quick seeks); fewer than ~3 frames with two or more faces = one person: no seat search, no voices, and the empty result is
  cached in `speakers.json`. The form's "Follow one face" is now "One person on screen (skip the people check)" (`multi=off`, the explicit choice).
- **The same file twice reuses its transcript.** The runner fingerprints every upload (`Job.source_sha`, SHA-256); every job saves the recogniser's own output as `out/asr.json` (words, language, `engine`, date);
  `service/asr_cache.CachedTranscriber` wraps the transcribe function: a job of the SAME account with the same bytes and the same language setting starts from it (the log says when and by which recogniser);
  everything after (text correction, cleanup, planning, framing, render) runs as before. "Listen to the recording again" (`Params.fresh_transcript`) switches it off. Workers now report their `engine`
  (optional field; older workers show as "worker"). Not reused: other accounts' files, a different language setting, a damaged file, jobs made before this.
- **Planned, not built:** the speakers step on the GPU worker (`docs/plan-speakers-on-worker.md`); build it only if the measured stage takes more than ~4 minutes.

## 2026-11-17 (job 1f01b69cd70b: four people on screen, one or two talk, the reel showed the wrong one)
- **The voice decides who is shown.** `voices.py` finds who speaks when (WavLM speaker embeddings via `transformers`, 1.5 s windows, average-linkage clustering, turns snapped to pauses); `seats.py`
  finds the fixed seats (YuNet face detector, vendored ONNX in `clipcrow/models/`, MIT; falls back to the Haar cascade) and matches each voice to the seat whose mouth is busier while it is heard
  (lift >= 1.15 on a few watched turns per voice, one voice per seat, brute-force assignment). A voice with no seat is off screen. Saved as `out/speakers.json` (+ `speakers.jpg`, not mirrored to R2).
  `reframe.plan_voices` cuts to the speaker's seat at each change of voice (hard cut), ignores turns under 1 s, groups seats that fit one window, holds the last speaker through a short off-screen voice
  and shows the whole frame through one longer than 4 s. The old mouth-movement guess is only the fallback (no map, one voice, graphics mode, `multi=off`).
- **Cost/limits.** Only videos with >= 2 seats pay for voices (a few seconds of face finding otherwise); a 20-minute video takes a few minutes on the server CPU (face finding at <= 600 frames,
  ~0.2 s per voice window, a few hundred mouth frames). It assumes a camera that stays put. `CLIPCROW_SPEAKERS=0` switches voices off (tests set it). A model that will not load never fails a job.
- **Person in the loop.** Job page card "Who is who on screen" (picture with numbered seats, a sample of each voice, a menu per voice) -> `PUT /api/jobs/<id>/speakers` -> the clips that followed voices
  are framed again. A job made before this can run "Find who is speaking" (`POST .../speakers/build`, background). Clip editor: "Which person" (stay on person N, or follow the voice).
- **Not verified on the real source** (it cannot be fetched): checked on made-up videos with known speakers, and the real YuNet + WavLM components on a wide copy of a real reel (2 seats, 2 voices).

## 2026-11-16 (market research on retake removal: Descript, Gling, Tella, FireCut, Smart-Cut)
- **Reviewable cuts.** `GET /api/jobs/<id>/cleanup` lists every applied cut AND the AI's unapplied suggestions with a number; the job page has a switch for each and "Cut again with my choices"
  (`POST .../cleanup/review {applied: [numbers]}`). The choices are saved as `out/cleanup.review.json`; the job runs again from the saved words (`transcript.original.json`) and the ORIGINAL upload with
  exactly those cuts (`clean_video(cuts=...)`, nothing is detected again, the 70% cap does not apply), the clips are planned and rendered again (clip/word edits are lost; the minutes are not charged again,
  and a failed re-cut does not refund them).
- **Read-through acts.** `Check.suggest` (lines it suspects but will not cut) become `kind="suggested"`, `apply=False` cuts the person can switch on; the verify prompt now says that a fragment the next line
  restarts goes in `drop_more` (job 1717e2deda8a: it named the fragment and left it).
- **Best take** (`Params.clean_take = "best"`, `--clean-take best`, job form): the judge may swap, i.e. list a worse LATER take in `drop` and the earlier take it replaces in `keep` (one `keep` per `drop`,
  only retake/restart/false_start rule cuts come back). Default stays "last".
- **Restart after a short pause** (>= 0.45 s) when 5 of the 6 opening words come back (0.9 s needed 4 before); a kept aside is at most 6 words (`INSERT_MAX`). **Fades at every join 8 -> 20 ms.**
- **The deploy of fea5f37 never happened**: the restart lacked `?latest=true`, so Coolify restarted the OLD image (job 1717e2deda8a ran on old code). Always add `?latest=true` and confirm with a route only the new
  code has (`can_review` in `GET /api/jobs/<id>/cleanup`). Also fixed: `RealPipeline.run` used `Interruptible` without importing it (NameError on every real job since d07c816; the import sat in `reference_look`).

## 2026-11-15
- **A pause before the ending video**: the clip fades out, 400 ms of black and silence, the ending fades in (brand setting, 0 = straight cut). Asked for because the end looked abrupt.
- **First real direct clip upload (job 55350aaed187)**: the worker rendered a 37 s clip from a 4K source and began sending 49 MB to R2; the upload then sat with no output. A part could wait 900 s without data, 3 times,
  and printed nothing. Now: a quiet connection fails after 60 s, each part is logged, and after 3 failed tries a clip under 90 MB goes through the server instead (above that the failure is reported and the server renders).
  Tip for a stuck worker: the finished file is in the container at `/models/home/.cache/clipcrow-worker/<job>/out/<clip>.<task8>.mp4` until the worker stops: `docker cp` it out first.
- **SraVaani on the server** (CPU image now has torch CPU, transformers 5.23.0, sentencepiece, soundfile; Whisper stays the fallback). The server's job log had said "SraVaani unavailable (ModuleNotFoundError): using
  Whisper": `CLIPCROW_ASR=sravaani` was already set in Coolify but the image lacked the packages. Needs `HF_TOKEN` (a fresh token of an account with access) in Coolify for the model download.
- **A cancel that did not cancel** (job 47107ba0b5f7): a running job only noticed a cancel between steps, and one AI call or one recognition window can take minutes. Now every AI call is interruptible, recognition
  checks per window, `Cancelled` can no longer be swallowed, and the flag is saved (a deploy must not restart a cancelled job: it would have re-run that one).

## 2026-11-14
- **Adoption of the OpenReel ideas, step 1: loudness.** Every finished reel is brought to -14 LUFS (`loudness.py`). Why: one real clip was -22 LUFS and another -14.6, so viewers would reach for the volume.
  Not yet verified on a real render (tests use synthetic clips).
- **Adoption step 2: sound cues** (`cues.py`): quiet pop/whoosh/shutter/ding/click under the speech at overlays and push-ins, off by default, one checkbox on the job form and one per clip in the
  editor. Tested with synthetic audio only: a person has to listen to a real reel before it is switched on for anyone (levels, density, whether a click on every push-in is wanted). Not done: a music bed
  with ducking (licence risk), cues on hard cuts (the cleaned recording's seams are not in the EDL).
- **Adoption step 3: caption motion presets** (pop, fade, slide, karaoke) chosen per clip in the editor; default unchanged. Rendered once for real (demo clip with karaoke + cues + loudness): the active
  word was yellow, loudness -13.99 LUFS. Fonts for a local real render: `scripts/install_fonts.sh <dir>` then `CLIPCROW_FONT_DIR=<dir>` (the sandbox has none).
- **Adoption step 4: transitions, music and ducking.** Transitions (flash, blur, dip, whip) on hard cuts, rendered for real and looked at in frames. The cleanup's join times now travel in the EDL (`Clip.seams`), so
  cues and transitions can use the jump cuts. Music: the account uploads its own track (Brand page), the render ducks it under the speech with a sidechain compressor; ducking tested with real audio (bed 6+ dB
  lower under a tone than in the pause). One real render with transition + karaoke + cues + music: no warnings, -14.0 LUFS. All of it is OFF by default and unlistened-to on a real Marathi reel: judge by ear.
- **Built-in background tracks**: two instrumental 90 s tracks generated with the ElevenLabs music API ("Calm keys", "Bright pulse", `scripts/make_tracks.py`), selectable on the Brand page next to the upload.
  Not listened to by me (no ears): check them before offering them to anyone. A clip longer than 90 s loops the track with a hard seam.
- **Platform length/size checks: only YouTube Shorts (3 min, vertical) is noted on the Share page.** Searches for Instagram, TikTok, Facebook, X and LinkedIn limits returned third-party guides that
  disagree widely (Instagram 3-20 min, TikTok 10-60 min, Facebook 90 s to no cap) and no official page, so a check there would be guesswork. Add one only from the platform's own help page, with its date. Next on the list: ducking/SFX placed from the EDL's word times, platform length/size checks before posting, a closed set of transitions,
  caption animation presets.
- **Optional transcript check/edit** on the job page ("Check or fix the words"): sentences with times, the clips that use them, an "AI corrected" mark with what was first heard; saving re-renders only
  the affected clips. Why: Marathi recognition is still imperfect and captions show the words. A pre-cut review step (pause after recognition, before cleanup and planning) was NOT built: it needs a new job
  state, which touches minutes, drains and retention (see the rules).
- **OpenReel Video audit** (MIT, TypeScript, browser/desktop manual editor, WebCodecs export, in-browser Whisper): not comparable (manual NLE vs batch generator). Ideas worth taking, none of its code:
  two-pass `loudnorm` to -14 LUFS after render, ducking driven by the EDL's word times, a closed set of transitions compiled to GSAP, platform export presets with duration/size checks, a caption-animation
  preset enum, an undo snapshot per AI turn. Its loudness measure is approximate (not a model to copy); its export is not deterministic.
- **Pictures are the person's own.** The web service no longer opens web pages for an explainer (no capture, no SSRF surface there). A person adds screenshots (`POST /api/pictures`), the
  model is SHOWN them and places each by number. Why: server-side capture was slow, fragile and a security surface; a person knows which page matters. CLI `--link` still captures.
- **Sound library.** 8 short cues generated once with ElevenLabs (`scripts/make_sfx.py`, `clipcrow/sfx/`). Not wired into the render yet. First `click` came back silent (peak -49 dB): regenerated
  with a clearer prompt; the test now rejects silent sounds. Research brief (vendor pages only, no retention data): add keyword emphasis, sparse cut/zoom ticks, whooshes on cover/card/logo, a number
  reveal, then a ducked music bed (licence risk), a progress bar, zoom variety. Skip glitch, shake, grain, speed ramps.
- **New logo** everywhere (header tile, sign-in, favicons, README) from `docs/assets/logo-source.webp` by `scripts/make_logo_assets.py`. The art is dark, so it sits on a light tile in the dark UI.
- **GPU worker sends the clip straight to the bucket** (presigned multipart): clips of any length render on the GPU. Deployed (server first, then `docker pull` on the PC). Untested against real R2 until
  the first long clip; the fallback is a server render.
- **SraVaani** (ARTPARK-IISc, MIT, CPU) as an opt-in recogniser for Marathi/Hindi (`CLIPCROW_ASR=sravaani`, `asr_sravaani.py`): wrote every word incl. repeats on the 84 s test, word starts within
  0.1-0.3 s of ElevenLabs Scribe. Needs `torch transformers sentencepiece soundfile` and a Hugging Face token with access (gated, pinned revision). Whisper stays the fallback.
- ASR bake-off on the 84 s Marathi recording: Whisper lost ~21 s as "silence"; ElevenLabs Scribe, Sarvam (saaras:v3, 30 s REST limit) and SraVaani all kept the whole recording and the three repeats.
  Scribe: tight word times but Latin spellings of Marathi words. Sarvam: best spelling, no word times. Keys pasted in chat must be rotated.

## Earlier (before 2026-11-14)
- **Cleanup that reads first.** `Review` (intent, passages, drop) sees the WHOLE recording with the rules' cuts marked, then `verify_cuts` reads the result like a viewer. Fixed after job audits:
  speech Whisper returned no words for was deleted as dead air; one word stretched over seconds hid repeats; retakes of whole passages, reworded, were not caught; text correction smoothed away the
  stumbles the cleanup needs; the 45% removal cap refused real recordings (now 70%).
- **Long reels / whole video as one reel**, `edl.MAX_CLIP_SECONDS` 15 min; trim limit, render timeout and worker limit follow the clip's real length.
- **Direct browser -> R2 uploads** (multipart) removed the source-size cap except `--max-upload-mb`; validated live (3 GB accepted, 5 GB refused).
- **Marathi/Hindi recognition**: windowed 15 s decode, no prompt/VAD, `fill_holes`, `textfix.refine`, `clipcrow compare-asr`.
- **Slides/graphics option**, **fumble-free cut option** (adapted from the `fumble-free-cut` skill), **styles from a reference video**, **brand kit**, **social posting** (SocioBird: base URL
  `https://go.sociobird.app/api`, needs a User-Agent; Cloudflare turns an origin 502/504 into its own page, so the app uses 424 for upstream failures), **accounts and billing**, **object storage**.

## 2026-11-15 (audit of job 55350aaed187)
- **Restated phrase with a clause between the tries** ("X, many farmers said that, X is meagre"): the false-start rule used to cut the first X AND the clause (the quote's attribution was lost). Now only the repeat
  is cut when the words between (>= 2) were said in one breath (no filler, no pause >= 0.45 s inside or before the restart); a pause still marks an abandoned try and cuts it all.
- **Cuts before a removed word** stop `START_LAG` (0.12 s) early (recogniser starts trail the sound by ~0.1 s, a plosive burst leaked at the seam); quiet-point search window 60 -> 100 ms.
- **Run-on speech** (no punctuation, 40-word cap) is split at its longest pause (>= 12 words in), not mid-phrase. **Word ends** keep >= 0.12 s (`MIN_WORD`) so caption highlights never flash for 50 ms.
- **Digits are always Latin** (`edl.latin_digits`, applied by every EDL model and by the transcript loader): 33%, 1998, 1,00,300/-. The planner prompt is unchanged (the recorded replay is keyed on it).
- **Restart with changed endings** (job 1717e2deda8a: "कारण काय फार मांसाच्या | कारण काय भारी मांसाचं", the same opening, two words re-said with another ending, 0.35 s apart): rule 3 needs `n-1`
  same words and the changed word differed too much (`same_word` 0.85). It now also counts `kin_word` (same stem: >= 4 shared leading letters and 60% of the shorter word). The read-first verify
  noticed the fragment but "left it as is" (a problem it reports is never acted on): see Open.

## 2026-11-17 (several brands per account)
- **Brands**: an account holds up to 20 brands (`BrandStore`: `brand/<owner>/brands.json` + one folder per brand, ids `^[0-9a-f]{12}\Z`; the first use of an old single-brand account migrates its files into a brand called "My brand").
  A brand carries logo, ending video, music, look, the speaker's name/role and the default caption style (colour, highlight, font, animation, words per line, height). Routes take `?brand=<id>` (none = the default brand);
  `/api/brands` lists, creates, renames, sets the default and deletes (the last brand stays). Someone else's brand id is a 404.
- **A job fixes its brand when it is made** (`Params.brand`); changing the default later never moves it. The brand's speaker fills the lower third unless the job names someone; the brand's caption look applies unless the job
  picked a reference style (a style wins). A brand deleted after the job was made falls back to the copies in the job.
- UI: Brand page switcher (+ Speaker and Captions sections); New job has a Brand select (shown with two or more brands) that re-fills the logo/ending/music rows.

- **One or two people skip the people search** (`seats.is_small_group`): only a video where three or more faces are seen together in >= 20% of the 16 quick frames gets seats, voice listening and mouth watching; one or two people are
  framed the older way (`reframe` face/mouth tracking, no `speakers.json`, no who-is-who card). Trade-off: with two people the voice-to-seat matching is no longer used.

- **Run again** (`POST /api/jobs/{id}/retry`, button on the job page): a failed or cancelled job runs again from its saved video with its options; minutes are reserved again (the failed run refunded them).
  A job a restart interrupted twice is marked failed on purpose (so one that takes the server down cannot loop); this is how a person starts it again.

- The New job form now starts on **One person on screen** (`multi=off`, the quickest); "Several people" is a choice. `POST /api/jobs/{id}/retry` also takes `{"multi": ...}` and then runs a FINISHED job again with that option (its clips are replaced, minutes taken again).

- **Faces that are not people** (job ba56794375f8: a statue and a caption graphic were seats; the main voice got no seat and clip 2 cut to the statue): (1) `plausible` keeps a detection only when the detector scores >= 0.8 and the box is
  2.5-40% of the frame wide and 0.6-1.7 tall; (2) every seat carries `live`, the median change of its face picture between samples 1 s apart, and a seat that stays below 1.5 while another is above 3 is dropped ("never move" in the log);
  (3) seats within 3.5% of the frame are one place; (4) `assign` never gives a voice to a seat whose mouth region never changes (p90 < `ACT_FLOOR`) and a seat's own scale is floored at the noise; (5) the quick one-or-two-people check
  runs on the same filters, so a statue no longer makes a third person. Thresholds are first guesses checked on made-up videos only: watch the "never move" line on real recordings. Old `speakers.json` files stay as they were until "Find who is who" is run again.

- **The who-is-who picture is a typical moment** (`_typical_frame`): the middle, in time, of the sampled moments where the most of the final seats have a face, cut from the video at `picture_t` (before: the single frame with the most
  faces, which on a podcast is the intro card). `/api/jobs/{id}/speakers` also returns each seat's `w`, `h`, `seen` and `live` so a map that looks wrong can be explained from the job itself.

- **A worker's seats carry `live`** (`SeatIn.live`): the server's answer model forbids unknown fields, so a worker built after the still-face check would have been rejected ("did not deliver") and the server would have redone the work. Deploy the
  server BEFORE pulling a new worker image whenever the answer's shape grows.

- **Per-shot framing for one person** (`reframe.shot_cuts`, `pick_subject_per_shot`, `smooth_shots`): the sampled frames' tiny thumbnails (always taken now) show camera cuts (change > 25 and > 4x the usual between samples; a blip shorter than 0.5 s cuts
  away and back and is ignored). Each shot picks its own main face and the crop starts on it at the cut, a hard cut with no pan across the room; a shot with no face holds the last position. A clip with no cuts is framed exactly as before.
  Applies wherever the single-subject path runs ("One person on screen", and the one-person fallback of the other modes). Checked on made-up videos only: watch real cut-angle recordings (cut thresholds 25 / 4x are first guesses).

- **The logo keeps off the face** (job ba56794375f8: in a close-up the corner sat on the head): framing records `Layout.face_zone` (where the followed face, or the shown seats, sit in the vertical frame over the clip) and
  `branding.fit_logo` keeps the logo clear of it and of the caption band: the brand's corner when it is clear, else down the left/right side (`Logo.top_px`), else with a narrower side margin (`side_px`), else it keeps its size and fades to 30% opacity (`faded_opacity`; it used to shrink to 40%, which made it invisible).
  Done when the brand is applied (`apply_brand`) and again when a clip is re-framed. Clips made before this have no zone, so they keep the corner until framed again. Brand page: a live preview (sample picture, logo, caption line; `POST /api/brand/preview` asks
  the server for the placement so the preview and a real clip agree).

- **Watch-full-video banner** (`edl.Banner`, `compile._banner_scene`, brand settings `banner_*`, job option `banner`, editor switch): words ("पूर्ण व्हिडीओ पहा:" / "Watch full video:" by language unless the brand wrote them) over a white pill with the platform mark
  (`platform_marks.py`, Simple Icons CC0, 8 platforms) and the channel name; height and "only the last N seconds" are brand settings; the logo keeps clear of its band. Needs a channel name on the brand.
- **Brand page audit** (a subagent read the page at 360 and 1280 px): fields grouped into sections with one sticky Save bar that also holds the messages; uploads start when a file is chosen and save the form first (a re-render used to lose typed values);
  the music track is saved with the rest; empty = "App default" for words per line and caption height; opacity in %; choosing a caption colour ticks "use it"; the cover solid colour shows only for a solid background; 44 px touch targets for info buttons,
  ticks, file and colour inputs. Not done: tabs, inline new/rename/delete instead of prompt()/confirm(), an upload progress bar, the cover title and speaker line in the preview. A live hint beside a New job checkbox is kept (`data-keep`) so `decorate()` does not fold it away.

- **Google Fonts in the Brand page** (`fonts_catalog.json`, `fonts.py`, `scripts/install_fonts.py`): 104 families (53 cover Devanagari: every Devanagari family on Google Fonts that npm carries, plus Poppins/Hind/Mukta; the rest are the best-known Latin ones), installed in the image
  (+about 50 MB) from the @expo-google-fonts packages at pinned versions. A brand has two caption fonts: `caption_font` (Marathi/Hindi/Nepali/Sanskrit clips) and `caption_font_latin` (the rest; else the first one); the preview draws them from `/api/fonts/file`.
  A font missing on the machine that renders (a worker image older than the list) falls back to the default with a note instead of failing the render. To add a family: add it to the catalogue (name, pkg, ver, deva/latin coverage, files) and rebuild the image.

- **Banner scene and HyperFrames' lint** (job cd1ab619104a failed its check): a CSS `transform` on an element GSAP also moves (`y`) is flagged. The banner now starts with `opacity: 0` in CSS only and `tl.fromTo(... y: 24 -> 0)`; a test pins it. Checked with the real `npx hyperframes@0.9.29 check` on a compiled banner scene: no banner finding left.

- **Bulk scheduling** (`service/schedule.py`, `POST /api/jobs/{id}/publish/bulk`, page `#/jobs/<id>/schedule`): pick reels on the job page, channels on the schedule page, "posts per day on each channel" (1-10) and a first day; each reel goes to each channel,
  `per_day` a day, at that platform's best local times (defaults from general advice for short video in India, editable per platform, saved per account with the time zone; working-days-only for LinkedIn; a slot within 10 minutes of now is skipped; two
  channels of one platform are 15 minutes apart). More posts a day than best times split the biggest gaps of the day. A dry run returns the plan; the real call checks everything first, uploads each reel once and posts each pair with its own time; per-post
  status (`scheduled`/`failed`) is kept in the job's `posts.json`. At most 30 reels x 6 channels, 60 days. The best times are NOT measured from anyone's audience. `tzdata` is a dependency (the slim image has no zone files).
- `docs/roadmap.md`: the planning pass for the next months (first ten items, quick wins, what not to build, questions for the product owner).

- **Rented GPU trial** (Race Engineering RTX 3090, see docs/rented-gpu.md and scripts/rented-gpu/): the worker stack (Node, ffmpeg, HyperFrames + Chrome, fonts, GSAP, venv, SraVaani) installs into `/workspace` in about 6 minutes,
  survives pause/resume with `post_resume.sh`, and a production worker ("race-3090") ran against the server. Learned: only the built-in templates deploy via the API; a resume is a new container; the Ubuntu mirror is too slow (use a nearby one for Chrome's libraries);
  Whisper large-v3 on Marathi is poor and SraVaani is right; WavLM merged two speakers into one voice again.

- **GPU cost, capacity and the on-demand pod**: every worker task is timed on the server (`gpu_usage.json`), costed in INR from `CLIPCROW_GPU_RATES` (a `"*"` price also covers the home GPU) and listed in the job's AI usage and disclosure;
  overlapping tasks on one machine share its hourly price. The stronger idle worker (`power`) is offered a task first (a weaker one yields for 4 s); `clipcrow worker --parallel N` adds render-only slots; `--pool home|rented` marks the machine.
  A job picks `gpu`: auto, home or pod (New job page, with a per-GPU cost estimate); `gpu_pod.PodController` wakes a paused pod for a waiting job, boots the worker through Jupyter, pauses after idle, keeps a daily INR cap, never terminates.
  The New job page shows one rough cost (AI planning + the chosen GPU, + margin, `CLIPCROW_MARGIN_PERCENT`, default 50, USD→INR `CLIPCROW_USD_INR`) worked out in the browser from the video length and reel count.
  The numbers are assumptions, to be replaced with measured per-task times from `gpu_usage.json` and real token counts.

- **Banner vs speaker name** (job 8b13efc5b2c1 failed at clip 1 with HyperFrames' "two text blocks overlap"): the "watch the full video" banner and the speaker's lower-third both sit at 1440 px. The banner now starts after the name card has gone; and if the layout check still finds overlapping text, the clip is rendered without the banner and the name card (a note says so) instead of failing the job.

- **Pictures of the person's own** (job 1f8793be3074 audit: a tall screenshot shown whole with black bars, 5 s, one of three used): the model now also gives a `crop` (the part that matters), a `cue` word (where it appears) and `read_words`; code validates them (`clean_crop`, `_cue_time`), holds the picture for reading time (3 s + 1 s per 3 words, 4.5-9 s, until its sentence is said), lets it start in the first or last sentence and follows a picture still up with the next, and warns when a picture was not placed. The render crops the file with ffmpeg and sizes the panel to the picture's shape (no black bars, centred in its zone); the panel's own caption is left out when the spoken captions are on. The thumbnail the model sees is 1568 px (was 1024) so a screenshot's text is readable to it.

- **Worker code version and honest GPU log lines**: a worker renders with its own copy of the code, so a stale pod or image failed clips the server's code would pass (the banner fix). `buildid.render_build()` hashes the render modules; the worker sends it with every poll; renders go only to a matching worker; mismatches are in the config (`gpu_worker.stale`) and the job log. Job-log lines now say who did what and how long it took ("transcribed 8874 words (race-3090, on-demand GPU, 390 s, sravaani)"), why a task was rerouted ("the on-demand GPU is not ready (…)"), and that the server is waiting for the pod to wake. `scripts/rented-gpu/update_pod.sh` updates a pod.

## Open
- `verify_cuts` problems are only reported; a fragment it names (an abandoned, restarted line) could be offered as a cut when the rules missed it.
- Caption legibility over a white shirt (contrast 1.25-1.64:1); landscape outro letterboxed with black bars; ~2.8 s frozen/black seam before the outro; one clip at -22 LUFS vs another at -14.6.
- Per-stage timings in the job log; an audio-similarity repeat detector; the SraVaani/Whisper choice in the job log; SraVaani in the container image.
- The live effect of the read-first judge on a new real recording (offline replays only so far).
- Sound cues are not yet placed or mixed into renders.

## 2026-11-19: pictures sit outside the face, or go full screen over a neon grid
Uploaded pictures and page captures now carry `placement: "auto"` (the `MediaCard` closed shape gained that value). `compile.picture_layout` decides per
picture from `layout.face_zone` (default zone when unknown) and the picture's own shape (crop applied): the free band above or below the face (never over
it, above the captions) when the picture there is at least `NEON_MIN_RATIO` (0.7) of its full-screen size, else full screen: a dark navy frame with a
drifting cyan/magenta neon grid (GSAP `y` tween on a oversized layer, no CSS transform) and the picture, glowing, fitted large above the captions.
AI images stay `full`; explicit `full`/`panel` are unchanged. Render code changed, so `render_build()` changed: update the pods
(`scripts/rented-gpu/update_pod.sh`) and the home worker image or they get no renders.

## 2026-11-19: home GPU only after the pods
`hub_view`: when a pod controller is configured, "Automatic" jobs start with the on-demand pool (`rented`); `_reroute` widens to any connected worker (the home GPU) only when the pods are not available, then the server. The two env restrictions on the production service (`CLIPCROW_WORKER_DISABLED`, `CLIPCROW_GPU_FALLBACK`) were removed. The home worker image still has to carry the current render build to render.

## 2026-11-19: New job form reorganised
The options used every time (language, clips, reel length min and max, people in the video, brand toggles for logo, cover title, full-video banner and ending video, raw-recording clean-up) are always visible; **More options** keeps the rare ones. New parts in `app.js`: `fieldLabel`, `segmented` (hidden input, radiogroup, arrow keys), `chip` (toggle pill with its "i"). Selects now show a chevron on a raised face (the old `select` rule lost to the `:is(input, select)` rule on specificity and had never drawn its chevron). The GPU choice and the rough cost sit beside Generate clips. Icons added (`wallet cpu timer megaphone user-round columns-2 hash indian-rupee`). `.layout` uses `minmax(0, 1fr)` on phones so a wide child cannot push the page sideways.

## 2026-11-19: per-user SocioBird scoped
`docs/sociobird-per-user-task.md`: each account connects its own SocioBird workspace (OAuth authorisation code against a static app owned by the operator's workspace, or a pasted API key), the token stored encrypted, a per-user client in `need_publishing()`. Read from the SocioBird source (no refresh token, no expiry, the approver's own workspace is what a token acts for); step 0 is one real round trip with a second account. Nothing built.

## 2026-11-19: email scoped (Resend and SMTP), sign-in by email code only
`docs/email-task.md`: one `Mailer` interface with a Resend (HTTPS API) and an SMTP implementation, chosen by `CLIPCROW_EMAIL=resend|smtp|off` with an optional fallback provider; password reset and email verification first, then billing and job-finished mails. Hashed single-use tokens, links from `CLIPCROW_PUBLIC_URL` only, header-injection refused, no enumeration, bounces and complaints via Resend's signed webhook. Nothing built.
Decisions the same day: sender `support@shackyapps.in`, Resend the default provider, job-finished mail only when opted in, and **sign-in by emailed one-time code only, no password login** (sign-up and sign-in are one flow; hashed single-use 6-digit code, 10 minutes, 5 tries; existing password accounts keep their account by signing in with a code to the same address). Still not built.

## 2026-11-19: the first SaaS pass
Built: **email** (`mailer.py`: Resend default, SMTP, fallback, a background queue, fixed escaped templates), **sign-in by emailed code only** (`accounts.py`: `request_code`, `verify_code`, `login_codes` and `login_sends`, HMAC with a server secret, 10 minutes, 5 tries, per-address 60 s wait, 5 an hour, 15 a day, per-IP and global brakes; no password routes; account deletion asks for the email typed; existing password accounts sign in by code to the same address and `pw_hash` is ignored), the one-screen sign-in UI, a job-finished mail (opt-in), money mails from the verified webhook (`apply_event(notify=)`), **cost limits per person** and a sign-up cap and throw-away-domain refusal (`ops.py`), the **operator page** and `/api/admin/*`, `/api/health`, an **alert watchdog**, a **daily database backup**, **Terms and Privacy** (`legal.js`, a draft), `docs/operations.md`. Production now needs `RESEND_API_KEY`, `MAIL_FROM`, `CLIPCROW_PUBLIC_URL`, `CLIPCROW_ADMINS` before this build is deployed (or nobody can sign in). Not done: the Razorpay test-mode run and GST invoices (need your keys and GSTIN), a per-job AI budget, a public API, teams, per-user SocioBird (scoped), a restore drill, error tracking, onboarding (a sample job), `scripts/e2e_accounts.js` for the new sign-in.
- **Framing in parallel** (`framing._plan_all`): the clips of a job are analysed on several threads (default the CPU count, at most 4; `CLIPCROW_FRAMING_THREADS`), each clip's log line ends with how long it took (`[41 s]`). A detector passed in is used one clip at a time, so tests and workers stay deterministic. The "framing worker" task (`docs/framing-worker-task.md`) is still only worth building if this is not enough: measure the next long job first.

## 2026-11-19: welcome mail, sample job, landing page
`sample.py`: `clipcrow export-sample JOB --to DIR` writes a finished job (plain files only, no original, no posts or costs) and `import_sample` copies it into a new account on its first sign-in (`CLIPCROW_SAMPLE_DIR`); `Job.sample` marks it: no minutes, retention skips it, it cannot be re-cut. A broken sample never fails a sign-in. `welcome_mail` goes once per new account. `static/landing/` is the marketing page (served at `/landing/`, no script, no inline style, both themes, reduced motion respected, Devanagari lines). Operator to do: export a sample, set `CLIPCROW_SAMPLE_DIR`, decide where the landing page lives.

## 2026-11-19: one plan, pay as you go
The built-in catalogue is now ONE plan ("Pay as you go", `monthly_minutes` 0) plus `Catalog.payg` (`plans.Payg`): Rs 10 a minute of video by default, recharge any Rs 100 to Rs 20000 through a Razorpay payment link (`POST /api/billing/recharge`, note `pack: "custom"`), +5% minutes from Rs 2000 and +10% from Rs 5000, 10 free minutes once at sign-up (`welcome()`), minutes never expire. **The webhook computes the minutes from the amount PAID** (`payg.minutes_for`), never from the notes; replays are ignored; out-of-range or unpaid links are ignored. Subscription plans still work when a plan has a `razorpay_plan_id`. UI: balance on the Account page, a Recharge card (quick amounts, custom amount with a live minutes preview), the New job cost pill shows "N min" of balance (tip: the rupees), the 402 message says to recharge, a public `GET /api/pricing` feeds the landing page's price section (`landing.js`), the operator's plan dropdown lists the catalogue. Terms rewritten for pay as you go (the refund sentence is a draft). Prices are the code's defaults, not a decision: set the real ones in `plans.json`. At the time of writing a 60-minute video with 10 clips cost about Rs 190 to make (about Rs 3 a minute, mostly the AI), so Rs 10 is roughly a 3x margin on long videos and less on very short ones (a 10-minute video with 3 clips cost about Rs 52, Rs 5 a minute).

## 2026-11-19: landing page: the two use cases and a cost estimate from real usage
The landing page now leads with two use cases (long talk, vox populi or podcast into many reels; a raw take into a clean, branded production) and a price estimator. The estimator and the example jobs are arithmetic on the public price (`/api/pricing`) over the shape of real history: 37 finished jobs on the production server (11 to 14 November tests aside), recordings of 20 to 87 minutes gave 6 to 10 reels (10 from about 43 minutes up), raw-take clean-ups were 0.3 to 1.7 minutes and one reel each; long jobs took roughly the length of the video to process (0.6 to 1.1 times, before the GPU and parallel-framing work). That is a small sample of mostly one operator's own recordings: re-check the "about N reels" rule (`reelsFor` in `landing.js`, minutes / 5.5, at most 10) when real customers' jobs exist.

## 2026-11-19: price Rs 8, a minimum charge, and the margin per job
Defaults: **Rs 8 a minute**, **a minimum of 3 minutes per job** (`Payg.min_job_minutes`, charged by `charge_minutes` at both upload paths and shown in the New job pill), all configurable in `plans.json` or the environment (`CLIPCROW_PRICE_PER_MINUTE`, `CLIPCROW_MIN_JOB_MINUTES`, `CLIPCROW_SIGNUP_BONUS_MINUTES`). The margin you set (`CLIPCROW_MARGIN_PERCENT`, a **markup on cost**: 100 means price = twice the cost) now judges the real price instead of being baked into an estimate: `economics.py` (`economics`, `suggest_price` from the 75th percentile cost of long recordings, `suggest_min_minutes` from the median short job). The Operator page has a **Money** section (last 30 charged jobs: charged at list price, cost = AI at list price plus metered GPU, markup against the target, rows under target marked, the suggested price and minimum), an operator also sees "Money (operator only)" on each job's usage section, and no one else does. `scripts/job_costs.py --margin 100` gives the same suggestion from outside. At Rs 8 the measured long recordings (Rs 2.4 to 3.9 a minute) are a 105% to 230% markup, so a 100% target is met; a 1-minute raw take (about Rs 5.5) is charged Rs 24 by the minimum, a 340% markup.

## 2026-11-19: operator settings (about 35, live)
`settings.py` (schema, `coerce`, `cross_check`, `SettingsStore` over `<data>/settings.json`, mode 600, atomic, history of the last 50 changes) and `apply_settings()` in `create_app`, which puts the values to work on the live objects with `nonlocal` rebinding (limits, sign-up switch, operators, upload size, alert address), a replaced `catalog.payg` and free plan, the hub (`widen`, `disabled`, `pickup_seconds`), the pod controller (`idle_seconds`, `max_daily`), and the environment variables other code reads on demand (margin, USD rate, GPU rates, blocked domains, model, framing threads, retention), restoring the start-up value on Reset. Routes: `GET/PUT /api/admin/settings`, `DELETE /api/admin/settings/{key}`, all 404 for non-operators. **Validated as a whole: a bad value saves nothing**, including rules between settings (smallest recharge not above the largest, bonus tiers in order and complete). No secret is a setting (a test refuses the words), and `services` lists yes/no for each outside service. GPU rates are now read at each task end (`rate_for` is a lambda), so a changed rate applies at once. Request models must be module level (a nested one makes FastAPI read the body as a query parameter): a test guards it. UI: `#/admin/settings`, grouped cards, default and "set here" under each field, Reset per field, one Save bar. Not settings on purpose: keys and tokens, the mail provider and sender, the storage bucket, Razorpay keys, the data folder (they need the environment and a restart).

## 2026-11-19: the landing page is `/`, the app is `/dashboard`
`static/index.html` is now the landing page (assets in `static/landing/`), the old SPA page is `static/dashboard.html`, served at `/dashboard` and `/dashboard/` (hash routes stay: `/dashboard#/jobs/<id>`). `/landing/` redirects to `/`; the landing page forwards an old `/#/...` link or bookmark to `/dashboard#/...`, and shows "Open dashboard" to someone signed in. Mail links (job finished, welcome) are `<CLIPCROW_PUBLIC_URL>/dashboard#/jobs/<id>`. The e2e scripts use `/dashboard#/...`. Tests that read the SPA page read `dashboard.html`.

## 2026-11-19: per-user SocioBird (pasted key, then OAuth)
`secretbox.py` (Fernet over a key derived from the server secret with its own label, `v1:` values, unreadable values open as None) and `sociobird_links` / `oauth_states` tables (cascade with the account). `need_publishing(request)` now builds the client from THE PERSON's stored key; with accounts on it never falls back to the operator's client unless `CLIPCROW_SOCIOBIRD_SHARED=1` and the person has none; no connection gives 409 "Connect your SocioBird account first". Routes: `GET /api/sociobird` (status only), `POST /api/sociobird/key` (the key is tried once by listing channels, then stored encrypted; bad keys store nothing), `DELETE /api/sociobird`, and for OAuth `POST /api/sociobird/oauth/start` (a random single-use state tied to the person, 10 minutes) and `GET /api/sociobird/callback` (works WITHOUT the session cookie, because SameSite=Strict sends none on the way back from another site: the state alone says who started it and cannot be used for anyone else; it swaps the code for the token server to server and redirects to `/dashboard?sociobird=connected|failed#/account`). A 401 or 403 at use time marks the link "reconnect". `publishing` in the config is true whenever accounts are on. UI: a Posting card on the Account page (Connect with SocioBird when OAuth is configured, the key under "Use an API key instead"), and a "Connect SocioBird to post" card in the Share and Schedule views. **Verify before trusting OAuth**: one manual round trip with a second SocioBird account (the approver's own workspace should be what the token acts for); the code follows SocioBird's `oauth.controller.ts` and `public.auth.middleware.ts`. The new `cryptography` dependency is in the `service` extra.

## 2026-11-20: accounts in PostgreSQL (SQLite stays the default)
`db.py` is one small layer under the accounts code: `SqliteDb` (a file: single user, development, tests) and `PgDb` (psycopg 3 with a pool, `DATABASE_URL`, `CLIPCROW_DB_POOL`, UTF-8 forced because a SQL_ASCII database would return bytes). The same SQL runs on both: `?` placeholders (converted), `ON CONFLICT` upserts and `RETURNING`; `reserve` and `refund` lock the person's row (`FOR UPDATE`) inside a transaction, a webhook id, an OAuth state and a new account each have exactly one winner under concurrent requests (tests with 10 to 30 threads); a unique or foreign-key violation is one `IntegrityError`. The PostgreSQL schema has no `pw_hash`; `login_sends.at` became `sent_at` (`at` is a keyword on some engines). `Accounts(target, schema=, secret_file=)`: a `postgresql://` address or a SQLite path; the server secret lives in `<data>/clipcrow.secret` either way. `clipcrow migrate-db` (`dbmigrate.py`) copies people, live sessions, the usage ledger (ids kept, the serial sequence advanced), handled webhook ids and SocioBird links from the old file, safe to repeat, verified by counts and purchased minutes, report with counts only. `Accounts.backup` is a no-op on PostgreSQL (the database service backs it up). Tests: `CLIPCROW_TEST_DATABASE_URL` puts every `Accounts(path)` of a test run in a private schema of that database (conftest), so the whole suite can run on either engine; CI runs the accounts-related tests on a `postgres:16` service as well. `docker-compose.yml` lists the new environment names; `docker-compose.postgres.yml` is an optional in-stack database. Not moved yet: job state, brand, pictures, styles and schedule preferences are still files (roadmap I1).

## 2026-11-20 - Security and efficiency review (five read-only audits + bandit, pip-audit, history secret scan)
No critical findings; no secret in git history; no known-vulnerable dependency. Fixed now: uvicorn trusts the proxy's X-Forwarded-* (`CLIPCROW_TRUSTED_PROXIES`, default `*` when
`CLIPCROW_PUBLIC_URL` is https) so per-IP limits are per person and the session cookie is `Secure`; a failed credit removes the webhook's "seen" markers (a paid recharge is not lost as
"duplicate") and the dedupe key is the hash of the signed body, not the unsigned event-id header; the signature compare takes bytes (no 500 on odd headers); a damaged
`clipcrow.secret` stops the service; render children get `render.child_env()` (no API keys, tokens or DB address); `/api` keeps a Cache-Control an endpoint set; indexes on sessions,
login_sends, users.created_at; psycopg declared; stray wheel removed; `.gitignore` covers data/db/secret/env. Open (ranked in the review reply): ffmpeg demuxer/protocol pinning on
uploads, body-size cap before auth, per-worker tokens, meter cleanup-review/retry/styles, operator rules (root admins), `/api/config` trimming, JobStore index (list() is O(all jobs)),
poll back-off, EDL range bounds, logo re-encode, pin base images/ffmpeg/Node by checksum.

## 2026-11-20 - Review follow-up, iterations 1-5
1. `mediaguard.py`: untrusted uploads (source, outro, music, style reference, a worker's clip) must start like a real container and are opened with `-protocol_whitelist file,pipe`
   and a container whitelist; `bodyguard.py` (ASGI): a changing `/api` request without a session/token is refused before its body is read, and bodies are capped per route (also chunked).
2. Costly routes limited per person (`ops.RateLimiter`): style analysis, speaker checks, re-runs, clip edits; re-cuts max 5 per job; retry and re-cut call `enforce_limits`; clip
   re-renders have their own queue; a root operator (CLIPCROW_ADMINS) cannot be disabled and only a root operator edits `extra_admins`; `/api/config` shows visitors no GPU spend, rates or errors.
3. `JobStore.briefs()` (owner, status, date; re-read only when the file changed) replaces full scans in limits, queue position, account delete and the job list; job page polls calmly
   (hidden tab 10 s, queued 4 s); `compress.TextGzip` (text only, never video); logos 361->138 KB and 110->37 KB; job cost memoised; Docker health check on `/api/health`.
4. EDL: canvas 240-2160 x 240-3840, fps 1-60, <= 60 overlays, no inf/nan; transcript text cannot close the prompt fence; invisible direction marks removed (ZWJ/ZWNJ kept); logos and
   generated pictures are decoded and written again as PNG; the service ignores `links`; CI token read-only.
5. A failed job run again and failed again refunds its second reserve; the signup bonus is given once per mailbox (lowercase, no +tag, no Gmail dots; remembered after the account is
   deleted); `CLIPCROW_WORKER_TOKEN_RENTED` is a pool token (the pod's token decides its pool and can be revoked alone); no outbound call follows a redirect (`httpsafe.install()`);
   loopback checks use the parsed host; the pod's address must be https. Still open: pin base images/ffmpeg/Node by checksum, SHA-pin CI actions, WavLM revision, cleanup audio memory
   (4-5 GB on 90 min), face sampling seeks, streamed zip/publish bodies, per-job AI budget, data export, email change.

### Iteration 6 (same day)
Cleanup writes the cut audio segment by segment (peak ~1 GB instead of 4-5 GB on a 90-minute recording; the audio offset is applied by index, not by copying the array); face sampling
reads forward and decodes only the sampled frames, seeking only to start or over a gap of 3 s or more (identical frames, 15x faster on a long-GOP clip: 0.5 s against 7.6 s); the
zip download builds at most 2 archives at a time, on the data disk. Verified on SQLite and PostgreSQL (the test wrapper now honours a caller's `secret_file`).
Not done, needs checksums/digests from the network: pin the base images by digest, ffmpeg and Node by sha256, CI actions by commit; WavLM revision; streamed publish upload.

## 2026-11-21 - Superadmin: manage credits, free trial set on the page only
`superadmin_only` (an address in CLIPCROW_ADMINS) guards `POST /api/admin/users/{id}/credits` (add or remove, reason, never below zero, `Accounts.adjust_credits`, ledger table `credit_log`)
and `signup_bonus_minutes` / `extra_admins` (`Setting.superadmin`; other operators see them locked, the API answers 403). `GET .../credits` shows the ledger to every operator. The
environment variable `CLIPCROW_SIGNUP_BONUS_MINUTES` is no longer read (plans.json holds the starting value, the page changes it). UI: `#/admin/users/<id>` (balance, add/remove, quick
amounts, reason, ledger), locked settings. Checked at 360 px in both themes. Tests: `tests/test_superadmin.py`.

## 2026-11-22 - The landing page shipped without its CSS
`package-data` listed `static/*`, which does not reach `static/landing/`, so the installed package (what the image runs) had no landing.css/js: the page showed as plain HTML. Tests run from the source tree, so
they never saw it. Fixed in pyproject; guard test `test_every_file_the_ui_serves_is_in_the_installed_package` (setuptools-style globs, fails on the old setting); the image smoke test now fetches
the landing CSS/JS and the app files and fails on a non-200; the asset URLs carry `?v=2` because Cloudflare served the 404 with a 4-hour browser cache.

## 2026-11-22 - No shared token, no password: the emailed code is the only way in
Removed the `CLIPCROW_TOKEN` login: the `/api/login` route, the token branch of `authed`, the `token` parameter of `create_app`, the "Access token" screen in the UI, the token cookie in `BodyGuard`, and the
compose variable. `clipcrow serve` on a public address now needs `CLIPCROW_ACCOUNTS=1` (or `--insecure`); `CLIPCROW_TOKEN` is ignored with a notice. Without accounts the app is open and meant for this
machine only. `/api/health` now also says `busy` (true while a job runs or waits) for deploy checks, since a bearer token can no longer list jobs. `scripts/job_costs.py` takes `CLIPCROW_SESSION` (the
`clipcrow_session` cookie) instead of the token. The image smoke test starts the container with `CLIPCROW_ACCOUNTS=1`. The only password-typed input left is the masked SocioBird API key field (not a login).

## 2026-11-22 - Clips leave the server once they are in R2; old jobs go to an account
`CLIPCROW_LOCAL_CLIP_DAYS` was empty in production, which meant "never": every clip stayed on the server disk next to its R2 copy. Now, with R2 configured, an unset value means about an hour
(`cli.local_clip_days_from_env`), `0` at once, `off` never; the hourly sweep calls `retention.evict_local_clips` (signature must match what was uploaded). The Operator page has a Storage card
(`GET /api/admin/storage`; superadmin actions `POST /api/admin/storage/cleanup` (verifies each clip with a HEAD request to the bucket first), `.../upload-missing`, and `POST /api/admin/jobs/claim`).
`Job.keep` (set by claim) exempts a job from retention: otherwise old jobs given to a free-plan account would be deleted at the next sweep, bucket copies included. Evicted clips play through the
presigned-URL redirect that already existed. Originals are not removed by the cleanup. Tests: `tests/test_storage_cleanup.py`.

## 2026-11-22 - Superadmin "view as" (read-only impersonation)
`POST/DELETE /api/admin/impersonate`, `GET /api/admin/audit` (all `real_superadmin`: the signed-in person themselves, never the viewed account). State is a row in `impersonation` (cascades with the session
and either account, expires after an hour). `authed()` swaps in the viewed account only for a superadmin, refuses every non-GET with 403 and blocks `/api/sociobird*` and `/api/publish*`; `/api/config`
reports `viewing_as` so the UI shows the bar. Silent for the owner by design, but every start and stop is in `admin_audit`; the privacy page discloses it. Cannot target yourself or a superadmin. The Jobs
table now scrolls inside its card at 360 px (it overflowed before). Tests: `tests/test_impersonation.py`.

## 2026-11-22 - Fix: the operator's SocioBird channels were shown to every account
Production had `CLIPCROW_SOCIOBIRD_SHARED=1`, so anyone without their own connection fell back to the operator's key and saw (and could post to) the operator's channels. The shared mode is gone: with accounts on,
`need_publishing` uses only the person's own stored connection (OAuth or a pasted key) and answers 409 "connect" otherwise; `SOCIOBIRD_API_KEY` is not even loaded when accounts are on; the env variable is ignored with a
notice. `/api/sociobird` no longer reports `shared`. Tests: `tests/test_sociobird_user.py` (a server key and the old env value never expose channels). The production flag was set to `0` in Coolify first (needs a restart to apply).

Threads added to the posting platforms (`publish.SUPPORTED`): SocioBird's schema for it needs no extra settings and allows 500 characters. A Threads channel only appears for a person whose OWN SocioBird has one connected.

## 2026-11-22 - Superadmin audit and the People table
Audit of the operator surface (`docs/superadmin.md`). Fixed: every privileged action now goes to the append-only `admin_audit` (written BEFORE the action; source address included), not only view-as; plans and ALL
settings are superadmin-only (operators read); credit changes need a reason (3+ characters) and are capped at 10,000 minutes; mail to the alert address for operator-list changes, 1,000+ minute changes and
view-as; superadmin sessions last 7 days. UI: People table rebuilt for an operator (Person with tags, Minutes left, Used this month, Jobs, Actions; plan column only when there are several plans; you first;
disabled rows dimmed); the audit card lists every action with details. Not done: a second factor, step-up codes, dual control, audit export (listed in the document).

## 2026-11-22 - Source of a screenshot, captions off the picture, PNG overlay in the brand kit
1. **Source in the crop.** The vision planner may return `source` (a 0-1 box of the website/app/channel name) and `source_name`; code validates them (`explainer.clean_box`, `clean_source_name`) and decides: `with_source` widens the crop to include the source only when it stays within 55% of the picture and 2x the original crop, otherwise the crop stays and the picture gets a small "Source: X" chip (`compile.source_label`, Devanagari "स्रोत" for mr/hi). Nothing is shown when the whole picture is used or the name is not readable. The model never guesses a name.
2. **Captions move off pictures.** The caption block sat at y=1240 while band/neon pictures reach y~1350, so words covered screenshots. `compile.caption_tops` moves only the overlapped caption groups below the picture (above if there is no room and the face band is free); full-frame cutaways keep captions over them on purpose. Pure function, tested in `tests/test_caption_placement.py`.
3. **PNG overlay.** `Clip.brand_overlay` (`edl.FrameOverlay`: frame or placed, nine spots, size, opacity, margin, always/first/last), brand kit `overlay` + settings, job option `overlay`, `POST /api/brand/overlay` (PNG only, re-encoded to RGBA, max 8 MB / 4096 px, transparency measured: a solid picture cannot be a whole-frame overlay, so it is set to "placed"), composition `pngoverlay` at z5 under captions and logo. Brand page card + "Overlay" chip on a new job. Tests in test_branding / test_brand_service.

## 2026-11-22 - UI redesign: Home, New job in three steps, shared page header
The New job page had about 25 decisions on one scroll, four ways to say yes/no, no summary of what was chosen, and options that only failed after submit. Research (OpusClip, Klap, Vizard, Submagic; NN/g and Visa on wizards and progressive disclosure) and a clickable prototype were agreed with the person who runs the product before any code. Built: **Home** at `#/` (what is running, what needs you, recent jobs, guides; New job moved to `#/new`, with `?goal=` links); **New job** as Video / Goal / Branding with six goals (talk, vox populi, clean raw take, edited explainer, explainer with pictures, whole video), pills for count and length, Fine-tune for the rare options, a sample clip for the brand toggles and a summary action bar; `pageHead()` on Jobs, Styles, Brand, Account, Operator, Share, Schedule and Edit clip; Brand split into tabs. Control ids, the upload code and the API are unchanged. Not done: the job page, the clip editor body, Styles and the Operator cards keep their layouts (only the header is shared); the phone navigation scrolls sideways with six tabs.

## 2026-11-22 - PostgreSQL migration: records behind a switch (off by default)
Job records, job posts and GPU usage, direct-upload records, brands, styles, posting times and operator settings can now live in the accounts database. `docstore.DocStore` is the one record table (kind, owner, key, JSON text, version) on the existing `db.py` layer (same SQL on SQLite and PostgreSQL), `jobrows.JobRows` the `jobs` table (owner, status, created_at columns so `briefs()` is one query). `JobStore.update` is an optimistic write with a version check and jittered retry in `db` mode, so no process lock is needed (8 threads x 25 updates lose nothing on SQLite or PostgreSQL). Per store `CLIPCROW_STORE_<NAME>` = `files` (default) | `both` (write both, read files) | `db`; `clipcrow migrate-stores [--verify]` copies and compares. The EDL, transcripts, clips and all media stay files. Tests: `test_docstore`, `test_store_modes`, `test_job_modes` (every store in all three modes, a real job through the API per mode, racing writers); tests no longer read `job.json` off disk; CI runs them on PostgreSQL and the service tests again with `CLIPCROW_STORE=db`. Run order for production is in `docs/postgres-migration.md`. Not done: the operator Storage card and retention still scan the job folders (they work in every mode because the folders still exist); a read of which mode each store is in on the Operator page; a restore drill.



## 2026-11-22 - PostgreSQL is part of the Docker stack
`docker-compose.yml` and `docker-compose.gpu.yml` now start `postgres:16` with its own volume and hand ClipCrow its address as `CLIPCROW_BUNDLED_DB` (Coolify creates the password as `SERVICE_PASSWORD_POSTGRES`; plain compose uses `POSTGRES_PASSWORD`); the old `docker-compose.postgres.yml` overlay is gone. `dbchoice.choose()` decides which database the accounts use: `DATABASE_URL` first (refused if it is empty while the SQLite file has people, unless `CLIPCROW_ALLOW_EMPTY_DB=1`), else the bundled one, but a running installation whose people are still in SQLite keeps using SQLite with a loud warning until `clipcrow migrate-db` moves them (so adding the service cannot lose anyone), else the SQLite file. `migrate-db` and `migrate-stores` use the bundled address when `DATABASE_URL` is empty. Checked with `docker compose config`; not run end to end here (the image is private on ghcr and this sandbox cannot pull it), and the Coolify password variable is untested on Coolify itself. Tests: `tests/test_dbchoice.py` on SQLite and PostgreSQL. Not done: automated backups of the bundled database.
`CLIPCROW_AUTO_MIGRATE_DB=1`: when the bundled PostgreSQL is empty and the SQLite file has people, the server runs the `migrate-db` copy itself at start (for a host where nobody can open a terminal); on any failure it stays on the SQLite file and logs why (type only, never the address).

## 2026-11-23 - Production: the accounts moved to the bundled PostgreSQL
Deployed 5e7f641. The Coolify compose was replaced with the repo's `docker-compose.yml` (the stored copy was old: no PostgreSQL service); `SERVICE_PASSWORD_POSTGRES` was created as a Coolify variable (random, letters and digits, never printed) and `CLIPCROW_AUTO_MIGRATE_DB=1` was set for the first start only. The start log showed `accounts database: PostgreSQL postgres/...` and `moved 3 people (and 4 sessions, 5 usage rows)`; the switch was then removed (left on, it would restore stale accounts from the old SQLite file if the database volume were ever lost). `/data/clipcrow.db` is untouched and now STALE: anything after the move (sign-ups, minutes) exists only in PostgreSQL. Job, brand, style, schedule, settings and upload records are still files (`CLIPCROW_STORE_*` unset); moving them is the next, separate step (`docs/postgres-migration.md`). Not done: backups of the `clipcrow-pg` volume. Coolify has no exec endpoint, so anything that needs a terminal in the container (`migrate-stores`) has to be done in the Coolify UI terminal or by a start-time switch like the one above.

## 2026-11-23 - Jobs continue from a finished step instead of starting over
A restart used to put an interrupted job back with EVERY stage pending, so a job that had already transcribed, planned (AI tokens) and rendered some clips did it all again; a second interruption marked it failed ("The server restarted while this job was running"), which is how a crash loop killed real jobs. Now `service/resume.py`: the steps a job can continue from are `plan` (needs `out/transcript.json`), `frame` (needs `out/edl.json`) and `render` (needs `edl.json` written after framing; clips that are `ready` AND on disk are kept, only the others are rendered). A stage that says "done" without its file is not trusted. Three ways in: a restart or deploy continues from the furthest step by itself (`Job.resume_from = "auto"`; finished stages stay finished, only the running one resets); `POST /api/jobs/{id}/retry {"resume_from": "auto"|"plan"|"frame"|"render"}` for one job (409 when the saved result is missing; plain run-again still starts over); the job view lists `resumable` for a failed or cancelled job and the job page offers it next to **Run again**. `make()` gained `skip_frame` and `skip_render`; `RealPipeline.run` turns the plan into the right arguments (always the working video, never the original; `clean=False` because the cleanup is already in the saved words). The loop guard stays but is fairer: a restart is allowed again when the job got further than at the previous restart (`Job.progress_at_restart`), at most `MAX_RESTARTS` (5) in total. Tests: `tests/test_resume.py`. Not done: continuing from inside transcription or inside one clip's render; re-framing alone without re-rendering.


## 2026-11-23: the UI files carry a version in their address
Cloudflare gave `/app.js` and `/style.css` a 4-hour browser cache (`max-age=14400`) whatever the origin sent (`no-cache`), so a deploy could leave old JavaScript in browsers for hours. `/dashboard` now links `/style.css?v=<hash>`, `/app.js?v=<hash>` and `/icons.css?v=<hash>` (hash of the file contents), and has its own ETag, so a new deploy changes the address and reaches everyone at once.

## 2026-11-23: fewer tokens (stored answers, a model per purpose, correcting only doubtful sentences, usage table)
- `CachingLLM` (planner/llm.py) keeps every validated answer in `out/llm_cache/` keyed by model, purpose, schema and exact prompt; a retry, restart or "continue from" asks nothing twice. "Run again" without a step (start over) clears it, because that person wants a new try. Counters in `_stats.json`.
- `CLIPCROW_MODEL_SCORE|REFINE|VERIFY|JUDGE` pick a cheaper model for scoring, text correction, the cleanup read-through and the retake judge. Unset (default) changes nothing; titles, hooks and picture choices always use the main model. Not switched on yet: compare outputs first (docs/ai-usage.md).
- `textfix.doubtful`: with `CLIPCROW_REFINE_DOUBTFUL=1` (OFF by default) text correction sends only sentences with a word under 0.6 confidence, a mean under 0.85, or Hindi words in Marathi. Thresholds are a first guess; `clipcrow compare-models` measures how many corrections it would miss.
- `clipcrow compare-models` (aicompare.py): runs the current and a cheaper model on one transcript and compares decisions (window ranking, text corrections, retake cuts) against fixed thresholds; nothing that can change a result is on until it passes on real recordings. `plan.score_windows` and `textfix.corrections` were pulled out of `plan_edl` / `refine` so the tool and the planner share the code.
- Operator > "AI usage" card (`/api/admin/ai-usage`): tokens and list-price cost by kind of call and model for the last 30 days, and what the cache saved.

## 2026-12-03: editor fixes
- The clip editor crashed on single-person videos (`/speakers` answers `{available: false}` without `seats`; the page called `.map` on it). Guarded in app.js, with a test.
- Re-trimming (or choosing a framing for) a clip that had graphics shown whole (`fit_spans`) was refused with "fit_spans belong to framing 'track'": the editor reset the framing but kept the spans. `editor.apply_edit` now clears them with the framing (they are planned again with it); test in test_editor.py.

## 2026-12-04: pick a clip's start and end from the whole script
The clip editor's word box only held the words within 6 s of the clip. `GET /api/jobs/{id}/clips/{clip}/script` (`editor.script_view`, at most 40,000 words, same ownership rule as the clip) returns every word with its times; the editor shows the nearby words at once, then swaps in the whole script and scrolls to the clip. Checked in a real browser (Playwright) against the fake pipeline: a word at 0 s set the start of a clip that began at 63 s.

## 2026-12-04: editing the title and the cover words
- The cover's words were fixed when the clip was made (the hook line, else the title), so editing the hook line or the title left the old words on the cover. `editor._brand_edit`: a cover whose words equal what the default was before the edit now follows the hook / title; words a person typed, and a cover that is switched off, are left alone. Tests in test_editor.py.
- The title is the posting title and is not drawn on the video (only the cover and the hook line are). The editor now says so under the field (the card is "Words on screen").
- Checked that the words do reach the compiled project: edited hook and cover words are in `compositions/cover.html` / `cards.html` after `apply_edit` + `compile_clip`. A real render was not run here.

## 2026-12-04: scheduled posts that were not fully published (intermittent)
Causes found in the code, not reproduced against a live SocioBird:
- A restart (every deploy, and the earlier crashes) dropped the upload thread (`publish_pool.shutdown(cancel_futures=True)`) and left the post rows "queued" for ever. At start, any "queued" post row is now marked failed with "The server restarted before this reached SocioBird. Schedule it again." (not re-run automatically: a post that was created but not recorded would be duplicated).
- The upload read the whole clip into memory and built a second copy for the multipart body (two uploads at once: up to ~1 GB). It is now streamed from the disk (`_MultipartFile`, length announced).
- No retry: a busy SocioBird (429/5xx) or a dropped connection failed the post. The upload is tried up to 3 times (2 s, 6 s pauses); creating a post is repeated only after a 429 (a 5xx may have created it already).
- A copy that arrived short was posted as it was. After each upload the size of the copy is asked of SocioBird's media host (a one-byte Range request; the answer carries the total) and a different size is uploaded again; an unmeasurable copy is not refused.
Seen in the operator's SocioBird: ClipCrow posts on 1 Dec failed on X ("failed to process the uploaded video", "media server did not honor the range request") and Instagram (error 2207085); a later range request to the media host was answered correctly (206).
