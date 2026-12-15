"""Offscreen verification of both real WebGL portrait budgets with desktop OpenGL."""
import io
import json
import struct
import subprocess
import sys
from pathlib import Path
from PIL import Image


def read(stream):
    size = struct.unpack("<I", stream.read(4))[0]
    data = stream.read(size)
    if len(data) != size:
        raise ValueError("Truncated portrait test output")
    return data


if "--pixels" in sys.argv:
    source = io.BytesIO(sys.stdin.buffer.read())
    while source.tell() < source.getbuffer().nbytes:
        with Image.open(io.BytesIO(read(source))) as img:
            pixels = img.convert("RGBA").tobytes()
            sys.stdout.buffer.write(struct.pack("<I", len(pixels))+pixels)
    sys.exit(0)

import moderngl as gl
import numpy as np

ROOT = Path(__file__).resolve().parents[1]


def draw(ctx, stream, expected):
    spec = json.loads(read(stream))
    assert spec["id"] == expected
    w, h = spec["w"], spec["h"]
    program = ctx.program(
        vertex_shader="#version 430\nuniform mat4 viewMatrix, projectionMatrix, modelMatrix;\nin vec3 position;\n"+spec["vert"],
        fragment_shader="#version 430\n"+spec["frag"])
    for key, value in spec["values"].items():
        if key not in program:
            continue
        if isinstance(value, list) and len(value)>4:
            program[key].write(np.asarray(value,"f4").tobytes())
        else:
            program[key].value=tuple(value) if isinstance(value,list) else value
    textures = []
    for name, width, channels, kind in [("portraitData",1024,4,"f4"),("portraitSH",512,4,"f4"),
                                        ("portraitOrder",1024,1,"u4"),("grainLighting",64,2,"f1")]:
        data = read(stream)
        height = len(data)//(width*channels*int(kind[1]))
        tex = ctx.texture((width,height), channels, data, dtype=kind)
        tex.filter = gl.NEAREST, gl.NEAREST
        if name == "grainLighting":
            tex.build_mipmaps()
            tex.repeat_x = tex.repeat_y = False
        program[name].value = len(textures)
        tex.use(len(textures))
        textures.append(tex)
    fb = ctx.simple_framebuffer((w,h), components=4)
    fb.use()
    fb.clear(.025,.055,.08,0.)
    quad = ctx.buffer(np.asarray([[-1,-1,0],[1,-1,0],[-1,1,0],[1,1,0]],"f4"))
    vao = ctx.simple_vertex_array(program,quad,"position")
    vao.render(mode=gl.TRIANGLE_STRIP, vertices=4, instances=spec["budget"])
    screen = np.frombuffer(fb.read(components=4),np.uint8).reshape(h,w,4)[::-1].copy()
    y,x = np.where(screen[:,:,3]>64)
    if not len(y) or min(x.min(),y.min(),w-x.max()-1,h-y.max()-1)<2:
        raise ValueError(f"{expected} empty or outside the initial viewport")
    print(expected,w,h,"occupied",len(x),"bounds",x.min(),y.min(),x.max(),y.max(),flush=True)
    for resource in [*textures,fb,vao,quad,program]:
        resource.release()
    return screen[:,:,:3]


def main():
    ctx=gl.create_standalone_context(require=430)
    print(ctx.info["GL_RENDERER"])
    ctx.enable(gl.BLEND)
    ctx.blend_func=gl.ONE, gl.ONE_MINUS_SRC_ALPHA
    cmd=["node",str(ROOT/"tools/verify-cast.mjs"),sys.executable,str(Path(__file__).resolve())]
    with subprocess.Popen(cmd, stdout=subprocess.PIPE, cwd=ROOT) as process:
        stream=process.stdout
        ids=json.loads(read(stream))
        for name in ("desktop","mobile"):
            shots=[draw(ctx,stream,role) for role in ids]
            if name=="desktop":
                # Show the central 640px of each full 1280px frame in the proof.
                shots=[shot[:,320:960] for shot in shots]
            while len(shots)%3:
                shots.append(np.zeros_like(shots[0]))
            rows=[np.hstack(shots[i:i+3]) for i in range(0,len(shots),3)]
            Image.fromarray(np.vstack(rows)).save(ROOT/"docs"/f"cast-{name}.jpg",quality=92)
    if process.returncode:
        raise RuntimeError("The role switch check failed")


if __name__=="__main__":
    main()
