import { copyFile } from 'node:fs/promises';
const target = new URL('../public/experiments/magnet-mayhem/', import.meta.url);
for (const [src, dest] of [['dist/phaser.esm.min.js', 'phaser.esm.min.js'], ['LICENSE.md', 'phaser-license.txt']]) {
  await copyFile(new URL('../node_modules/phaser/' + src, import.meta.url), new URL(dest, target));
}
