import Phaser from 'phaser';

/** Réglages du « feel ». Tout est ici pour être ajusté facilement. */
export const PLAYER = {
  maxSpeed: 320,
  groundAccel: 2600,
  groundDrag: 3200,
  airAccel: 1900,
  airDrag: 700,
  jumpVelocity: -780,        // hauteur max ≈ 150 px avec la gravité de montée ci-dessous
  jumpCutFactor: 0.4,    // multiplie la vitesse montante si on relâche le saut tôt
  riseGravityExtra: 650,  // gravité supplémentaire en montée (total ≈ 2050)
  fallGravityExtra: 1700, // gravité supplémentaire en chute (total ≈ 3100) : retombée vive
  coyoteMs: 100,         // saut encore possible juste après avoir quitté un bord
  jumpBufferMs: 120,     // saut mémorisé juste avant l'atterrissage
};

export interface PlayerInput { left: boolean; right: boolean; jumpHeld: boolean; jumpPressed: boolean }

export class Player extends Phaser.Physics.Arcade.Sprite {
  private coyote = 0;
  private buffer = 0;
  private jumping = false;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'player');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.body!.setSize(26, 46).setOffset(3, 2);
    this.setMaxVelocity(PLAYER.maxSpeed, 1300);
  }

  /** Accroché à une corde : plus de gravité ; les contrôles normaux sont suspendus par la scène. */
  setHanging(on: boolean) {
    (this.body as Phaser.Physics.Arcade.Body).setAllowGravity(!on);
    if (on) { this.coyote = this.buffer = 0; this.jumping = false; this.setAcceleration(0, 0); }
  }

  respawn(x: number, y: number) {
    // body.reset() téléporte aussi le corps physique (position, position précédente, vitesse, accélération).
    // Un simple setPosition() dans update() laisse l'ancienne position du corps : le joueur traverse alors le sol.
    (this.body as Phaser.Physics.Arcade.Body).reset(x, y);
    this.coyote = this.buffer = 0;
    this.jumping = false;
  }

  /** À appeler à chaque frame. Retourne true si le joueur vient de sauter. */
  updateControls(dt: number, input: PlayerInput): boolean {
    const body = this.body as Phaser.Physics.Arcade.Body;
    const onGround = body.blocked.down;
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const s = dt / 1000;

    // Mouvement horizontal avec accélération / frottement
    if (dir !== 0) {
      this.setAccelerationX(dir * (onGround ? PLAYER.groundAccel : PLAYER.airAccel));
      this.setFlipX(dir < 0);
      // demi-tour plus vif
      if (Math.sign(body.velocity.x) === -dir) body.velocity.x += dir * PLAYER.groundDrag * s * 0.5;
    } else {
      this.setAccelerationX(0);
      const drag = (onGround ? PLAYER.groundDrag : PLAYER.airDrag) * s;
      const vx = body.velocity.x;
      body.velocity.x = Math.abs(vx) <= drag ? 0 : vx - Math.sign(vx) * drag;
    }

    // Coyote time & input buffering
    this.coyote = onGround ? PLAYER.coyoteMs : Math.max(0, this.coyote - dt);
    this.buffer = input.jumpPressed ? PLAYER.jumpBufferMs : Math.max(0, this.buffer - dt);
    if (onGround) this.jumping = false;

    let jumped = false;
    if (this.buffer > 0 && this.coyote > 0) {
      this.setVelocityY(PLAYER.jumpVelocity);
      this.buffer = this.coyote = 0;
      this.jumping = true;
      jumped = true;
    }

    // Saut variable : relâcher coupe la montée
    if (this.jumping && !input.jumpHeld && body.velocity.y < 0) {
      body.velocity.y *= PLAYER.jumpCutFactor;
      this.jumping = false;
    }

    // Chute plus rapide
    body.setGravityY(body.velocity.y > 0 ? PLAYER.fallGravityExtra : PLAYER.riseGravityExtra);
    return jumped;
  }
}
