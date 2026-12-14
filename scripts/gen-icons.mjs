import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import pngToIco from 'png-to-ico';

const buildDir = path.resolve('build');
const publicDir = path.resolve('public');
fs.mkdirSync(buildDir, { recursive: true });
fs.mkdirSync(publicDir, { recursive: true });

// Icono de alto contraste con bobina 3D, hebra de filamento y boquilla de latón.
// El grafito y la lima identifican a Filoteca y mantienen el icono legible entre 16 y 512 px.
const svgIcon = `
<svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#22252c" />
      <stop offset="55%" stop-color="#14161a" />
      <stop offset="100%" stop-color="#0b0c0f" />
    </linearGradient>
    <linearGradient id="plateBorder" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#c6f45e" stop-opacity="0.55" />
      <stop offset="45%" stop-color="#ffffff" stop-opacity="0.18" />
      <stop offset="100%" stop-color="#c6f45e" stop-opacity="0.32" />
    </linearGradient>
    <radialGradient id="filament" cx="44%" cy="38%" r="65%">
      <stop offset="0%" stop-color="#e3ff99" />
      <stop offset="38%" stop-color="#c6f45e" />
      <stop offset="78%" stop-color="#9ad422" />
      <stop offset="100%" stop-color="#68980c" />
    </radialGradient>
    <linearGradient id="flangeRing" gradientUnits="userSpaceOnUse" x1="60" y1="60" x2="424" y2="424">
      <stop offset="0%" stop-color="#565b66" />
      <stop offset="50%" stop-color="#32363e" />
      <stop offset="100%" stop-color="#1d2026" />
    </linearGradient>
    <radialGradient id="core" cx="40%" cy="35%" r="70%">
      <stop offset="0%" stop-color="#e4be8b" />
      <stop offset="100%" stop-color="#9e713b" />
    </radialGradient>
    <linearGradient id="nozzleBrass" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#ffe082" />
      <stop offset="55%" stop-color="#f5b041" />
      <stop offset="100%" stop-color="#b9770e" />
    </linearGradient>
    <filter id="softGlow" filterUnits="userSpaceOnUse" x="0" y="0" width="512" height="512">
      <feGaussianBlur stdDeviation="14" result="blur" />
      <feMerge>
        <feMergeNode in="blur" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
  </defs>

  <!-- Rounded graphite squircle with visible metallic-lime rim for dark & light Windows taskbars -->
  <rect x="8" y="8" width="496" height="496" rx="112" fill="url(#bg)" />
  <rect x="11" y="11" width="490" height="490" rx="109" fill="none" stroke="url(#plateBorder)" stroke-width="6" />

  <!-- Subtle ambient lime aura -->
  <circle cx="244" cy="246" r="176" fill="#c6f45e" opacity="0.10" />

  <!-- Outer spool flange -->
  <circle cx="242" cy="244" r="184" fill="url(#flangeRing)" />
  <circle cx="242" cy="244" r="182" fill="none" stroke="#ffffff" stroke-opacity="0.26" stroke-width="4" />

  <!-- Rich wound hot-lime filament body -->
  <circle cx="242" cy="244" r="154" fill="url(#filament)" filter="url(#softGlow)" />

  <!-- Concentric filament winding grooves -->
  <circle cx="242" cy="244" r="142" fill="none" stroke="#5f8d0a" stroke-width="3.5" opacity="0.55" />
  <circle cx="242" cy="244" r="127" fill="none" stroke="#5f8d0a" stroke-width="3.5" opacity="0.55" />
  <circle cx="242" cy="244" r="112" fill="none" stroke="#5f8d0a" stroke-width="3.5" opacity="0.55" />
  <circle cx="242" cy="244" r="97" fill="none" stroke="#5f8d0a" stroke-width="3.5" opacity="0.55" />

  <!-- Spool flange spokes creating distinct maker spool windows -->
  <g stroke="url(#flangeRing)" stroke-width="18" stroke-linecap="round" opacity="0.92">
    <line x1="242" y1="66" x2="242" y2="156" />
    <line x1="396" y1="155" x2="318" y2="200" />
    <line x1="396" y1="333" x2="318" y2="288" />
    <line x1="242" y1="422" x2="242" y2="332" />
    <line x1="88" y1="333" x2="166" y2="288" />
    <line x1="88" y1="155" x2="166" y2="200" />
  </g>

  <!-- Live filament strand unwinding toward extruder nozzle -->
  <path
    d="M 389 194 C 424 238, 424 305, 412 368"
    fill="none"
    stroke="#d8ff7a"
    stroke-width="18"
    stroke-linecap="round"
    filter="url(#softGlow)"
  />

  <!-- Brass 3D printer hotend nozzle at bottom-right -->
  <g transform="translate(412, 396)">
    <rect x="-22" y="-22" width="44" height="20" rx="5" fill="url(#nozzleBrass)" stroke="#14161a" stroke-width="3" />
    <polygon points="-17,-2 17,-2 7,22 -7,22" fill="url(#nozzleBrass)" stroke="#14161a" stroke-width="3" stroke-linejoin="round" />
    <circle cx="0" cy="31" r="6" fill="#d8ff7a" />
  </g>

  <!-- Cardboard inner core -->
  <circle cx="242" cy="244" r="82" fill="url(#core)" />
  <circle cx="242" cy="244" r="80" fill="none" stroke="#4f3314" stroke-width="3" opacity="0.45" />

  <!-- Center hub + spindle bore -->
  <circle cx="242" cy="244" r="52" fill="url(#flangeRing)" />
  <circle cx="242" cy="244" r="50" fill="none" stroke="#ffffff" stroke-opacity="0.24" stroke-width="2.5" />
  <circle cx="242" cy="244" r="27" fill="#0b0c0f" />
  <circle cx="242" cy="244" r="26" fill="none" stroke="#c6f45e" stroke-opacity="0.35" stroke-width="2" />
</svg>
`;

async function main() {
  const png512 = path.join(buildDir, 'icon.png');
  const png256 = path.join(buildDir, 'icon-256.png');
  const publicPng64 = path.join(publicDir, 'icon.png');
  const icoPath = path.join(buildDir, 'icon.ico');

  const svgBuf = Buffer.from(svgIcon);
  console.log('Generating multi-resolution Filoteca icons...');

  await sharp(svgBuf).resize(512, 512).png().toFile(png512);
  await sharp(svgBuf).resize(256, 256).png().toFile(png256);
  await sharp(svgBuf).resize(64, 64).png().toFile(publicPng64);

  // Generar un .ico de Windows con resoluciones de 16, 24, 32, 48, 64, 128 y 256 px.
  const icoSizes = [16, 24, 32, 48, 64, 128, 256];
  const pngBuffers = await Promise.all(
    icoSizes.map((size) => sharp(svgBuf).resize(size, size).png().toBuffer()),
  );
  const icoBuf = await pngToIco(pngBuffers);
  fs.writeFileSync(icoPath, icoBuf);

  console.log('Icons generated successfully:');
  console.log(' -', png512);
  console.log(' -', png256);
  console.log(' -', publicPng64);
  console.log(' -', icoPath, `(${icoSizes.join(', ')} px)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
