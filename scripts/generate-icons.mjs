import {readFile, mkdir, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const brandDir = path.join(root, 'assets', 'brand');
const logoSvg = await readFile(path.join(brandDir, 'logo.svg'));
const iconSvg = await readFile(path.join(brandDir, 'icon.svg'));
const androidRes = path.join(root, 'android', 'app', 'src', 'main', 'res');
const iosIconDir = path.join(
  root,
  'ios',
  'FieldVisits',
  'Images.xcassets',
  'AppIcon.appiconset',
);

const androidDensities = [
  ['mdpi', 48],
  ['hdpi', 72],
  ['xhdpi', 96],
  ['xxhdpi', 144],
  ['xxxhdpi', 192],
];

for (const [density, size] of androidDensities) {
  const directory = path.join(androidRes, `mipmap-${density}`);
  await mkdir(directory, {recursive: true});
  const png = await sharp(iconSvg).resize(size, size).png().toBuffer();
  await writeFile(path.join(directory, 'ic_launcher.png'), png);
  await writeFile(path.join(directory, 'ic_launcher_round.png'), png);
}

const foregroundDir = path.join(androidRes, 'drawable-nodpi');
await mkdir(foregroundDir, {recursive: true});
await sharp(logoSvg)
  .resize(288, 288)
  .extend({top: 72, bottom: 72, left: 72, right: 72, background: {r: 0, g: 0, b: 0, alpha: 0}})
  .png()
  .toFile(path.join(foregroundDir, 'ic_launcher_foreground.png'));

const iosSizes = [40, 60, 58, 87, 80, 120, 180, 1024];
await mkdir(iosIconDir, {recursive: true});
for (const size of iosSizes) {
  await sharp(iconSvg)
    .resize(size, size)
    .flatten({background: '#176B58'})
    .png()
    .toFile(path.join(iosIconDir, `AppIcon-${size}.png`));
}

const images = [
  ['AppIcon-40.png', 'iphone', '20x20', '2x'],
  ['AppIcon-60.png', 'iphone', '20x20', '3x'],
  ['AppIcon-58.png', 'iphone', '29x29', '2x'],
  ['AppIcon-87.png', 'iphone', '29x29', '3x'],
  ['AppIcon-80.png', 'iphone', '40x40', '2x'],
  ['AppIcon-120.png', 'iphone', '40x40', '3x'],
  ['AppIcon-120.png', 'iphone', '60x60', '2x'],
  ['AppIcon-180.png', 'iphone', '60x60', '3x'],
  ['AppIcon-1024.png', 'ios-marketing', '1024x1024', '1x'],
].map(([filename, idiom, size, scale]) => ({filename, idiom, size, scale}));

await writeFile(
  path.join(iosIconDir, 'Contents.json'),
  `${JSON.stringify({images, info: {author: 'xcode', version: 1}}, null, 2)}\n`,
);
