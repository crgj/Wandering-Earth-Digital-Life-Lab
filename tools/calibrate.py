"""Automatic head-and-shoulder calibration of SOGs. No source data is modified."""
import argparse
import hashlib
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

from sog_view import Renderer, camera, decode

ROOT = Path(__file__).resolve().parents[1]
MODEL_HASH = "8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4"
SIZE = 384
# Ratio of neutral eye distance to the portrait's world half-height in the atrium.
LENS = 4.03


def turn(frame, yaw, pitch=0):
    right, up, back = frame
    a, b = np.radians([yaw, pitch])
    return camera(np.cos(b)*(back*np.cos(a)+right*np.sin(a))+up*np.sin(b), up)


def locate(detector, rgba):
    _, faces = detector.detect(np.ascontiguousarray(rgba[:, :, 2::-1]))
    if faces is None:
        return None
    face = max(faces, key=lambda f: f[2]*f[3]*f[-1])
    x, y, w, h = face[:4]
    left, right, nose, lip_l, lip_r = face[4:14].astype(float).reshape(5, 2)
    eye = (left+right)*.5
    span = np.linalg.norm(right-left)
    if span < .19*w or h < SIZE*.09 or eye[1] > .61*SIZE:
        return None
    axis = (right-left)/span
    down = np.array([-axis[1], axis[0]])
    roll = np.arctan2(axis[1], axis[0])
    offset = (nose-eye)@axis/span
    mouth = .5*(lip_l+lip_r)
    asymmetry = (mouth-eye)@axis/span
    # Penalize foreshortened eye spacing, unequal nose-to-eye distances and
    # roll. Pitch is weakly constrained by the eye/nose/mouth triangle.
    pitch = (nose-eye)@down/max(1., (mouth-eye)@down)-.55
    score = float(face[-1]) - .44*abs(offset) - .17*abs(asymmetry) - .14*abs(pitch)
    score += .08*min(.48, span/w) - .04*abs(roll)
    return dict(score=score, roll=roll, offset=offset, confidence=float(face[-1]),
                face=np.array([x+w*.5, y+h*.45]), height=float(h), eyes=eye)


def orient(renderer, detector, center, extent, axes):
    best = None
    def search(frame):
        nonlocal best
        hit = locate(detector, renderer.render(frame, center, extent, SIZE, LENS*extent))
        if hit and (not best or hit["score"] > best[0]["score"]):
            best = hit, frame

    # The largest extent suggests an upright axis, but never resolve its sign
    # from a file name. Check both poles and a full turn at each pole.
    for axis in axes:
        for sign in [-1, 1]:
            seed = camera(np.eye(3)[(axis+1)%3], np.eye(3)[axis]*sign)
            for yaw in range(0, 360, 30):
                search(turn(seed, yaw))
        if best and best[0]["score"] > .76:
            break
    if not best:
        raise ValueError("No face found in the scan. Check the input separately.")
    for step in [10, 4]:
        seed = best[1]
        for yaw in [-step, 0, step]:
            for pitch in [-step, 0, step]:
                if yaw or pitch:
                    search(turn(seed, yaw, pitch))
    hit, (right, up, back) = best
    roll = hit["roll"]
    return camera(back, up*np.cos(roll)+right*np.sin(roll))


def bounds(points):
    return np.quantile(points, [.002, .998], axis=0)


def bay_extent(lo, hi):
    # Available height above and below the pivot and half-width, in lens units.
    return max(hi[1]/1.11, -lo[1]/1.16, hi[0]/.94, -lo[0]/.94)


def closeup(renderer, detector, frame, center, extent):
    full = renderer.render(frame, center, extent, SIZE, LENS*extent)
    face = locate(detector, full)
    if not face:
        raise ValueError("Face lost while refining orientation")
    pan = (face["face"]/SIZE-.5)*[2,-2]*extent
    crop = extent*face["height"]/SIZE*1.76
    large = renderer.render(frame, center, crop, SIZE, LENS*extent, pan=pan)
    return locate(detector, large) or face, face, pan, crop


def refine(renderer, detector, frame, center, extent):
    # A second pass on larger facial landmarks avoids pose errors when only
    # ~30 pixels separate the eyes in the full bust. Keep the exact same eye.
    for step in (9, 4):
        candidates = []
        for yaw in (-step, 0, step):
            trial = turn(frame, yaw)
            detail, full, _, _ = closeup(renderer, detector, trial, center, extent)
            score = .74*detail["score"]+.26*full["score"]
            candidates.append((score, trial, detail))
        _, (right, up, back), best = max(candidates, key=lambda c:c[0])
        roll = best["roll"]
        frame = camera(back, up*np.cos(roll)+right*np.sin(roll))
    # Balance face roll at two resolutions against the upright body axis.
    # A perfectly level measured eye line can otherwise tilt the shoulders.
    axis = np.argmax(abs(frame[1]))
    gravity = np.eye(3)[axis] * np.sign(frame[1,axis])
    vertical = camera(frame[2], gravity)[1]
    def penalty(trial):
        detail, full, _, _ = closeup(renderer, detector, trial, center, extent)
        tilt = np.arccos(np.clip(trial[1]@vertical, -1., 1.))
        return detail["roll"]**2 + .45*full["roll"]**2 + .18*tilt**2 + detail["offset"]**2
    trials = [camera(frame[2], (1-a)*frame[1]+a*vertical) for a in np.linspace(0,1,7)]
    return min(trials, key=penalty)


