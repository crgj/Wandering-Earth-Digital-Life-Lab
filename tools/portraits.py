"""Build separate web SOGs. Usage: python tools/portraits.py (NumPy, Pillow)."""
import hashlib
import io
import json
from pathlib import Path
from zipfile import ZipFile, ZipInfo

import numpy as np
from PIL import Image


ASSETS = Path(__file__).resolve().parents[1] / "site" / "assets"


def encode(pixels):
    data = io.BytesIO()
    Image.fromarray(pixels).save(data, "WEBP", lossless=True, exact=True, method=5)
    return data.getvalue()


def decode(data):
    with Image.open(io.BytesIO(data)) as im:
        return np.array(im)


def compress_table(pixels, table, bins, count):
    # Weighted Lloyd-Max in coefficient space. The original indices are
    # nonlinear, so uniform bit dropping would distort the tails.
    rgb = pixels[..., :3]
    # Texture padding is storage, not a sample in the rate-distortion fit.
    samples = rgb.reshape(-1, 3)[:count]
    frequency = np.bincount(samples.ravel(), minlength=table.size)
    levels = table[np.linspace(0, table.size-1, bins).round().astype(int)]
    for _ in range(24):
        index = np.searchsorted((levels[1:]+levels[:-1])*.5, table)
        weight = np.bincount(index, frequency, minlength=bins)
        total = np.bincount(index, frequency*table, minlength=bins)
        centers = np.divide(total, weight, out=levels.copy(), where=weight > 0)
        if np.allclose(centers, levels):
            break
        levels = centers
    rgb[:] = index[rgb]
    return levels


def pack(source, dest):
    with ZipFile(source) as archive:
        blocks = {key: archive.read(key) for key in archive.namelist()}
    header = json.loads(blocks["meta.json"])
    assert header["version"] == 3 and header["shN"]["bands"] == 2
    original = json.loads(blocks["meta.json"])
    errors = {}
    for key in ["means", "quats", "scales", "sh0"]:
        name = header[key]["files"][0]
        pixels = decode(blocks[name])
        ref = pixels.copy()
        rgb = pixels[..., :3]
        if key == "means":
            # Keep high bytes exact. Use midpoint reconstruction for 13 bits.
            rgb[:] = (rgb & 248) + 4
        elif key == "quats":
            rgb[:] = np.clip(4*np.rint((rgb.astype(float)-128)/4)+128, 0, 255)
        else:
            table = np.array(original[key]["codebook"])
            levels = compress_table(pixels, table, 64, header["count"])
            header[key]["codebook"] = np.pad(levels, (0, len(table)-len(levels)), mode="edge").tolist()
        blocks[name] = encode(pixels)
        result = decode(blocks[name])
        assert np.array_equal(result, pixels) and np.array_equal(result[..., 3:], ref[..., 3:])
        a, b = [x.reshape(-1, x.shape[-1])[:header["count"], :3] for x in [ref, result]]
        if key == "means":
            hi = decode(blocks[header[key]["files"][1]]).reshape(-1, 4)[:len(a), :3]
            lo, top = np.array(header[key]["mins"]), np.array(header[key]["maxs"])
            def position(low):
                logpos = lo + (top-lo)*(256.*hi+low)/65535
                return np.sign(logpos)*np.expm1(abs(logpos))
            delta = position(b) - position(a)
        elif key == "quats":
            delta = (b.astype(float)-a)/127
        elif key == "sh0":
            delta = .28209479*(levels[b]-table[a])
        else:
            delta = np.expm1(levels[b]-table[a])
        errors[key] = round(float(np.sqrt(np.mean(delta**2))), 7)
    # Large SH dictionaries dominate the mobile transfer. Refit the scalar
    # codebook in coefficient space, preserving all 65,536 directional labels.
    if header["shN"]["count"] > 4096:
        name = header["shN"]["files"][0]
        centers = decode(blocks[name])
        table = np.asarray(header["shN"]["codebook"])
        before = table[centers[..., :3]]
        levels = compress_table(centers, table, 16, header["shN"]["count"] * 8)
        header["shN"]["codebook"] = np.pad(levels, (0, len(table)-len(levels)), mode="edge").tolist()
        blocks[name] = encode(centers)
        recovered = levels[decode(blocks[name])[..., :3]]
        errors["shN"] = round(float(np.sqrt(np.mean((recovered-before)**2))), 7)
    header["asset"]["generator"] += " / Digital Life web / xyz13 rot-step4 scales64 dc64"
    blocks["meta.json"] = json.dumps(header, separators=(",", ":")).encode()
    # Fixed timestamps make output independent of the build date.
    with ZipFile(dest, "w") as out:
        for name, data in blocks.items():
            out.writestr(ZipInfo(name), data)
    return dict(file=source.name, sourceBytes=source.stat().st_size, bytes=dest.stat().st_size,
                sourceSHA256=hashlib.sha256(source.read_bytes()).hexdigest(),
                sha256=hashlib.sha256(dest.read_bytes()).hexdigest(), count=header["count"], rms=errors)


if __name__ == "__main__":
    folder = ASSETS / "stream"
    folder.mkdir(exist_ok=True)
    sources = sorted((ASSETS.parents[1] / "sogs").glob("*.sog"))
    if not sources:
        raise SystemExit("Original SOGs required in sogs/")
    report = [pack(f, folder / f.name) for f in sources]
    text = json.dumps(report, indent=2)
    print(text)
    (Path(__file__).parent.parent / "docs" / "portrait-sizes.json").write_text(text+"\n", encoding="utf-8")
