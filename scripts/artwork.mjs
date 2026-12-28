import { chromium } from "playwright";
import sharp from "sharp";
import { readFile } from "node:fs/promises";
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  page.on("console", (m) => console.log(m.text().slice(0, 900)));
  await page.route("http://art/**", async (r) => {
    const f = r.request().url().split("/").pop();
    await r.fulfill(
      f
        ? {
            contentType: "text/javascript",
            body: await readFile("node_modules/three/build/" + f),
          }
        : { contentType: "text/html", body: "<html></html>" },
    );
  });
  await page.goto("http://art/");
  for (let i = 0; i <= 6; i++) {
    const result = await page.evaluate(async (i) => {
      const T = await import("/three.module.js"),
        r = new T.WebGLRenderer({
          antialias: true,
          preserveDrawingBuffer: true,
        }),
        scene = new T.Scene();
      r.setSize(i ? 1000 : 2200, i ? 760 : 1550);
      r.setClearColor(0x0b0d11);
      const camera = new T.OrthographicCamera(
        -4,
        4,
        i ? 3.04 : 2.818,
        i ? -3.04 : -2.818,
        0.1,
        70,
      );
      camera.position.z = 12;
      const main = new T.Group();
      scene.add(main);
      const shade = (v, k = 0) =>
        new T.ShaderMaterial({
          side: T.DoubleSide,
          uniforms: {
            shift: { value: v },
            hue: { value: [0, 0.18, 1.4, 0, 2.8, 4.6, 0.45][i] },
            k: { value: k },
          },
          vertexShader: `varying vec3 n,p; varying vec2 st;void main(){n=normalMatrix*normal;vec4 mv=modelViewMatrix*vec4(position,1.);p=mv.xyz;st=uv;gl_Position=projectionMatrix*mv;}`,
          fragmentShader: `varying vec3 n,p;varying vec2 st;uniform float shift,hue,k;
 float g(float x,float a){return exp(-abs(x)*a);}void main(){vec3 N=normalize(n);if(!gl_FrontFacing)N=-N;
 vec3 R=reflect(normalize(p),N);float a=dot(R,vec3(-.42,.62,.58));float b=R.x+.25*R.y+.1*R.z+.07*p.y;float t=R.y+.07*p.x;
 float light=.07+.07*R.y+.09*sin(6.*t)+.09*cos(9.*a)+.08*cos(8.*b)+.06*sin(17.*b);
 light+=.95*g(t-.58,12.)+.46*g(t-.52,70.)+.45*g(b+.82,10.)+.62*g(a+.44,25.)+.55*g(a-.72,50.)+.83*g(b-.18,25.)+.68*g(b-.28,82.)+.23*g(t+.81,40.);
 float f=pow(1.-abs(dot(N,normalize(p))),2.);float y=st.y;
 vec3 ice=.55+.45*cos(hue+vec3(2.8,1.05,.4)+.73*b-.82*a+.48*p.y+shift);ice+=vec3(.02,.13,.13);
 vec3 color=vec3(.03,.041,.062)+mix(ice,vec3(.96,.97,1.),.18+.55*sin(1.3*p.x+R.y*2.+shift))*max(light,0.)*(.94+shift*.33);
 color+=ice*(.52*f+.26*g(a+.6,12.));
 if(k==1.){color*=.44+.56*smoothstep(.0,.49,y);color+=.38*ice*g(y-.975,125.)+.2*g(y-.018,75.);color+=.035*sin(y*420.)+.03*sin(y*620.);}
 if(k==2.)color=ice*(1.25+.75*sin(st.x*15.+shift));
 gl_FragColor=vec4(color,1.);}`,
        });
      const add = (g, m) => {
        const mesh = new T.Mesh(g, m);
        main.add(mesh);
        return mesh;
      };
      const { sin, cos, PI } = Math;
      function ribbon(layer, j, start, end, thin = false) {
        let pts = [],
          idx = [],
          uv = [],
          n = 230,
          w = thin ? 1 : 24;
        for (let q = 0; q <= n; q++)
          for (let f = 0; f <= w; f++) {
            const u = q / n,
              v = f / w,
              mid = v - 0.5,
              a = start + (end - start) * u,
              tw = 1.5 * a + layer * 1.68 + 0.2 * j + 0.28 * sin(3 * a),
              d = Math.pow(sin(u * PI), 0.64),
              width = (thin ? 0.009 : 0.73) * d * mid,
              radius =
                1.98 +
                0.36 * cos(3 * a + 0.3) +
                0.14 * j +
                0.2 * sin(2 * a + layer) +
                (0.65 + 0.18 * j + width) * cos(tw) -
                0.18 * d * mid * mid * (thin ? 0 : 1),
              h =
                (0.98 + 0.26 * j + width) * sin(tw) +
                0.37 * cos(3 * a + 0.2) +
                0.26 * d * mid * mid * (thin ? 0 : 1);
            pts.push(radius * cos(a), radius * sin(a), h);
            uv.push(u, v);
            let x = q * (w + 1) + f;
            if (f && q) idx.push(x - w - 2, x - w - 1, x, x - w - 2, x, x - 1);
          }
        const g = new T.BufferGeometry();
        g.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
        g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
        g.setIndex(idx);
        g.computeVertexNormals();
        add(g, shade(0.18 * j + 0.14 * layer, thin ? 2 : 1));
      }
      if (!i || i === 3) {
        for (let l = 0; l < 4; l++) {
          for (let j = -2; j < 3; j++)
            ribbon(l, j, -1.4 + l * 1.5 - 0.2 * j, 3.12 + l * 1.5 + 0.23 * j);
          for (let j = 0; j < 3; j++)
            ribbon(l, 3.5 + j * 0.34, l * 1.5 - 1, l * 1.5 + 3, true);
        }
        main.rotation.set(0.65, -0.64, 0.28);
        main.scale.set(1.19, 1.01, 1.05);
      }
      if (i === 1) {
        for (let k = -3; k < 4; k++) {
          let m = add(
            new T.BoxGeometry(3.41, 0.42, 3.41, 14, 2, 14),
            shade(k * 0.12),
          );
          m.position.y = k * 0.48;
          m.rotation.y = k * 0.12;
        }
        main.rotation.set(0.53, 0.64, -0.22);
      }
      if (i === 2) {
        for (let k = 0; k < 5; k++) {
          let m = add(
            new T.TorusGeometry(
              1.72 + k * 0.16,
              k === 0 ? 0.31 : 0.078,
              40,
              160,
            ),
            shade(k * 0.16),
          );
          m.rotation.x = 0.41 * k;
          m.rotation.y = -0.23 * k;
        }
        main.rotation.z = 0.86;
      }
      if (i === 4) {
        let g = new T.SphereGeometry(2.26, 300, 300),
          att = g.attributes.position;
        for (let j = 0; j < att.count; j++) {
          let p = new T.Vector3().fromBufferAttribute(att, j);
          p.multiplyScalar(
            1 +
              0.053 * sin(p.x * 5 + p.z * 2 + sin(4 * p.y)) +
              0.044 * sin(p.z * 7 + p.y * 5 + cos(2 * p.x)),
          );
          att.setXYZ(j, ...p.toArray());
        }
        g.computeVertexNormals();
        add(g, shade(0.22));
      }
      if (i === 5) {
        for (let k = 0; k < 28; k++) {
          let m = add(
            new T.TorusGeometry(1.76, 0.043, 9, 120),
            shade(k * 0.04),
          );
          m.rotation.set(0.5 + k * 0.1, 0.3 * k, 0.3 * k);
          m.position.x = 1.1 * sin(k * 0.22);
          m.position.y = 0.6 * cos(k * 0.22);
        }
      }
      if (i === 6) {
        add(new T.TorusKnotGeometry(1.58, 0.56, 300, 72, 2, 3), shade(0.42));
        main.rotation.set(-0.65, 0.67, 0.42);
      }
      r.render(scene, camera);
      const s = r.domElement.toDataURL();
      r.dispose();
      return s.split(",")[1];
    }, i);
    const img = sharp(Buffer.from(result, "base64"));
    await img
      .webp({ quality: 90 })
      .toFile(i ? "public/discipline-" + i + ".webp" : "public/studio.webp");
    if (!i) {
      await img
        .resize(1000)
        .webp({ quality: 88 })
        .toFile("public/studio-sm.webp");
    }
  }
} finally {
  await browser.close();
}