def calibrate(renderer, detector, path):
    data = decode(path)
    renderer.bind(data)
    positions = data[:, :3].astype(float)
    lo, hi = bounds(positions)
    center = (lo+hi)/2
    extent = np.max(hi-lo)*.61
    axes = np.argsort(hi-lo)[::-1]
    frame = orient(renderer, detector, center, extent, axes)
    lo, hi = bounds((positions-center)@frame.T)
    center += ((lo+hi)/2)@frame
    # Fit the torso into the bay and put the face close to the central axis.
    # Quantiles are framing measurements only. Every sample remains available.
    extent = max((hi[1]-lo[1])*.48, (hi[0]-lo[0])*.57)
    for _ in range(2):
        shot = renderer.render(frame, center, extent, SIZE, LENS*extent)
        face = locate(detector, shot)
        if not face:
            raise ValueError(f"No frontal landmarks after fitting {path.name}")
        shift = ((face["eyes"]/SIZE-.5)*[2,-2] - [0,.57])*extent
        shift = np.clip(shift, [-.12*extent, -.065*extent], [.12*extent, .065*extent])
        center += .78*shift@frame[:2]
        projected = (positions-center)@frame.T
        lo, hi = bounds(projected)
        extent = max(bay_extent(lo, hi), extent*face["height"]/(SIZE*.34))
    frame = refine(renderer, detector, frame, center, extent)
    lo, hi = bounds((positions-center)@frame.T)
    extent = max(extent, bay_extent(lo, hi))
    face, full, focus, crop = closeup(renderer, detector, frame, center, extent)
    if not face or face["confidence"] < .75 or abs(face["offset"]) > .22 or abs(np.degrees(face["roll"])) > 5:
        raise ValueError(f"Uncertain automatic pose for {path.name}: {face}")
    metrics = dict(faceConfidence=face["confidence"], eyeRoll=np.degrees(face["roll"]),
                   noseOffset=face["offset"], headTop=hi[1]/extent, baseY=lo[1]/extent,
                   faceFraction=full["height"]/SIZE)
    pose = dict(back=frame[2].tolist(), up=frame[1].tolist(), target=center.tolist(),
                halfHeight=float(extent), check={k: round(float(v), 6) for k,v in metrics.items()})
    # Render a separate close-up from the same oriented point cloud.
    thumb = renderer.render(frame, center, crop, 144, LENS*extent, (.055,.105,.145), pan=focus)
    strip = [renderer.render(turn(frame, yaw), center, 1.32*extent, 224, LENS*extent)[:, :, :3]
             for yaw in [-42,0,42]]
    return pose, thumb[:, :, :3], np.hstack(strip)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("detector", type=Path)
    parser.add_argument("--source", type=Path, default=ROOT/"sogs")
    parser.add_argument("--out", type=Path, default=ROOT)
    args = parser.parse_args()
    if hashlib.sha256(args.detector.read_bytes()).hexdigest() != MODEL_HASH:
        raise ValueError("Expected face_detection_yunet_2023mar.onnx")
    detector = cv2.FaceDetectorYN.create(str(args.detector), "", (SIZE, SIZE), .68)
    renderer = Renderer()
    print("OpenGL", renderer.ctx.info["GL_RENDERER"])
    views, thumbs, strips = {}, {}, []
    for source in sorted(args.source.glob("*.sog")):
        pose, thumb, strip = calibrate(renderer, detector, source)
        views[source.stem] = pose
        thumbs[source.stem] = thumb
        strips.append(strip)
        print(source.name, pose["check"], flush=True)
    if not views:
        raise ValueError("No SOG inputs")
    out = args.out
    for folder in ["site/lib","site/assets/thumbs","docs"]:
        (out/folder).mkdir(parents=True, exist_ok=True)
    (out/"site/lib/views.js").write_text("// Generated by tools/calibrate.py\nexport const views = "+
        json.dumps(views, indent=2)+";\n", encoding="utf8")
    for name, pixels in thumbs.items():
        Image.fromarray(pixels).save(out/"site/assets/thumbs"/(name+".webp"), quality=89, method=6)
    Image.fromarray(np.vstack(strips)).save(out/"docs/cast-views.jpg", quality=91)
    Image.fromarray(np.hstack(list(thumbs.values()))).save(out/"docs/cast-faces.png")


if __name__ == "__main__":
    main()
