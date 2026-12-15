"""Read-only offscreen SOG v3 renderer for the portrait import/calibration step."""
import io
import json
from zipfile import ZipFile

import moderngl as gl
import numpy as np
from PIL import Image


def decode(path):
    """SOG v3 positions, scales, exponential rotations and opacity, as in splat-data.js."""
    with ZipFile(path) as archive:
        meta = json.loads(archive.read("meta.json"))
        if meta["version"] != 3 or "quats" not in meta or meta["shN"]["bands"] != 2:
            raise ValueError(f"{path} requires SOG v3 with quats and two SH bands")
        def get(key, index=0):
            raw = archive.read(meta[key]["files"][index])
            with Image.open(io.BytesIO(raw)) as image:
                return np.asarray(image.convert("RGBA")).reshape(-1, 4)[:meta["count"]]

        low, high = get("means")[:, :3], get("means", 1)[:, :3]
        lo, hi = (np.array(meta["means"][key]) for key in ("mins", "maxs"))
        logp = lo + (low + high*256.)/65535 * (hi-lo)
        xyz = np.sign(logp)*np.expm1(np.abs(logp))
        scales = np.exp(np.asarray(meta["scales"]["codebook"])[get("scales")[:, :3]])
        quat = (get("quats")[:, :3]-128.)/127
        angle = np.linalg.norm(quat, axis=1, keepdims=True)*np.pi/2
        quat = np.column_stack((quat*np.sinc(angle/np.pi)*np.pi/2, np.cos(angle)))
        dc = get("sh0")
        color = .5+.28209479*np.asarray(meta["sh0"]["codebook"])[dc[:, :3]]
        alpha = (1.25*dc[:, 3]/255.)**2
    return np.ascontiguousarray(np.column_stack((xyz, scales, quat, color, alpha)), np.float32)


def unit(v):
    return v/np.linalg.norm(v)


def camera(back, up):
    z = unit(np.array(back, float))
    x = unit(np.cross(up, z))
    return np.stack([x, np.cross(z, x), z])


# Render full ellipses with DC colour for view detection. No editing/rewriting
# the source. Quads use the same Cholesky factor and low-pass as the website.
VERTEX = """
#version 330
uniform mat3 frame;
uniform vec3 center;
uniform vec2 pan;
uniform float extent, pixels, distanceToEye;
in vec3 pos, sigma;
in vec4 q, rgba;
out vec2 local;
out vec4 ink;
void main(){
    vec3 p=frame*(pos-center);
    float zoom=distanceToEye>0.?distanceToEye/max(.001,distanceToEye-p.z):1.;
    vec2 slope=distanceToEye>0.?p.xy/max(.001,distanceToEye-p.z):vec2(0.);
    mat3 R=mat3(
        1.-2.*(q.y*q.y+q.z*q.z),2.*(q.x*q.y+q.w*q.z),2.*(q.x*q.z-q.w*q.y),
        2.*(q.x*q.y-q.w*q.z),1.-2.*(q.x*q.x+q.z*q.z),2.*(q.y*q.z+q.w*q.x),
        2.*(q.x*q.z+q.w*q.y),2.*(q.y*q.z-q.w*q.x),1.-2.*(q.x*q.x+q.y*q.y));
    mat3 axes=frame*R;
    vec3 rx=vec3(1.,0.,slope.x)*axes*sigma;
    vec3 ry=vec3(0.,1.,slope.y)*axes*sigma;
    float pixel=extent*2./pixels/zoom;
    float vx=dot(rx,rx), vy=dot(ry,ry), xy=dot(rx,ry);
    float xx=vx+.1*pixel*pixel, yy=vy+.1*pixel*pixel;
    float a=sqrt(xx), b=xy/a, c=sqrt(max(1e-12,yy-b*b));
    ink=rgba;
    ink.a*=sqrt(clamp((vx*vy-xy*xy)/max(1e-24,xx*yy-xy*xy),0.,1.));
    local=vec2((gl_VertexID&1)*2-1,(gl_VertexID>>1)*2-1);
    vec2 offset=sqrt(8.)*vec2(a*local.x,b*local.x+c*local.y);
    gl_Position=vec4(((p.xy+offset)*zoom-pan)/extent,0.,1.);
}"""
FRAGMENT = """
#version 330
in vec2 local;
in vec4 ink;
out vec4 result;
void main(){
    float r=length(local);
    if(r>1.)discard;
    float core=max(0.,sqrt(.28986718+.62504992*max(0.,ink.a-1.))-.53839315);
    r=max(0.,r-core)/(1.-core);
    float a=min(ink.a,1.)*(exp(-4.*r*r)-exp(-4.))/(1.-exp(-4.));
    if(a<1./255.)discard;
    result=vec4(ink.rgb*a,a);
}"""


class Renderer:
    def __init__(self):
        self.ctx = gl.create_standalone_context(require=330)
        self.ctx.enable(gl.BLEND)
        self.ctx.blend_func = gl.ONE, gl.ONE_MINUS_SRC_ALPHA
        self.program = self.ctx.program(vertex_shader=VERTEX, fragment_shader=FRAGMENT)
        self.frames = {}

    def bind(self, data):
        if hasattr(self, "buffer"):
            self.vao.release()
            self.buffer.release()
        self.data = data
        self.buffer = self.ctx.buffer(reserve=data.nbytes, dynamic=True)
        self.vao = self.ctx.vertex_array(self.program, [
            (self.buffer, "3f 3f 4f 4f /i", "pos", "sigma", "q", "rgba")])

    def render(self, frame, center, extent, size, distance=0., background=(.15, .19, .22), pan=(0., 0.)):
        if size not in self.frames:
            self.frames[size] = self.ctx.simple_framebuffer((size, size), components=4, dtype="f2")
        fb = self.frames[size]
        fb.use()
        fb.clear(*background, 0.)
        self.program["frame"].write(frame.T.astype("f4").tobytes())
        self.program["pan"].value = tuple(pan)
        self.program["center"].value = tuple(center)
        self.program["extent"].value = float(extent)
        self.program["pixels"].value = size
        self.program["distanceToEye"].value = float(distance)
        z = self.data[:, :3] @ frame[2].astype("f4")
        order = np.argsort(z, kind="stable")
        self.buffer.write(self.data[order])
        self.vao.render(mode=gl.TRIANGLE_STRIP, vertices=4, instances=len(z))
        return np.frombuffer(fb.read(components=4), np.uint8).reshape(size, size, 4)[::-1].copy()
