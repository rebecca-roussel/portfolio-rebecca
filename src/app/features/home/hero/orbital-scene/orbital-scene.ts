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
  object: import('three').Object3D;
  speed: number;
  phase: number;
  wobble: number;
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
  private orbitalNodes: OrbitalNode[] = [];

  private hologramSphere: import('three').Object3D | null = null;
  private sphereLattice: import('three').Object3D | null = null;
  private dust: import('three').Points | null = null;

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

    camera.position.set(0.25, 0.75, 12.4);

    camera.lookAt(0, 0.05, 0);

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

    system.position.set(0.3, 0, 0);

    scene.add(system);

    this.createArchitecture(THREE, system);

    this.createFloor(THREE, scene);

    this.createCentralBeam(THREE, system);

    this.createSphere(THREE, system);

    this.createRings(THREE, system);

    this.createTicks(THREE, system);

    this.createNodes(THREE, system);

    this.createDust(THREE, scene);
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
    const grid = new THREE.GridHelper(30, 36, 0x8e541f, 0x38200d);

    grid.position.y = -2.82;
    grid.position.z = -1.8;

    grid.material.transparent = true;
    grid.material.opacity = 0.22;
    grid.material.depthWrite = false;

    scene.add(grid);

    const floorGeometry = new THREE.PlaneGeometry(30, 22);

    const floorMaterial = new THREE.MeshBasicMaterial({
      color: 0x080706,
      transparent: true,
      opacity: 0.42,
    });

    const floor = new THREE.Mesh(floorGeometry, floorMaterial);

    floor.rotation.x = -Math.PI / 2;

    floor.position.set(0, -2.86, -1);

    scene.add(floor);
  }

  /* =======================================================
     CENTRAL BEAM
     ======================================================= */

  private createCentralBeam(THREE: ThreeModule, parent: import('three').Group): void {
    const beamGroup = new THREE.Group();

    /*
     * Dans la référence, le faisceau est légèrement
     * décalé à droite du centre du globe.
     */
    beamGroup.position.x = 0.75;
    beamGroup.position.y = 1.2;
    beamGroup.position.z = -0.8;

    /*
     * Trait central très lumineux
     */
    const core = new THREE.Mesh(
      new THREE.PlaneGeometry(0.025, 15),
      new THREE.MeshBasicMaterial({
        color: 0xe8c08c,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );

    beamGroup.add(core);

    /*
     * Premier halo
     */
    const innerGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.2, 15),
      new THREE.MeshBasicMaterial({
        color: 0xb56d35,
        transparent: true,
        opacity: 0.13,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );

    beamGroup.add(innerGlow);

    /*
     * Halo atmosphérique large
     */
    const outerGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.85, 15),
      new THREE.MeshBasicMaterial({
        color: 0x7b4425,
        transparent: true,
        opacity: 0.035,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );

    beamGroup.add(outerGlow);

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
     * Anneaux concentriques fins
     */
    const configurations = [
      [1.48, 0.03, 0.08, 0.02, 0.22],
      [1.68, -0.06, 0.04, -0.016, 0.17],
      [1.9, 0.09, -0.05, 0.018, 0.2],
      [2.12, -0.12, 0.08, -0.014, 0.16],
      [2.36, 0.16, -0.07, 0.016, 0.22],
      [2.62, -0.18, 0.12, -0.013, 0.15],
      [2.88, 0.12, -0.13, 0.014, 0.19],
      [3.14, -0.16, 0.08, -0.011, 0.14],
      [3.42, 0.2, 0.13, 0.012, 0.17],
      [3.72, -0.22, -0.1, -0.01, 0.13],
      [4.02, 0.14, 0.16, 0.009, 0.12],
    ] as const;

    configurations.forEach(([radius, rotationX, rotationY, speed, opacity], index) => {
      const ring = this.createLineRing(THREE, radius, opacity);

      ring.rotation.set(rotationX, rotationY, index * 0.045);

      parent.add(ring);

      this.rotatingElements.push({
        object: ring,
        speed,
        phase: index * 0.6,
        wobble: 0.0012,
      });
    });

    /*
     * Orbites très inclinées
     */
    const orbitalTilts = [
      [2.75, 1.08, 0.15, 0.12],
      [3.05, -0.92, 0.48, -0.1],
      [3.42, 0.7, -0.68, 0.08],
      [3.72, -0.58, -0.28, -0.07],
      [4.05, 0.42, 0.7, 0.055],
    ] as const;

    orbitalTilts.forEach(([radius, x, y, speed], index) => {
      const orbit = this.createLineRing(THREE, radius, 0.21);

      orbit.scale.y = 0.52 + index * 0.065;

      orbit.rotation.set(x, y, index * 0.38);

      parent.add(orbit);

      this.rotatingElements.push({
        object: orbit,
        speed,
        phase: index * 0.9,
        wobble: 0.0015,
      });
    });

    /*
     * Arcs scanner plus nombreux,
     * avec différents rayons.
     */
    this.createArc(THREE, parent, 2.25, Math.PI * 0.52, 0.04, -0.05, 0.25);

    this.createArc(THREE, parent, 2.65, Math.PI * 0.42, -0.08, 0.1, 1.4);

    this.createArc(THREE, parent, 3.02, Math.PI * 0.7, 0.08, -0.08, 2.75);

    this.createArc(THREE, parent, 3.42, Math.PI * 0.48, -0.1, 0.15, 4.1);

    this.createArc(THREE, parent, 3.83, Math.PI * 0.62, 0.12, -0.12, 5.1);

    this.createArc(THREE, parent, 4.18, Math.PI * 0.33, -0.06, 0.08, 0.8);
  }

  private createArc(
    THREE: ThreeModule,
    parent: import('three').Group,
    radius: number,
    arcLength: number,
    rotationX: number,
    rotationY: number,
    rotationZ: number,
  ): void {
    const geometry = new THREE.TorusGeometry(radius, 0.022, 6, 140, arcLength);

    const material = new THREE.MeshBasicMaterial({
      color: 0xd5a166,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const arc = new THREE.Mesh(geometry, material);

    arc.rotation.set(rotationX, rotationY, rotationZ);

    parent.add(arc);

    this.rotatingElements.push({
      object: arc,
      speed: 0.075 * (rotationZ > 1 ? -1 : 1),
      phase: rotationZ,
      wobble: 0.002,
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

    this.rotatingElements.push({
      object: ticks,
      speed: -0.025,
      phase: 0,
      wobble: 0,
    });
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

    const animate = (): void => {
      if (this.destroyed) {
        return;
      }

      const elapsed = clock.getElapsedTime();

      this.rotatingElements.forEach(({ object, speed, phase, wobble }, index) => {
        object.rotation.z += speed * 0.006;

        object.rotation.x += Math.sin(elapsed * 0.22 + phase + index) * wobble;
      });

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
    this.orbitalNodes = [];
  }
}
