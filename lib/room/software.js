import { Matrix4 } from "three";
export function software(canvas) {
  // Rasterize the same scene into a smaller z-buffer on devices without WebGL 2.
  const ctx = canvas.getContext("2d", { willReadFrequently: true }),
    images = new Map(),
    m = new Matrix4(),
    vp = new Matrix4();
  let w, h, depth, img;
  const sample = (t) => {
    if (images.get(t)?.version !== t.version) {
      const img = t.image,
        off = document.createElement("canvas");
      off.width = img.width;
      off.height = img.height;
      const c = off.getContext("2d");
      c.drawImage(img, 0, 0);
      images.set(t, {
        version: t.version,
        image: c.getImageData(0, 0, off.width, off.height),
      });
    }
    return images.get(t).image;
  };
  const color = (x) => 255 * Math.pow(Math.max(0, x), 1 / 2.2);
  function raster(obj, rgba) {
    const g = obj.geometry,
      mt = obj.material,
      attr = g.attributes,
      uv = attr.uv?.array;
    const n = attr.position.count,
      ps = attr.position.array,
      src = g.index.array;
    const image = mt.map ? sample(mt.map) : null,
      tex = image?.data;
    const daylight = mt.userData.daylight?.value ?? 0;
    const sun = attr.sun?.array;
    const c = attr.color?.array,
      norm = attr.normal?.array,
      shade = !!mt.isMeshPhongMaterial;
    const packed = (g.userData.arr ??= new Float32Array(n * 6));
    const q = m.multiplyMatrices(vp, obj.matrixWorld).elements;
    const mr = mt.color,
      cr = color(mr.r),
      cg = color(mr.g),
      cb = color(mr.b),
      world = obj.matrixWorld.elements;
    for (let i = 0; i < n; i++) {
      const k = 3 * i,
        o = 6 * i,
        x = ps[k],
        y = ps[k + 1],
        z = ps[k + 2];
      const inv = 1 / (q[3] * x + q[7] * y + q[11] * z + q[15]);
      packed[o] =
        (0.5 + 0.5 * inv * (q[0] * x + q[4] * y + q[8] * z + q[12])) * w;
      packed[o + 1] =
        (0.5 - 0.5 * inv * (q[1] * x + q[5] * y + q[9] * z + q[13])) * h;
      packed[o + 2] = inv;
      if (image) continue;
      let lum = 1;
      if (shade) {
        let a = norm[k],
          b = norm[k + 1],
          d = norm[k + 2];
        const Y = a * world[1] + b * world[5] + d * world[9],
          Z = a * world[2] + b * world[6] + d * world[10];
        lum = 0.64 + 0.42 * Math.max(0, Y * 0.67 + Z * 0.75);
      }
      if (c) {
        for (let j = 0; j < 3; j++) {
          const night = c[k + j];
          packed[o + 3 + j] = color(
            daylight ? night + (sun[k + j] - night) * daylight : night,
          );
        }
      } else {
        packed[o + 3] = cr * lum;
        packed[o + 4] = cg * lum;
        packed[o + 5] = cb * lum;
      }
    }
    for (let k = 0; k < src.length; k += 3) {
      let a = 6 * src[k],
        b = 6 * src[k + 1],
        c = 6 * src[k + 2];
      const x = packed[a],
        y = packed[a + 1],
        x1 = packed[b],
        y1 = packed[b + 1],
        x2 = packed[c],
        y2 = packed[c + 1],
        z = packed[a + 2],
        z1 = packed[b + 2],
        z2 = packed[c + 2];
      if (z <= 0 || z1 <= 0 || z2 <= 0) continue;
      const l = Math.max(0, Math.ceil(Math.min(x, x1, x2))),
        r = Math.min(w - 1, Math.max(x, x1, x2)),
        top = Math.max(0, Math.ceil(Math.min(y, y1, y2))),
        bottom = Math.min(h - 1, Math.max(y, y1, y2));
      if (l > r || top > bottom) continue;
      const det = (x1 - x) * (y2 - y) - (y1 - y) * (x2 - x);
      if (Math.abs(det) < 0.000001) continue;
      const ix = (y2 - y) / det,
        iy = (x - x2) / det,
        jx = (y - y1) / det,
        jy = (x1 - x) / det;
      for (let py = top; py <= bottom; py++)
        for (let px = l; px <= r; px++) {
          let i = (px - x) * ix + (py - y) * iy,
            j = (px - x) * jx + (py - y) * jy,
            d = 1 - i - j;
          if (i < -0.00001 || j < -0.00001 || d < -0.00001) continue;
          let p = py * w + px,
            v = d * z + i * z1 + j * z2;
          if (v < depth[p]) continue;
          let R,
            G,
            B,
            op = mt.opacity;
          if (tex) {
            let u =
              (((d * z * uv[a / 3] + i * z1 * uv[b / 3] + j * z2 * uv[c / 3]) /
                v) *
                (image.width - 1) +
                0.5) |
              0;
            let t =
              ((1 -
                (d * z * uv[a / 3 + 1] +
                  i * z1 * uv[b / 3 + 1] +
                  j * z2 * uv[c / 3 + 1]) /
                  v) *
                (image.height - 1) +
                0.5) |
              0;
            let pos = 4 * (t * image.width + u);
            op *= tex[pos + 3] / 255;
            if (op < 0.01) continue;
            R = tex[pos];
            G = tex[pos + 1];
            B = tex[pos + 2];
          } else {
            R = d * packed[a + 3] + i * packed[b + 3] + j * packed[c + 3];
            G = d * packed[a + 4] + i * packed[b + 4] + j * packed[c + 4];
            B = d * packed[a + 5] + i * packed[b + 5] + j * packed[c + 5];
          }
          depth[p] = v;
          p *= 4;
          rgba[p] = R * op + rgba[p] * (1 - op);
          rgba[p + 1] = G * op + rgba[p + 1] * (1 - op);
          rgba[p + 2] = B * op + rgba[p + 2] * (1 - op);
          rgba[p + 3] = 255;
        }
    }
  }
  return {
    setSize(width, height) {
      canvas.width = w = Math.min(768, width);
      canvas.height = h = Math.round((w * height) / width);
      depth = new Float32Array(w * h);
      img = ctx.createImageData(w, h);
    },
    render(scene, camera) {
      scene.updateMatrixWorld(true);
      camera.updateMatrixWorld();
      vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      depth.fill(0);
      img.data.fill(0);
      scene.traverseVisible((o) => {
        if (o.isMesh && o.geometry.index && !o.material.isShaderMaterial)
          raster(o, img.data);
      });
      ctx.putImageData(img, 0, 0);
    },
  };
}
