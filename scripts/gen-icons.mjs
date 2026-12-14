import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import pngToIco from 'png-to-ico';

const buildDir = path.resolve('build');
const publicDir = path.resolve('public');
fs.mkdirSync(buildDir, { recursive: true });
fs.mkdirSync(publicDir, { recursive: true });

// Filoteca: a folded F built from two layers of filament, with a warm nozzle.
const svgIcon = `
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 128 128">
  <defs>
    <linearGradient id="tile" x1=".16" y1="0" x2=".85" y2="1">
      <stop stop-color="#222e4c"/><stop offset=".55" stop-color="#101729"/><stop offset="1" stop-color="#0a0d1e"/>
    </linearGradient>
    <linearGradient id="edge" x2=".3" y2="1">
      <stop stop-color="#65829d"/><stop offset="1" stop-color="#222941"/>
    </linearGradient>
    <linearGradient id="face" x1=".22" y1=".03" x2=".62" y2="1">
      <stop stop-color="#83ffee"/><stop offset=".38" stop-color="#27dcf8"/><stop offset=".67" stop-color="#398cfe"/><stop offset="1" stop-color="#8058ff"/>
    </linearGradient>
    <linearGradient id="side" x2=".8" y2=".5">
      <stop stop-color="#4030a8"/><stop offset="1" stop-color="#224cca"/>
    </linearGradient>
    <linearGradient id="arm" x1="0" y1=".4" x2="1" y2=".4">
      <stop stop-color="#447aff"/><stop offset="1" stop-color="#75eaff"/>
    </linearGradient>
    <linearGradient id="hot" x2=".45" y2="1">
      <stop stop-color="#fff4ad"/><stop offset=".46" stop-color="#ffbd51"/><stop offset="1" stop-color="#ff6a30"/>
    </linearGradient>
  </defs>
  <rect x="3" y="3" width="122" height="122" rx="29" fill="url(#tile)" stroke="url(#edge)" stroke-width="2"/>
  <g transform="translate(1 1)">
    <path fill="url(#side)" d="M48 44h44l10-12v11l-10 11H52l-4 5z"/>
    <path fill="url(#side)" d="M42 98l10-10V47l-10 1z"/>
    <path fill="#343db7" d="M47 69h29l9-9v9L75 80H46z"/>
    <path fill="url(#arm)" d="M45 57h37q6 0 2 5L74 73H43z"/>
    <path fill="url(#face)" d="M24 100V43Q24 24 44 24H99Q106 24 102 30L92 43H52Q43 43 43 52V97L31 106Q24 110 24 100Z"/>
    <path fill="none" d="M26 60V43Q26 26 44 26H99" stroke="#c8fff9" stroke-width="2" opacity=".62" stroke-linecap="round"/>
    <path fill="url(#hot)" d="M83 79H103Q106 79 106 82V87L97 96H89L80 87V82Q80 79 83 79Z"/>
    <path fill="#ff7942" d="M93 99Q101 108 93 109Q85 108 93 99Z"/>
  </g>
</svg>
`;

async function main() {
  const png = size => sharp(Buffer.from(svgIcon), { density: 216 })
    .resize(size, size).png().toBuffer();
  for (const [name, size] of [['icon.png', 512], ['icon-256.png', 256]]) {
    fs.writeFileSync(path.join(buildDir, name), await png(size));
  }
  fs.writeFileSync(path.join(publicDir, 'icon.png'), await png(64));
  const sizes = [16, 20, 24, 32, 40, 48, 64, 128, 256];
  const ico = await pngToIco(await Promise.all(sizes.map(png)));
  fs.writeFileSync(path.join(buildDir, 'icon.ico'), ico);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});

