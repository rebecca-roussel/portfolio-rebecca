import { isPlatformBrowser } from '@angular/common';
import {
  AfterViewInit,
  Component,
  ElementRef,
  Inject,
  OnDestroy,
  PLATFORM_ID,
  ViewChild,
  signal,
} from '@angular/core';

type ThreeModule = typeof import('three');

interface RotatingElement {
  pivot: import('three').Object3D;
  speed: number;
  axis: import('three').Vector3;
  baseQuaternion: import('three').Quaternion;
}

interface TravelingArc {
  object: import('three').Object3D;
  speed: number;
  phase: number;
}

interface OrbitalNode {
  object: import('three').Group;
  radiusX: number;
  radiusY: number;
  speed: number;
  phase: number;
  zAmplitude: number;
  rotation: import('three').Euler;
}

interface HudPanelMotion {
  group: import('three').Group;
  basePosition: import('three').Vector3;
  phase: number;
}

interface HudScanLine {
  object: import('three').Mesh;
  height: number;
  speed: number;
  phase: number;
}

interface HudProgressBar {
  object: import('three').Mesh;
  startX: number;
  width: number;
  phase: number;
}

interface HudWaveBar {
  object: import('three').Mesh;
  baselineY: number;
  baseHeight: number;
  phase: number;
}

@Component({
  selector: 'app-orbital-scene',
  standalone: true,
  templateUrl: './orbital-scene.html',
  styleUrl: './orbital-scene.scss',
})
export class OrbitalScene implements AfterViewInit, OnDestroy {
  @ViewChild('threeCanvas')
  private canvasRef?: ElementRef<HTMLCanvasElement>;

  @ViewChild('sceneRoot')
  private sceneRootRef?: ElementRef<HTMLDivElement>;

  protected readonly isReady = signal(false);

  private renderer: import('three').WebGLRenderer | null = null;
  private scene: import('three').Scene | null = null;
  private camera: import('three').PerspectiveCamera | null = null;

  private animationFrame: number | null = null;
  private resizeObserver: ResizeObserver | null = null;

  private destroyed = false;

  private rotatingElements: RotatingElement[] = [];
  private travelingArcs: TravelingArc[] = [];
  private orbitalNodes: OrbitalNode[] = [];

  private hologramSphere: import('three').Object3D | null = null;
  private sphereLattice: import('three').Object3D | null = null;
  private dust: import('three').Points | null = null;
  private ticksRing: import('three').Object3D | null = null;

  /* HUD Three.js : panneaux, balayages et micro-animations. */
  private hudPanels: HudPanelMotion[] = [];
  private hudScanLines: HudScanLine[] = [];
  private hudProgressBars: HudProgressBar[] = [];
  private hudWaveBars: HudWaveBar[] = [];

  constructor(
    @Inject(PLATFORM_ID)
    private readonly platformId: object,
  ) {}

  async ngAfterViewInit(): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const canvas = this.canvasRef?.nativeElement;
    const sceneRoot = this.sceneRootRef?.nativeElement;

    if (!canvas || !sceneRoot) {
      return;
    }

    const THREE = await import('three');

    if (this.destroyed) {
      return;
    }

    this.createScene(THREE, canvas);
    this.observeSize(sceneRoot);
    this.startAnimation(THREE);

