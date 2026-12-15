"""Check SOG-to-art correspondence by local image features, independent of IDs."""
import json
from pathlib import Path

import cv2
import numpy as np

from calibrate import turn, LENS
from sog_view import Renderer, decode, camera

ROOT = Path(__file__).resolve().parents[1]
YAW = [0, -22, 22, -44, 44]


def correspondences(sift, matcher, references, pixels):
    points, features = sift.detectAndCompute(pixels, None)
    if features is None:
        return {}
    hits = [[] for _ in references]
    for a, b in matcher.knnMatch(features, k=2):
        if a.distance < .76*b.distance:
            hits[a.imgIdx].append(a)
    counts = {}
    for (name, ref), matches in zip(references, hits):
        if len(matches) < 5:
            continue
        src = np.float32([points[m.queryIdx].pt for m in matches])
        dst = np.float32([ref[m.trainIdx].pt for m in matches])
        _, mask = cv2.findHomography(src, dst, cv2.RANSAC, 5.)
        if mask is not None:
            counts[name] = int(mask.sum())
    return counts


def main():
    cv2.setNumThreads(2)
    cv2.setRNGSeed(11)
    sift = cv2.SIFT_create(nfeatures=2000)
    matcher = cv2.FlannBasedMatcher(dict(algorithm=1, trees=4), dict(checks=64))
    references = []
    for image in sorted((ROOT/"images").glob("*.png")):
        pixels = cv2.imdecode(np.fromfile(image, np.uint8), cv2.IMREAD_GRAYSCALE)
        points, features = sift.detectAndCompute(pixels, None)
        if features is not None:
            matcher.add([features])
            references.append((image.name, points))
    matcher.train()
    renderer = Renderer()
    views = json.loads((ROOT/"site/lib/views.js").read_text().split("= ", 1)[1].strip().rstrip(";"))
    report = {"method":"SIFT + Lowe 0.76 + RANSAC 5px, peak inlier counts by source image",
              "yaw":YAW, "matches":{}}
    for name, view in views.items():
        renderer.bind(decode(ROOT/"sogs"/(name+".sog")))
        frame = camera(view["back"], view["up"])
        size = view["halfHeight"]
        counts = {ref:0 for ref, _ in references}
        for angle in YAW:
            rgb = renderer.render(turn(frame, angle), np.array(view["target"]), 1.12*size,
                                  850, LENS*size, (1.,1.,1.))
            gray = cv2.cvtColor(rgb, cv2.COLOR_RGBA2GRAY)
            for ref, n in correspondences(sift, matcher, references, gray).items():
                counts[ref] = max(n, counts[ref])
        ranked = dict(sorted(counts.items(), key=lambda item:-item[1]))
        report["matches"][name] = ranked
        print(name, list(ranked.items())[:2], flush=True)
    (ROOT/"docs/cast-matches.json").write_text(json.dumps(report, indent=2, ensure_ascii=False)+"\n",
                                               encoding="utf8")


if __name__ == "__main__":
    main()
