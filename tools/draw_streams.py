"""Build and check lossless display tiles from the existing web SOGs."""
import hashlib
import io
import json
import struct
import subprocess
from pathlib import Path
from zipfile import ZipFile, ZipInfo

import numpy as np
from PIL import Image
from portraits import ASSETS, encode

TOOLS = Path(__file__).resolve().parent


def rgba(data):
    with Image.open(io.BytesIO(data)) as image:
        return np.array(image.convert("RGBA"))


def sample(source, meta, maps):
    chunks = [json.dumps(meta).encode(), *(m.tobytes() for m in maps)]
    payload = b"".join(struct.pack("<I", len(x)) + x for x in chunks)
    out = subprocess.run(["node", str(TOOLS / "draw-list.mjs"), source.stem],
                         input=payload, stdout=subprocess.PIPE, check=True).stdout
    info, flags = out.split(b"\n", 1)
    return json.loads(info), np.frombuffer(flags, np.uint8).reshape(-1, 3)


def webp(rows):
    width = 512
    image = np.zeros((max(1, (len(rows)+width-1)//width), width, rows.shape[1]), dtype=np.uint8)
    image.reshape(-1, rows.shape[1])[:len(rows)] = rows
    return encode(image)


def bundle(files):
    buf = io.BytesIO()
    with ZipFile(buf, "w") as out:
        for name, data in files.items():
            out.writestr(ZipInfo(name), data)
    return buf.getvalue()


def tier_maps(meta, names, maps, flags):
    # bit 0 = phone, bit 1 = desktop. Their intersection goes in the
    # common file. A dictionary row can be shared even by disjoint samples.
    n = meta["count"]
    centers, labels = meta["shN"]["files"]
    tables = dict(zip(names, maps))
    rgb = tables[labels].reshape(-1, 4)[:n, :3].astype(np.uint32)
    ids = rgb @ np.array([1, 256, 65536], np.uint32)
    usage = np.zeros(meta["shN"]["count"], np.uint8)
    np.bitwise_or.at(usage, ids, flags[:, 0])
    dictionary = tables[centers].reshape(-1, 8, 4)
    rank = np.zeros(len(usage), np.uint32)
    # 8 texels per second-order SH vector, 64 vectors per texture row.
    offset = 64 * max(1, (np.count_nonzero(usage == 3)+63)//64)
    for mode in (3, 1, 2):
        selected = flags[:, 0] == mode
        used = np.flatnonzero(usage == mode)
        # First references are implicit in scan order. Some shared entries
        # are referenced only by the two patches. Keep them at the end of
        # the common table and give each patch their explicit address.
        refs = ids[selected]
        first = np.full(len(usage), len(refs), np.int64)
        np.minimum.at(first, refs, np.arange(len(refs)))
        used = used[np.argsort(first[used], kind="stable")]
        rank[used] = np.arange(len(used)) + (0 if mode == 3 else offset)
        slots = rank[refs] + 1
        new_rows = first[used]
        slots[new_rows[new_rows < len(refs)]] = 0
        if slots.max(initial=0) >= 1 << 24:
            raise ValueError("SH dictionary exceeds the 24-bit label range")
        packed = {}
        for name in names:
            if name == centers:
                rows = dictionary[used].reshape(-1, 4)
            elif name == labels:
                rows = (slots[:, None] >> [0, 8, 16]).astype(np.uint8)
            else:
                rows = tables[name].reshape(-1, 4)[:n][selected]
            packed[name] = webp(rows)
        yield packed


def prepare(source, dest):
    with ZipFile(source) as archive:
        meta = json.loads(archive.read("meta.json"))
        names = [name for key in ["means", "scales", "quats", "sh0", "shN"]
                 for name in meta[key]["files"]]
        maps = [rgba(archive.read(key)) for key in names]
    original, flags = sample(source, meta, maps)
    base, phone, desktop = tier_maps(meta, names, maps, flags)
    meta["draw"] = dict(original["draw"], layout="paired", labels="first-use")
    for key in ("scales", "sh0"):
        index = names.index(meta[key]["files"][0])
        limit = int(maps[index].reshape(-1, 4)[:meta["count"], :3].max()) + 1
        meta[key]["codebook"] = meta[key]["codebook"][:limit]
    # Equal tail entries of the scalar SH codebook are padding.
    codebook = meta["shN"]["codebook"]
    while len(codebook) > 1 and codebook[-1] == codebook[-2]:
        codebook.pop()
    base["meta.json"] = json.dumps(meta, separators=(",", ":")).encode()
    base["draw.webp"] = webp(np.repeat(flags[:, :1], 3, axis=1))
    check = [rgba(base[k]) for k in names + ["draw.webp"]]
    check.extend(rgba(layer[k]) for layer in (phone, desktop) for k in names)
    restored, mask = sample(source, meta, check)
    if restored["rendered"] != original["rendered"] or not np.array_equal(flags, mask):
        raise ValueError("Decoded rows, order or coefficients changed for " + source.name)
    common, mobile, extra = map(bundle, (base, phone, desktop))
    (dest / source.name).write_bytes(common)
    (dest / (source.stem + ".mobile.sog")).write_bytes(mobile)
    (dest / (source.stem + ".extra.sog")).write_bytes(extra)
    return dict(file=source.name, mobileBytes=len(common)+len(mobile), desktopBytes=len(common)+len(extra),
                baseSHA256=hashlib.sha256(common).hexdigest(), mobileSHA256=hashlib.sha256(mobile).hexdigest(),
                extraSHA256=hashlib.sha256(extra).hexdigest(), commonRows=int((flags[:, 0] == 3).sum()),
                referenceSHA256=original["digests"], decodedSHA256=restored["digests"],
                renderedSHA256=restored["rendered"])


if __name__ == "__main__":
    dest = ASSETS / "draw"
    dest.mkdir(exist_ok=True)
    report = []
    for original in sorted((ASSETS.parents[1] / "sogs").glob("*.sog")):
        source = ASSETS / "stream" / original.name
        row = prepare(source, dest)
        print(row, flush=True)
        report.append(row)
    if not report:
        raise SystemExit("Run python tools/portraits.py first")
    (TOOLS.parent / "docs" / "draw-sizes.json").write_text(
        json.dumps(report, indent=2)+"\n", encoding="utf-8")
