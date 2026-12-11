# Santa by the tree — short vertical clip (work in progress)

Four photos (`src/1-peek.png` … `src/4-pose.png`) are to become one realistic 9:16 clip:
Santa peeks round the corner, walks to the tree, kneels and lays out presents, then stands and poses.

Plan:
1. Extend `src/3-gifts.png` (4:5) to 9:16 with `fal-ai/bria/expand` (`tools/expand3.json`).
2. Generate three first→last-frame segments (1→2, 2→3, 3→4) with Veo 3.1 on fal.ai.
3. Join them with ffmpeg into `out/santa.mp4`.

`tools/fal.py <endpoint> <input.json> <out.json>` submits a job to the fal queue
(values written as `@path` are sent inline as data URIs).

Status: blocked — queue.fal.run rejects the saved credential (HTTP 401); no video generated yet.
