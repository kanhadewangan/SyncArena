import { Scene } from "./scene.js";

new Phaser.Game({
    type: Phaser.AUTO,
    scene: Scene,
    pixelArt: true,
    backgroundColor: '#329db7',
    scale: { mode: Phaser.Scale.RESIZE }
});
