import { spawn } from "node:child_process";
import sharp from "sharp";
export function animatedGif() {
  const width = 800,
    height = 600;
  const pixels = Buffer.concat([
    Buffer.alloc(width * height * 3, Buffer.from([45, 80, 120])),
    Buffer.alloc(width * height * 3, Buffer.from([65, 135, 145])),
  ]);
  return sharp(pixels, {
    raw: { width, height: height * 2, channels: 3, pageHeight: height },
  })
    .gif({ delay: [1000, 1500], loop: 3 })
    .toBuffer();
}
export async function command(args, env = process.env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, {
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    child.stdout.on("data", (d) => (output += d));
    child.stderr.on("data", (d) => (output += d));
    child.on("error", reject);
    child.on("exit", (code) =>
      code ? reject(Error(output)) : resolve(output),
    );
  });
}