    this.isReady.set(true);
  }

  private createScene(THREE: ThreeModule, canvas: HTMLCanvasElement): void {
    /* =====================================================
       RENDERER
       ===================================================== */

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.82;

    renderer.setClearColor(0x060708, 1);

    this.renderer = renderer;

    /* =====================================================
       SCENE / CAMERA
       ===================================================== */

    const scene = new THREE.Scene();

    scene.background = new THREE.Color(0x060708);

    scene.fog = new THREE.FogExp2(0x060708, 0.025);

    this.scene = scene;

    const camera = new THREE.PerspectiveCamera(43, 1, 0.1, 100);

    camera.position.set(0.15, 0.25, 12.2);

    camera.lookAt(-0.55, 0.55, 0);

    this.camera = camera;

    /* =====================================================
       LIGHTING
       ===================================================== */

    const ambient = new THREE.AmbientLight(0x332016, 0.48);

    scene.add(ambient);

    const keyLight = new THREE.PointLight(0xc98245, 18, 24, 1.8);

    keyLight.position.set(1.5, 3, 4);

    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0x7c4228, 11, 20, 1.8);

    rimLight.position.set(-4, 1, -2);

    scene.add(rimLight);

    /* =====================================================
       ROOT SYSTEM
       ===================================================== */

    const system = new THREE.Group();

    system.position.set(-2.45, 0.65, 0);

    system.scale.setScalar(1.08);

    scene.add(system);

    this.createArchitecture(THREE, system);

    this.createFloor(THREE, scene);

    this.createCentralBeam(THREE, system);

    this.createSphere(THREE, system);

    this.createRings(THREE, system);

    this.createTicks(THREE, system);

    this.createNodes(THREE, system);

    this.createDust(THREE, scene);

    /*
     * SYSTEM / PROCESS sont désormais eux aussi rendus
     * dans la scène Three.js.
     */
    this.createHudPanels(THREE, scene);
  }

  /* =======================================================
     ARCHITECTURE
     ======================================================= */

  private createArchitecture(THREE: ThreeModule, parent: import('three').Group): void {
    const material = new THREE.MeshStandardMaterial({
      color: 0x130d09,
      emissive: 0x4a260d,
      emissiveIntensity: 0.16,
      roughness: 0.83,
      metalness: 0.26,
    });

    const edgeMaterial = new THREE.LineBasicMaterial({
      color: 0x7c471b,
      transparent: true,
      opacity: 0.17,
    });

    const towers = [
      [-5.3, 5.8, -3.2, 0.9, 1.1],
      [-4.15, 8.2, -4.3, 1.05, 1.05],
      [-3.05, 4.9, -2.3, 0.85, 1.15],
      [-1.95, 7.5, -5.1, 0.72, 0.82],

      [2.35, 6.1, -4.8, 0.85, 1.1],
      [3.4, 8.4, -3.6, 1.05, 1.25],
      [4.65, 5.25, -2.6, 0.9, 1],
      [5.65, 7.35, -4.9, 1.1, 1.1],
    ] as const;

    for (const [x, height, z, width, depth] of towers) {
      const geometry = new THREE.BoxGeometry(width, height, depth);

      const tower = new THREE.Mesh(geometry, material);

      tower.position.set(x, -2.8 + height / 2, z);

      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geometry), edgeMaterial);

      tower.add(edges);
      parent.add(tower);
    }
  }

  /* =======================================================
     FLOOR
     ======================================================= */

  private createFloor(THREE: ThreeModule, scene: import('three').Scene): void {
    /*
     * On ne recrée PAS de grand PlaneGeometry noir.
     * Le fond de scène fait déjà le travail.
     */

    const grid = new THREE.GridHelper(30, 42, 0x70411f, 0x24170e);

    grid.position.set(0, -2.82, -1.8);

    grid.material.transparent = true;
    grid.material.opacity = 0.16;
    grid.material.depthWrite = false;

    scene.add(grid);

    /*
     * Position mondiale approximative du faisceau :
     * system.x (-2.45) + beam.x (0.95) = -1.50
     */
    const beamWorldX = -1.50;

    const reflectionTexture = this.createReflectionTexture(THREE);

    const reflection = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 12),
      new THREE.MeshBasicMaterial({
        map: reflectionTexture,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        }),
    );

    reflection.rotation.x = -Math.PI / 2;

    reflection.position.set(beamWorldX, -2.79, 2.1);

    scene.add(reflection);

    /*
     * Petit impact au pied du faisceau.
     */
    const impactTexture = this.createGlowTexture(THREE);

    const impact = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: impactTexture,
        color: 0xc98b50,
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );

    impact.position.set(beamWorldX, -2.68, -0.2);

    impact.scale.set(1.25, 0.42, 1);

    scene.add(impact);

    /*
     * Quelques lignes de sol seulement,
     * beaucoup plus discrètes.
     */
    const depths = [
      [-0.8, 0.14],
      [0.25, 0.1],
      [1.4, 0.07],
      [2.8, 0.045],
    ] as const;

    depths.forEach(([z, opacity]) => {
      const line = new THREE.Mesh(
        new THREE.PlaneGeometry(17, 0.012),
        new THREE.MeshBasicMaterial({
          color: 0xa86c3d,
          transparent: true,
          opacity,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );

      line.rotation.x = -Math.PI / 2;

      line.position.set(0, -2.78, z);

      scene.add(line);
    });
  }

  private createBeamTexture(THREE: ThreeModule): import('three').CanvasTexture {
    const canvas = document.createElement('canvas');

    canvas.width = 256;
    canvas.height = 1024;

    const context = canvas.getContext('2d');

    if (context) {
      context.clearRect(0, 0, canvas.width, canvas.height);

      /*
       * Halo horizontal :
       * transparent → cuivre → champagne → cuivre → transparent
       */
 const horizontal = context.createLinearGradient(
  0,
  0,
  canvas.width,
  0,
);

horizontal.addColorStop(0, 'rgba(120,65,28,0)');
horizontal.addColorStop(0.34, 'rgba(145,81,36,0.09)');

horizontal.addColorStop(0.46, 'rgba(190,116,54,0.42)');
horizontal.addColorStop(0.495, 'rgba(225,168,92,0.92)');
horizontal.addColorStop(0.505, 'rgba(225,168,92,0.92)');
horizontal.addColorStop(0.54, 'rgba(190,116,54,0.42)');

horizontal.addColorStop(0.66, 'rgba(145,81,36,0.09)');
horizontal.addColorStop(1, 'rgba(120,65,28,0)');

context.fillStyle = horizontal;

context.fillRect(
  0,
  0,
  canvas.width,
  canvas.height,
);

      /*
       * Disparition progressive en haut et en bas.
       */
      context.globalCompositeOperation = 'destination-in';

      const vertical = context.createLinearGradient(0, 0, 0, canvas.height);

      vertical.addColorStop(0, 'rgba(255,255,255,0)');

      vertical.addColorStop(0.09, 'rgba(255,255,255,0.65)');

      vertical.addColorStop(0.22, 'rgba(255,255,255,1)');

      vertical.addColorStop(0.82, 'rgba(255,255,255,1)');

      vertical.addColorStop(1, 'rgba(255,255,255,0)');

      context.fillStyle = vertical;

      context.fillRect(0, 0, canvas.width, canvas.height);

      context.globalCompositeOperation = 'source-over';
    }

    const texture = new THREE.CanvasTexture(canvas);

    texture.colorSpace = THREE.SRGBColorSpace;

    texture.minFilter = THREE.LinearFilter;

    texture.magFilter = THREE.LinearFilter;

    return texture;
  }

  private createReflectionTexture(THREE: ThreeModule): import('three').CanvasTexture {
    const canvas = document.createElement('canvas');

    canvas.width = 512;
    canvas.height = 1024;

    const context = canvas.getContext('2d');

    if (context) {
      context.clearRect(0, 0, canvas.width, canvas.height);

      const horizontal = context.createLinearGradient(0, 0, canvas.width, 0);

      horizontal.addColorStop(0, 'rgba(115,59,25,0)');

      horizontal.addColorStop(0.34, 'rgba(145,78,34,0.025)');

      horizontal.addColorStop(0.44, 'rgba(190,124,66,0.11)');

      horizontal.addColorStop(0.49, 'rgba(229,178,116,0.52)');

      horizontal.addColorStop(0.5, 'rgba(244,207,155,0.82)');

      horizontal.addColorStop(0.51, 'rgba(229,178,116,0.52)');

      horizontal.addColorStop(0.56, 'rgba(190,124,66,0.11)');

      horizontal.addColorStop(0.66, 'rgba(145,78,34,0.025)');

      horizontal.addColorStop(1, 'rgba(115,59,25,0)');

      context.fillStyle = horizontal;

      context.fillRect(0, 0, canvas.width, canvas.height);

      /*
       * Forte lumière près du point d'impact,
       * puis disparition vers l'avant du sol.
       */
      context.globalCompositeOperation = 'destination-in';

      const depth = context.createLinearGradient(0, 0, 0, canvas.height);

      depth.addColorStop(0, 'rgba(255,255,255,0)');

      depth.addColorStop(0.18, 'rgba(255,255,255,0.2)');

      depth.addColorStop(0.34, 'rgba(255,255,255,1)');

      depth.addColorStop(0.48, 'rgba(255,255,255,0.68)');

      depth.addColorStop(0.72, 'rgba(255,255,255,0.16)');

      depth.addColorStop(1, 'rgba(255,255,255,0)');

      context.fillStyle = depth;

      context.fillRect(0, 0, canvas.width, canvas.height);

      context.globalCompositeOperation = 'source-over';
    }

    const texture = new THREE.CanvasTexture(canvas);

    texture.colorSpace = THREE.SRGBColorSpace;

    texture.minFilter = THREE.LinearFilter;

    texture.magFilter = THREE.LinearFilter;

    return texture;
  }

  /* =======================================================
     CENTRAL BEAM
     ======================================================= */

  private createCentralBeam(THREE: ThreeModule, parent: import('three').Group): void {
    const beamGroup = new THREE.Group();

    /*
     * Le groupe système est lui-même décalé.
     * Ce placement met la colonne légèrement
     * à droite du globe.
     */
    beamGroup.position.set(0.95, 1.15, -0.65);

    const texture = this.createBeamTexture(THREE);

    /*
     * Halo principal.
     */
    const beam = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 15),
      new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );

    beamGroup.add(beam);

    /*
     * Une seconde surface perpendiculaire
     * donne un peu de volume à la lumière.
     */
    const depthBeam = new THREE.Mesh(
      new THREE.PlaneGeometry(0.55, 15),
      new THREE.MeshBasicMaterial({
        map: texture.clone(),
        transparent: true,
        opacity: 0.36,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );

    depthBeam.rotation.y = Math.PI / 2;

    beamGroup.add(depthBeam);

    /*
     * Lumière ponctuelle au centre.
     */
    const centralLight = new THREE.PointLight(0xc88a4f, 8, 7, 2);

    centralLight.position.set(0, -0.3, 1);

    beamGroup.add(centralLight);

    /*
     * Lumière basse pour créer l'impact
     * visuel au niveau du sol.
     */
    const floorLight = new THREE.PointLight(0xd39a59, 11, 6, 2);

    floorLight.position.set(0, -3.8, 1);

    beamGroup.add(floorLight);

    /*
     * Micro-particules autour de la colonne.
     */
    const positions: number[] = [];

    for (let i = 0; i < 260; i++) {
      positions.push(
        (Math.random() - 0.5) * 1.4,
        Math.random() * 12 - 4.5,
        (Math.random() - 0.5) * 1.2,
      );
    }

    const geometry = new THREE.BufferGeometry();

    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));

    const particles = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({
        color: 0xd19a61,
        size: 0.018,
        transparent: true,
        opacity: 0.38,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );

    beamGroup.add(particles);

    parent.add(beamGroup);
  }

  /* =======================================================
     HOLOGRAM SPHERE
     ======================================================= */

  private createSphere(THREE: ThreeModule, parent: import('three').Group): void {
    const sphereGroup = new THREE.Group();

    sphereGroup.position.y = 0.05;

    /* =====================================================
     DARK CORE
     ===================================================== */

    const core = new THREE.Mesh(
      new THREE.SphereGeometry(1.02, 48, 48),
      new THREE.MeshStandardMaterial({
        color: 0x050505,
        emissive: 0x2a160b,
        emissiveIntensity: 0.12,
        roughness: 0.88,
        metalness: 0.36,
      }),
    );

    sphereGroup.add(core);

    /* =====================================================
     SUBTLE INNER GLOW
     ===================================================== */

    const innerGlow = new THREE.Mesh(
      new THREE.SphereGeometry(1.045, 40, 40),
      new THREE.MeshBasicMaterial({
        color: 0x9a5d2b,
        transparent: true,
        opacity: 0.055,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );

    sphereGroup.add(innerGlow);

    /* =====================================================
     MAIN HOLOGRAPHIC WIREFRAME
     ===================================================== */

    const wire = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.13, 3),
      new THREE.MeshBasicMaterial({
        color: 0xc48b51,
        wireframe: true,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );

    sphereGroup.add(wire);

    this.hologramSphere = wire;

    /* =====================================================
     SECONDARY LATTICE
     ===================================================== */

    const lattice = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.18, 2),
      new THREE.MeshBasicMaterial({
        color: 0x80502e,
        wireframe: true,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      }),
    );

    lattice.rotation.set(0.5, 0.35, 0.15);

    sphereGroup.add(lattice);

    this.sphereLattice = lattice;

    /* =====================================================
     ORBITAL SURFACE POINTS
     ===================================================== */

    const points: number[] = [];

    for (let i = 0; i < 115; i++) {
      const theta = Math.random() * Math.PI * 2;

      const phi = Math.acos(2 * Math.random() - 1);

      const radius = 1.17 + Math.random() * 0.035;

      points.push(
        radius * Math.sin(phi) * Math.cos(theta),

        radius * Math.cos(phi),

        radius * Math.sin(phi) * Math.sin(theta),
      );
    }

    const pointsGeometry = new THREE.BufferGeometry();

    pointsGeometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));

    const pointCloud = new THREE.Points(
      pointsGeometry,
      new THREE.PointsMaterial({
        color: 0xd8a66e,
        size: 0.027,
        transparent: true,
        opacity: 0.58,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );

    sphereGroup.add(pointCloud);

    /* =====================================================
     GOLDEN EQUATOR
     ===================================================== */

    const equator = new THREE.Mesh(
      new THREE.TorusGeometry(1.22, 0.009, 4, 160),
      new THREE.MeshBasicMaterial({
        color: 0xd7a269,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );

    equator.rotation.x = Math.PI / 2;

    sphereGroup.add(equator);

    parent.add(sphereGroup);
  }

  /* =======================================================
     ORBITAL RINGS
     ======================================================= */

  private createRings(THREE: ThreeModule, parent: import('three').Group): void {
    /*
     * Cercles HUD concentriques.
     * Ils restent presque fixes : ce ne sont pas eux qui doivent donner
     * l'impression d'une aiguille d'horloge.
     */
    const configurations = [
      [1.48, 0.03, 0.08, 0.22],
      [1.68, -0.06, 0.04, 0.17],
      [1.9, 0.09, -0.05, 0.2],
      [2.12, -0.12, 0.08, 0.16],
      [2.36, 0.16, -0.07, 0.22],
      [2.62, -0.18, 0.12, 0.15],
      [2.88, 0.12, -0.13, 0.19],
      [3.14, -0.16, 0.08, 0.14],
      [3.42, 0.2, 0.13, 0.17],
      [3.72, -0.22, -0.1, 0.13],
      [4.02, 0.14, 0.16, 0.12],
    ] as const;

    configurations.forEach(([radius, rotationX, rotationY, opacity], index) => {
      const ring = this.createLineRing(THREE, radius, opacity);

      ring.rotation.set(rotationX, rotationY, index * 0.045);

      parent.add(ring);
    });

    /*
     * Grandes orbites atomiques.
     * Chaque ligne est placée dans un pivot exactement centré sur le globe.
     * On anime ensuite le pivot avec un quaternion autour d'un axe 3D :
     * l'orbite passe donc devant, sur le côté puis derrière le noyau.
     */
    const orbitalTilts = [
      [2.75, 1.08, 0.15, 0.0, 0.22, 0.52],
      [3.05, -0.92, 0.48, 0.38, -0.18, 0.585],
      [3.42, 0.7, -0.68, 0.76, 0.16, 0.65],
      [3.72, -0.58, -0.28, 1.14, -0.13, 0.715],
      [4.05, 0.42, 0.7, 1.52, 0.11, 0.78],
    ] as const;

    const orbitalAxes = [
      new THREE.Vector3(1, 0.18, 0.28).normalize(),
      new THREE.Vector3(-0.28, 1, 0.2).normalize(),
      new THREE.Vector3(0.5, 0.38, 1).normalize(),
      new THREE.Vector3(-0.7, 0.82, 0.3).normalize(),
      new THREE.Vector3(0.38, -0.42, 1).normalize(),
    ];

    orbitalTilts.forEach(([radius, x, y, z, speed, scaleY], index) => {
      const pivot = new THREE.Group();

      pivot.rotation.set(x, y, z);

      const orbit = this.createLineRing(THREE, radius, 0.21);

      orbit.scale.y = scaleY;

      pivot.add(orbit);
      parent.add(pivot);

      this.rotatingElements.push({
        pivot,
        speed,
        axis: orbitalAxes[index],
        baseQuaternion: pivot.quaternion.clone(),
      });
    });

    /*
     * Arcs lumineux : eux aussi suivent des pivots 3D atomiques.
     */
    this.createArc(THREE, parent, 2.25, Math.PI * 0.52, 0.04, -0.05, 0.25, 0.42);
    this.createArc(THREE, parent, 2.65, Math.PI * 0.42, -0.08, 0.1, 1.4, -0.34);
    this.createArc(THREE, parent, 3.02, Math.PI * 0.7, 0.08, -0.08, 2.75, 0.29);
    this.createArc(THREE, parent, 3.42, Math.PI * 0.48, -0.1, 0.15, 4.1, -0.25);
    this.createArc(THREE, parent, 3.83, Math.PI * 0.62, 0.12, -0.12, 5.1, 0.22);
    this.createArc(THREE, parent, 4.18, Math.PI * 0.33, -0.06, 0.08, 0.8, -0.19);
  }

  private createArc(
    THREE: ThreeModule,
    parent: import('three').Group,
    radius: number,
    arcLength: number,
    rotationX: number,
    rotationY: number,
    phase: number,
    travelSpeed: number,
  ): void {
    /*
     * Le pivot définit le PLAN orbital invisible autour du globe.
     * Il peut précesser lentement dans l'espace 3D.
     */
    const pivot = new THREE.Group();

    pivot.rotation.set(rotationX, rotationY, 0);

    const geometry = new THREE.TorusGeometry(radius, 0.022, 6, 140, arcLength);

    const material = new THREE.MeshBasicMaterial({
      color: 0xd5a166,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    /*
     * L'arc n'est qu'un SEGMENT visible de l'anneau invisible.
     * Sa rotation locale en Z le fait avancer le long de cet anneau.
     */
    const arc = new THREE.Mesh(geometry, material);

    arc.rotation.z = phase;

    pivot.add(arc);
    parent.add(pivot);

    /*
     * Précession lente du plan orbital : elle conserve l'effet atome 3D
     * sans remplacer le déplacement du segment sur son orbite.
     */
    const axis = new THREE.Vector3(
      0.34 + Math.abs(rotationY) * 0.35,
      0.82,
      0.2 + Math.abs(rotationX) * 0.3,
    ).normalize();

    this.rotatingElements.push({
      pivot,
      speed: travelSpeed * 0.12,
      axis,
      baseQuaternion: pivot.quaternion.clone(),
    });

    this.travelingArcs.push({
      object: arc,
      speed: travelSpeed,
      phase,
    });
  }

  private createLineRing(
    THREE: ThreeModule,
    radius: number,
    opacity: number,
  ): import('three').LineLoop {
    const points: import('three').Vector3[] = [];

    const segments = 220;

    for (let i = 0; i < segments; i++) {
      const angle = (i / segments) * Math.PI * 2;

      points.push(new THREE.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, 0));
    }

    const geometry = new THREE.BufferGeometry().setFromPoints(points);

    const material = new THREE.LineBasicMaterial({
      color: 0xc27a25,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    return new THREE.LineLoop(geometry, material);
  }

  /* =======================================================
     TICKS
     ======================================================= */

  private createTicks(THREE: ThreeModule, parent: import('three').Group): void {
    const positions: number[] = [];

    const radius = 3.55;

    for (let i = 0; i < 64; i++) {
      const angle = (i / 64) * Math.PI * 2;

      const inner = i % 4 === 0 ? radius - 0.14 : radius - 0.08;

      positions.push(
        Math.cos(angle) * inner,
        Math.sin(angle) * inner,
        0,

        Math.cos(angle) * radius,
        Math.sin(angle) * radius,
        0,
      );
    }

    const geometry = new THREE.BufferGeometry();

    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));

    const ticks = new THREE.LineSegments(
      geometry,
      new THREE.LineBasicMaterial({
        color: 0xd58a2f,
        transparent: true,
        opacity: 0.42,
      }),
    );

    ticks.rotation.z = 0.25;

    parent.add(ticks);

    this.ticksRing = ticks;
  }

  /* =======================================================
     ORBITAL NODES
     ======================================================= */

  private createNodes(THREE: ThreeModule, parent: import('three').Group): void {
    const glowTexture = this.createGlowTexture(THREE);

    const configurations = [
      [3.2, 2.45, 0.28, 0.32, 0],
      [3.65, 2.15, -0.21, 2.25, 0.5],
      [2.75, 3.1, 0.39, 4.1, -0.45],
    ] as const;

    configurations.forEach(([radiusX, radiusY, speed, phase, tilt]) => {
      const node = new THREE.Group();

      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 18, 18),
        new THREE.MeshBasicMaterial({
          color: 0xffd388,
        }),
      );

      node.add(core);

      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTexture,
          color: 0xffad42,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );

      sprite.scale.set(0.82, 0.82, 1);

      node.add(sprite);

      const light = new THREE.PointLight(0xffad42, 10, 3.5, 2);

      node.add(light);

      parent.add(node);

      this.orbitalNodes.push({
        object: node,
        radiusX,
        radiusY,
        speed,
        phase,
        zAmplitude: 0.58,
        rotation: new THREE.Euler(tilt, tilt * 0.4, tilt * -0.5),
      });
    });
  }

  private createGlowTexture(THREE: ThreeModule): import('three').CanvasTexture {
    const canvas = document.createElement('canvas');

    canvas.width = 128;
    canvas.height = 128;

    const context = canvas.getContext('2d');

    if (context) {
      const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);

      gradient.addColorStop(0, 'rgba(255,240,205,1)');

      gradient.addColorStop(0.15, 'rgba(255,181,79,0.95)');

      gradient.addColorStop(0.42, 'rgba(205,105,24,0.36)');

      gradient.addColorStop(1, 'rgba(0,0,0,0)');

      context.fillStyle = gradient;

      context.fillRect(0, 0, 128, 128);
    }

    return new THREE.CanvasTexture(canvas);
  }


  /* =======================================================
     FUTURISTIC HUD — SYSTEM / PROCESS
     ======================================================= */

  /**
   * Crée les deux panneaux holographiques du Hero.
   *
   * Contrairement aux anciens panneaux HTML, ils font maintenant
   * partie de la scène : cadre, scanline, barres et waveform
   * peuvent donc être réellement animés.
   */
  private createHudPanels(
    THREE: ThreeModule,
    scene: import('three').Scene,
  ): void {
    const systemPanel = this.createSystemHudPanel(THREE);
    const processPanel = this.createProcessHudPanel(THREE);

    /*
     * Positionnés dans l'espace monde et non dans le groupe du globe :
     * ils restent dans la colonne droite pendant que l'orbit évolue.
     */
    systemPanel.position.set(3.55, 2.15, 2.15);
    processPanel.position.set(3.68, -1.28, 2.2);

    scene.add(systemPanel, processPanel);

    this.hudPanels.push(
      {
        group: systemPanel,
        basePosition: systemPanel.position.clone(),
        phase: 0.2,
      },
      {
        group: processPanel,
        basePosition: processPanel.position.clone(),
        phase: 1.7,
      },
    );
  }

  /**
   * Panneau principal SYSTEM / RR.26.
   */
  private createSystemHudPanel(
    THREE: ThreeModule,
  ): import('three').Group {
    const width = 4.1;
    const height = 3.65;

    const group = this.createHudPanelShell(
      THREE,
      width,
      height,
      'system',
    );

    const rows = [
      { y: 0.73, width: 1.2, phase: 0.0 },
      { y: 0.12, width: 1.02, phase: 0.9 },
      { y: -0.49, width: 0.88, phase: 1.8 },
      { y: -1.1, width: 0.98, phase: 2.7 },
    ];

    rows.forEach(({ y, width: barWidth, phase }) => {
      const bar = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 0.022),
        new THREE.MeshBasicMaterial({
          color: 0xe1a85c,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          depthTest: false,
        }),
      );

      const startX = 0.72;

      bar.scale.x = barWidth;
      bar.position.set(
        startX + barWidth / 2,
        y,
        0.045,
      );

      bar.renderOrder = 45;
      group.add(bar);

      this.hudProgressBars.push({
        object: bar,
        startX,
        width: barWidth,
        phase,
      });

      const dot = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.createGlowTexture(THREE),
          color: 0xffc878,
          transparent: true,
          opacity: 0.7,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          depthTest: false,
        }),
      );

      dot.position.set(
        startX + barWidth,
        y,
        0.06,
      );
      dot.scale.set(0.15, 0.15, 1);
      dot.renderOrder = 46;

      group.add(dot);
    });

    return group;
  }

  /**
   * Panneau secondaire PROCESS.
   */
  private createProcessHudPanel(
    THREE: ThreeModule,
  ): import('three').Group {
    const width = 4.1;
    const height = 1.95;

    const group = this.createHudPanelShell(
      THREE,
      width,
      height,
      'process',
    );

    const heights = [
      0.24,
      0.42,
      0.66,
      0.88,
      0.5,
      0.76,
      1.02,
      0.7,
      0.48,
      0.3,
      0.2,
    ];

    const startX = 0.78;
    const baselineY = -0.52;

    heights.forEach((heightValue, index) => {
      const bar = new THREE.Mesh(
        new THREE.PlaneGeometry(0.045, 1),
        new THREE.MeshBasicMaterial({
          color: index % 3 === 0 ? 0xffd28a : 0xd89c4e,
          transparent: true,
          opacity: 0.82,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          depthTest: false,
        }),
      );

      const height = heightValue * 0.72;

      bar.scale.y = height;
      bar.position.set(
        startX + index * 0.105,
        baselineY + height / 2,
        0.05,
      );

      bar.renderOrder = 46;
      group.add(bar);

      this.hudWaveBars.push({
        object: bar,
        baselineY,
        baseHeight: height,
        phase: index * 0.56,
      });
    });

    return group;
  }

  /**
   * Coquille commune aux panneaux :
   * fond, texture typographique, cadre, coins et scanline.
   */
  private createHudPanelShell(
    THREE: ThreeModule,
    width: number,
    height: number,
    kind: 'system' | 'process',
  ): import('three').Group {
    const group = new THREE.Group();

    /*
     * Une micro-inclinaison suffit à casser l'effet "div HTML"
     * sans sacrifier la lisibilité.
     */
    group.rotation.set(
      kind === 'system' ? -0.012 : 0.01,
      kind === 'system' ? -0.035 : -0.025,
      0,
    );

    const background = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({
        color: 0x07090c,
        transparent: true,
        opacity: kind === 'system' ? 0.89 : 0.86,
        depthWrite: false,
        depthTest: false,
      }),
    );

    background.renderOrder = 40;
    group.add(background);

    const texture = this.createHudCanvasTexture(
      THREE,
      kind,
    );

    const typography = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: 1,
        depthWrite: false,
        depthTest: false,
      }),
    );

    typography.position.z = 0.025;
    typography.renderOrder = 43;
    group.add(typography);

    const borderPoints = [
      new THREE.Vector3(-width / 2, -height / 2, 0.035),
      new THREE.Vector3(width / 2, -height / 2, 0.035),
      new THREE.Vector3(width / 2, height / 2, 0.035),
      new THREE.Vector3(-width / 2, height / 2, 0.035),
      new THREE.Vector3(-width / 2, -height / 2, 0.035),
    ];

    const border = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(borderPoints),
      new THREE.LineBasicMaterial({
        color: 0xb77a32,
        transparent: true,
        opacity: 0.54,
        blending: THREE.AdditiveBlending,
        depthTest: false,
      }),
    );

    border.renderOrder = 44;
    group.add(border);

    this.addHudCornerBrackets(
      THREE,
      group,
      width,
      height,
    );

    const scan = new THREE.Mesh(
      new THREE.PlaneGeometry(width - 0.22, 0.022),
      new THREE.MeshBasicMaterial({
        color: 0xe0a35b,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
      }),
    );

    scan.position.set(
      0,
      height / 2 - 0.2,
      0.055,
    );
    scan.renderOrder = 47;

    group.add(scan);

    this.hudScanLines.push({
      object: scan,
      height,
      speed: kind === 'system' ? 0.46 : 0.62,
      phase: kind === 'system' ? 0 : 1.1,
    });

    return group;
  }

  /**
   * Texture haute définition pour conserver un texte net.
   */
  private createHudCanvasTexture(
    THREE: ThreeModule,
    kind: 'system' | 'process',
  ): import('three').CanvasTexture {
    const canvas = document.createElement('canvas');

    canvas.width = 1536;
    canvas.height = kind === 'system' ? 1368 : 732;

    const context = canvas.getContext('2d');

    if (context) {
      context.clearRect(
        0,
        0,
        canvas.width,
        canvas.height,
      );

      const gold = '#d6a052';
      const goldSoft = 'rgba(214,160,82,0.68)';
      const ivory = 'rgba(242,237,228,0.9)';
      const muted = 'rgba(226,219,207,0.64)';
      const line = 'rgba(214,160,82,0.22)';

      context.textBaseline = 'middle';

      if (kind === 'system') {
        context.font = "600 42px 'Courier New', monospace";
        context.fillStyle = muted;
        context.fillText('SYSTEM / RR.26', 92, 118);

        context.font = "600 34px 'Courier New', monospace";
        context.fillStyle = gold;
        context.fillText('● ONLINE', 1160, 118);

        const rows = [
          ['01', 'CONCEIVE'],
          ['02', 'BUILD'],
          ['03', 'SECURE'],
          ['04', 'DELIVER'],
        ];

        rows.forEach(([number, label], index) => {
          const y = 340 + index * 228;

          context.font = "500 38px 'Courier New', monospace";
          context.fillStyle = gold;
          context.fillText(number, 92, y);

          context.font = '500 39px Arial, sans-serif';
          context.fillStyle = ivory;
          context.fillText(label, 255, y);

          context.strokeStyle = line;
          context.lineWidth = 2;
          context.beginPath();
          context.moveTo(1000, y);
          context.lineTo(1430, y);
          context.stroke();
        });

        context.strokeStyle = line;
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(92, 1165);
        context.lineTo(1440, 1165);
        context.stroke();

        context.font = "600 31px 'Courier New', monospace";
        context.fillStyle = goldSoft;
        context.fillText('ANALYZE', 92, 1265);
        context.fillText('TEST', 650, 1265);
        context.fillText('DEPLOY', 1180, 1265);
      } else {
        context.font = "600 40px 'Courier New', monospace";
        context.fillStyle = gold;
        context.fillText('// PROCESS', 76, 92);

        context.font = "600 34px 'Courier New', monospace";
        context.fillStyle = goldSoft;
        context.fillText('→', 1400, 92);

        const items = [
          'Analyser les besoins',
          'Conception & architecture',
          'Développement & tests',
          'Sécurisation & optimisation',
          'Déploiement & suivi',
        ];

        context.font = '400 31px Arial, sans-serif';
        context.fillStyle = muted;

        items.forEach((label, index) => {
          context.fillText(
            label,
            76,
            220 + index * 76,
          );
        });

        context.strokeStyle = line;
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(76, 650);
        context.lineTo(1440, 650);
        context.stroke();
      }
    }

    const texture = new THREE.CanvasTexture(canvas);

    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;

    return texture;
  }

  /**
   * Coins lumineux façon interface tactique / holographique.
   */
  private addHudCornerBrackets(
    THREE: ThreeModule,
    parent: import('three').Group,
    width: number,
    height: number,
  ): void {
    const material = new THREE.LineBasicMaterial({
      color: 0xe0a35a,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthTest: false,
    });

    const length = 0.22;
    const inset = 0.02;
    const z = 0.06;

    const corners = [
      [-width / 2 + inset, height / 2 - inset, 1, -1],
      [width / 2 - inset, height / 2 - inset, -1, -1],
      [-width / 2 + inset, -height / 2 + inset, 1, 1],
      [width / 2 - inset, -height / 2 + inset, -1, 1],
    ] as const;

    corners.forEach(([x, y, directionX, directionY]) => {
      const geometry =
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(
            x + directionX * length,
            y,
            z,
          ),
          new THREE.Vector3(
            x,
            y,
            z,
          ),
          new THREE.Vector3(
            x,
            y + directionY * length,
            z,
          ),
        ]);

      const corner = new THREE.Line(
        geometry,
        material.clone(),
      );

      corner.renderOrder = 48;
      parent.add(corner);
    });
  }

  /* =======================================================
     DUST
     ======================================================= */

  private createDust(THREE: ThreeModule, scene: import('three').Scene): void {
    const points: number[] = [];

    for (let i = 0; i < 440; i++) {
      points.push((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 10, -Math.random() * 12 + 3);
    }

    const geometry = new THREE.BufferGeometry();

    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));

    const dust = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({
        color: 0xb97931,
        size: 0.016,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      }),
    );

    scene.add(dust);

    this.dust = dust;
  }

  /* =======================================================
     ANIMATION
     ======================================================= */

  private startAnimation(THREE: ThreeModule): void {
    const renderer = this.renderer;
    const scene = this.scene;
    const camera = this.camera;

    if (!renderer || !scene || !camera) {
      return;
    }

    const clock = new THREE.Clock();

    const temporaryPosition = new THREE.Vector3();
    const orbitalQuaternion = new THREE.Quaternion();

    const animate = (): void => {
      if (this.destroyed) {
        return;
      }

      const elapsed = clock.getElapsedTime();

      /*
       * Mouvement atomique : chaque pivot reste centré sur le globe,
       * mais son plan orbital tourne dans l'espace 3D autour d'un axe
       * qui traverse le noyau. Aucun += cumulatif, aucune rotation
       * façon aiguille d'horloge.
       */
      this.rotatingElements.forEach(({ pivot, speed, axis, baseQuaternion }) => {
        orbitalQuaternion.setFromAxisAngle(axis, elapsed * speed);

        pivot.quaternion.copy(orbitalQuaternion).multiply(baseQuaternion);
      });

      /*
       * Les arcs lumineux avancent SUR leurs anneaux invisibles.
       * Ici on ne déplace pas le plan orbital : on fait progresser le
       * segment à l'intérieur de ce plan, exactement comme un électron
       * qui suivrait sa trajectoire autour du noyau.
       */
      this.travelingArcs.forEach(({ object, speed, phase }) => {
        object.rotation.z = phase + elapsed * speed;
      });

      /*
       * Les graduations extérieures peuvent, elles, tourner très lentement
       * dans leur propre plan : c'est un détail HUD, pas une orbite atomique.
       */
      if (this.ticksRing) {
        this.ticksRing.rotation.z = 0.25 - elapsed * 0.025;
      }

      this.orbitalNodes.forEach((node) => {
        const angle = elapsed * node.speed + node.phase;

        temporaryPosition.set(
          Math.cos(angle) * node.radiusX,

          Math.sin(angle) * node.radiusY,

          Math.sin(angle * 0.73) * node.zAmplitude,
        );

        temporaryPosition.applyEuler(node.rotation);

        node.object.position.copy(temporaryPosition);

        const pulse = 1 + Math.sin(elapsed * 2.3 + node.phase) * 0.09;

        node.object.scale.setScalar(pulse);
      });

      if (this.hologramSphere) {
        this.hologramSphere.rotation.y = elapsed * 0.16;

        this.hologramSphere.rotation.x = Math.sin(elapsed * 0.17) * 0.09;
      }

      if (this.sphereLattice) {
        this.sphereLattice.rotation.y = -elapsed * 0.11;

        this.sphereLattice.rotation.z = Math.sin(elapsed * 0.14) * 0.11;
      }

      if (this.dust) {
        this.dust.rotation.y = elapsed * 0.006;
      }

      /* =====================================================
         HUD ANIMATION
         ===================================================== */

      /*
       * Micro-flottement des panneaux.
       */
      this.hudPanels.forEach(({ group, basePosition, phase }, index) => {
        group.position.set(
          basePosition.x + Math.sin(elapsed * 0.18 + phase) * 0.035,
          basePosition.y + Math.sin(elapsed * 0.24 + phase) * 0.045,
          basePosition.z,
        );

        group.rotation.z =
          Math.sin(elapsed * 0.16 + phase + index) * 0.004;
      });

      /*
       * Balayage lumineux vertical.
       */
      this.hudScanLines.forEach(({ object, height, speed, phase }) => {
        const progress =
          ((elapsed * speed + phase) % 1 + 1) % 1;

        object.position.y =
          height / 2 -
          0.18 -
          progress * (height - 0.36);

        const material =
          object.material as import('three').MeshBasicMaterial;

        material.opacity =
          0.08 +
          Math.sin(progress * Math.PI) * 0.14;
      });

      /*
       * Respiration des barres SYSTEM.
       */
      this.hudProgressBars.forEach(({ object, startX, width, phase }) => {
        const pulse =
          0.86 +
          Math.sin(elapsed * 0.9 + phase) * 0.08;

        const currentWidth = width * pulse;

        object.scale.x = currentWidth;
        object.position.x =
          startX + currentWidth / 2;
      });

      /*
       * Waveform PROCESS.
       */
      this.hudWaveBars.forEach(
        ({ object, baselineY, baseHeight, phase }) => {
          const modulation =
            0.72 +
            Math.sin(elapsed * 2.2 + phase) * 0.24 +
            Math.sin(elapsed * 0.75 + phase * 0.5) * 0.08;

          const height =
            Math.max(0.08, baseHeight * modulation);

          object.scale.y = height;
          object.position.y =
            baselineY + height / 2;
        },
      );

      renderer.render(scene, camera);

      this.animationFrame = requestAnimationFrame(animate);
    };

    animate();
  }

  /* =======================================================
     RESPONSIVE
     ======================================================= */

  private observeSize(container: HTMLDivElement): void {
    this.resizeObserver = new ResizeObserver(() => {
      this.resizeRenderer(container);
    });

    this.resizeObserver.observe(container);

    this.resizeRenderer(container);
  }

  private resizeRenderer(container: HTMLDivElement): void {
    const renderer = this.renderer;
    const camera = this.camera;

    if (!renderer || !camera) {
      return;
    }

    const rect = container.getBoundingClientRect();

    const width = Math.max(1, rect.width);

    const height = Math.max(1, rect.height);

    renderer.setSize(width, height, false);

    camera.aspect = width / height;

    camera.updateProjectionMatrix();
  }

  /* =======================================================
     CLEANUP
     ======================================================= */

  ngOnDestroy(): void {
    this.destroyed = true;

    if (this.animationFrame !== null) {
      cancelAnimationFrame(this.animationFrame);
    }

    this.resizeObserver?.disconnect();

    this.scene?.traverse((object) => {
      const renderable = object as import('three').Object3D & {
        geometry?: {
          dispose: () => void;
        };
        material?: import('three').Material | import('three').Material[];
      };

      renderable.geometry?.dispose();

      const materials = Array.isArray(renderable.material)
        ? renderable.material
        : renderable.material
          ? [renderable.material]
          : [];

      materials.forEach((material) => {
        const materialWithMap = material as import('three').Material & {
          map?: {
            dispose: () => void;
          } | null;
        };

        materialWithMap.map?.dispose();
        material.dispose();
      });
    });

    this.renderer?.dispose();

    this.renderer = null;
    this.scene = null;
    this.camera = null;

    this.rotatingElements = [];
    this.travelingArcs = [];
    this.orbitalNodes = [];

    this.hudPanels = [];
    this.hudScanLines = [];
    this.hudProgressBars = [];
    this.hudWaveBars = [];

    this.ticksRing = null;
  }
}
