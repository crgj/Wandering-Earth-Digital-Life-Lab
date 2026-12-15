"""Rebuild the display assets and verify both render budgets before publishing."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]


def main():
    env = dict(os.environ, PYTHONUTF8="1", OPENBLAS_NUM_THREADS="1", OMP_NUM_THREADS="1")
    script = "import {cast} from './site/cast.js';console.log(JSON.stringify(cast.map(a=>a.id)))"
    names = json.loads(subprocess.check_output(["node","--input-type=module","-e",script],cwd=ROOT))
    sources = {p.stem:p for p in (ROOT/"sogs").glob("*.sog")}
    missing = set(names)-sources.keys()
    if missing or len(set(names)) != len(names):
        raise ValueError(f"Check duplicate IDs in cast.js and missing inputs: {sorted(missing)}")
    other = sorted(sources.keys()-set(names))
    if other:
        print("Unlisted inputs, skipped until assigned an archive entry:", other)
    # Resolve Three.js from the parent project. The temporary site is private
    # to this import, so a failed detection never invalidates the live archive.
    with tempfile.TemporaryDirectory(prefix=".cast-",dir=ROOT) as work:
        stage=Path(work).resolve()
        if stage.parent != ROOT:
            raise ValueError("Invalid staging path")
        for folder in ("sogs","docs","site/assets","tools"):
            (stage/folder).mkdir(parents=True,exist_ok=True)
        for name in names:
            shutil.copyfile(sources[name],stage/"sogs"/sources[name].name)
        for file in (ROOT/"site").rglob("*.js"):
            dest=stage/file.relative_to(ROOT)
            dest.parent.mkdir(parents=True,exist_ok=True)
            shutil.copyfile(file,dest)
        for file in (ROOT/"tools").iterdir():
            if file.suffix in {".mjs",".py",".onnx"}:
                shutil.copyfile(file,stage/"tools"/file.name)
        for task in [["calibrate.py","tools/face_detection_yunet_2023mar.onnx"],
                     ["portraits.py"],["draw_streams.py"],["check_cast.py"]]:
            subprocess.run([sys.executable,"-B","tools/"+task[0],*task[1:]],cwd=stage,env=env,check=True)
        for folder in ("docs","site/assets/draw","site/assets/thumbs","site/lib"):
            for file in (stage/folder).iterdir():
                if folder=="site/lib" and file.name!="views.js":
                    continue
                dest=ROOT/folder/file.name
                dest.parent.mkdir(exist_ok=True,parents=True)
                os.replace(file,dest)
        print(f"Published {len(names)} calibrated portraits and thumbnails.")


if __name__ == "__main__":
    main()
