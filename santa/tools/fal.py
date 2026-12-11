#!/usr/bin/env python3
"""Minimal fal.ai queue client: fal.py <endpoint> <input.json> <out.json>.
Image values written as "@path/to/file" in the input are sent as data URIs."""
import base64, json, mimetypes, sys, time, requests

def inline(v):
    if isinstance(v, str) and v.startswith("@"):
        p = v[1:]; m = mimetypes.guess_type(p)[0] or "image/png"
        return f"data:{m};base64," + base64.b64encode(open(p, "rb").read()).decode()
    if isinstance(v, dict): return {k: inline(x) for k, x in v.items()}
    if isinstance(v, list): return [inline(x) for x in v]
    return v

endpoint, inp, out = sys.argv[1:4]
H = {"Authorization": "Key proxy", "Content-Type": "application/json"}
r = requests.post(f"https://queue.fal.run/{endpoint}", json=inline(json.load(open(inp))), headers=H, timeout=120)
r.raise_for_status(); j = r.json(); print("queued", j.get("request_id"), flush=True)
while True:
    s = requests.get(j["status_url"], headers=H, timeout=60).json()
    if s.get("status") == "COMPLETED": break
    time.sleep(10)
res = requests.get(j["response_url"], headers=H, timeout=60)
print(res.status_code, res.text[:2000]); json.dump(res.json(), open(out, "w"), indent=1)
