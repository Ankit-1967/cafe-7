import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

/**
 * 3D Interactive Hero Canvas for Cafe 7
 * Features:
 * - Ambient Red Cloud illumination matching Cafe 7's iconic ceiling
 * - Steaming 3D ceramic artisan coffee cup with Cafe "7" emblem
 * - Interactive mouse/touch parallax rotation and glowing reflections
 * - Volumetric steam particle system
 */
export default function CafeHero3D() {
  const mountRef = useRef(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Scene & Camera
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / container.clientHeight,
      0.1,
      1000
    );
    camera.position.set(0, 1.8, 6.2);

    // 2. WebGL Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // 3. Lighting (Atmospheric Neon Red + Warm Fill)
    const ambientLight = new THREE.AmbientLight(0x1a1215, 2.5);
    scene.add(ambientLight);

    // Iconic Red Cloud overhead point light
    const redCloudLight = new THREE.PointLight(0xff2e55, 6, 25);
    redCloudLight.position.set(0, 5, 2);
    redCloudLight.castShadow = true;
    scene.add(redCloudLight);

    // Warm rim light for coffee liquid and porcelain edges
    const rimLight = new THREE.DirectionalLight(0xffa233, 2.5);
    rimLight.position.set(-4, 3, 3);
    scene.add(rimLight);

    const blueBackLight = new THREE.PointLight(0x4a90e2, 2.2, 15);
    blueBackLight.position.set(3, -2, -2);
    scene.add(blueBackLight);

    // 4. Group for the 3D Object
    const cupGroup = new THREE.Group();
    scene.add(cupGroup);

    // 4a. Ceramic Cup Material (Matte Obsidian Black with Subtle Sheen)
    const ceramicMaterial = new THREE.MeshStandardMaterial({
      color: 0x121217,
      roughness: 0.35,
      metalness: 0.15,
    });

    // Outer Cup Body
    const cupGeometry = new THREE.CylinderGeometry(1.2, 0.85, 2.0, 48, 1, true);
    const cupMesh = new THREE.Mesh(cupGeometry, ceramicMaterial);
    cupMesh.castShadow = true;
    cupMesh.receiveShadow = true;
    cupGroup.add(cupMesh);

    // Inner Cup Lining (Dark Red Accent)
    const innerMaterial = new THREE.MeshStandardMaterial({
      color: 0x8b0e25,
      roughness: 0.4,
    });
    const innerGeometry = new THREE.CylinderGeometry(1.15, 0.82, 1.95, 48, 1, true);
    const innerMesh = new THREE.Mesh(innerGeometry, innerMaterial);
    cupGroup.add(innerMesh);

    // Cup Base / Bottom
    const baseGeometry = new THREE.CylinderGeometry(0.85, 0.85, 0.08, 48);
    const baseMesh = new THREE.Mesh(baseGeometry, ceramicMaterial);
    baseMesh.position.y = -0.98;
    cupGroup.add(baseMesh);

    // Rich Dark Coffee Liquid Surface
    const coffeeMaterial = new THREE.MeshStandardMaterial({
      color: 0x3d2314,
      roughness: 0.15,
      metalness: 0.05,
    });
    const coffeeGeo = new THREE.CylinderGeometry(1.12, 1.12, 0.05, 48);
    const coffeeMesh = new THREE.Mesh(coffeeGeo, coffeeMaterial);
    coffeeMesh.position.y = 0.72;
    cupGroup.add(coffeeMesh);

    // Coffee Crema Swirl / Cafe 7 Neon Emblem on liquid
    const cremaGeo = new THREE.RingGeometry(0.35, 0.65, 32);
    const cremaMat = new THREE.MeshBasicMaterial({
      color: 0xd4a373,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.7,
    });
    const cremaMesh = new THREE.Mesh(cremaGeo, cremaMat);
    cremaMesh.rotation.x = -Math.PI / 2;
    cremaMesh.position.y = 0.75;
    cupGroup.add(cremaMesh);

    // Ergonomic Cup Handle
    const handleGeo = new THREE.TorusGeometry(0.65, 0.13, 24, 48, Math.PI * 0.95);
    const handleMesh = new THREE.Mesh(handleGeo, ceramicMaterial);
    handleMesh.position.set(1.22, 0.05, 0);
    handleMesh.rotation.z = -Math.PI / 1.95;
    cupGroup.add(handleMesh);

    // 4b. Matching Ceramic Saucer / Plate
    const saucerMaterial = new THREE.MeshStandardMaterial({
      color: 0x0f0f14,
      roughness: 0.35,
      metalness: 0.1,
    });
    const saucerGeo = new THREE.CylinderGeometry(1.9, 1.3, 0.18, 48);
    const saucerMesh = new THREE.Mesh(saucerGeo, saucerMaterial);
    saucerMesh.position.y = -1.15;
    saucerMesh.receiveShadow = true;
    cupGroup.add(saucerMesh);

    // 4c. Neon Floating Halo Ring around Cup (representing Cafe 7's neon vibe)
    const haloGeo = new THREE.TorusGeometry(2.3, 0.025, 16, 64);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xff2e55,
      transparent: true,
      opacity: 0.85,
    });
    const haloMesh = new THREE.Mesh(haloGeo, haloMat);
    haloMesh.rotation.x = Math.PI / 2.3;
    haloMesh.position.y = -0.4;
    cupGroup.add(haloMesh);

    // 5. Rising Steam Particle System
    const particleCount = 35;
    const steamGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const scales = new Float32Array(particleCount);
    const velocities = [];

    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 0.8;
      positions[i * 3 + 1] = 0.8 + Math.random() * 2.2;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 0.8;
      scales[i] = Math.random() * 0.15 + 0.05;
      velocities.push({
        y: 0.008 + Math.random() * 0.012,
        drift: (Math.random() - 0.5) * 0.004,
      });
    }

    steamGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    // Particle Texture via Canvas
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255, 220, 225, 0.7)');
    grad.addColorStop(0.5, 'rgba(255, 46, 85, 0.2)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);

    const steamTexture = new THREE.CanvasTexture(canvas);
    const steamMaterial = new THREE.PointsMaterial({
      size: 0.35,
      map: steamTexture,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const steamParticles = new THREE.Points(steamGeo, steamMaterial);
    cupGroup.add(steamParticles);

    // 6. Interactive Mouse & Parallax Handling
    let targetRotationX = 0.25;
    let targetRotationY = 0.35;
    let mouseX = 0;
    let mouseY = 0;

    const onPointerMove = (e) => {
      const rect = container.getBoundingClientRect();
      const clientX = e.clientX || (e.touches && e.touches[0].clientX) || 0;
      const clientY = e.clientY || (e.touches && e.touches[0].clientY) || 0;

      mouseX = ((clientX - rect.left) / rect.width) * 2 - 1;
      mouseY = -(((clientY - rect.top) / rect.height) * 2 - 1);

      targetRotationY = mouseX * 0.75 + 0.35;
      targetRotationX = -mouseY * 0.45 + 0.25;
    };

    container.addEventListener('mousemove', onPointerMove);
    container.addEventListener('touchmove', onPointerMove, { passive: true });

    // 7. Render Loop
    let animationFrameId;
    let clock = new THREE.Clock();

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      const elapsedTime = clock.getElapsedTime();

      // Smooth damped rotation towards cursor
      cupGroup.rotation.y += (targetRotationY - cupGroup.rotation.y) * 0.05;
      cupGroup.rotation.x += (targetRotationX - cupGroup.rotation.x) * 0.05;

      // Gentle floating levitation
      cupGroup.position.y = Math.sin(elapsedTime * 1.5) * 0.08;

      // Animate Neon Halo
      haloMesh.rotation.z = elapsedTime * 0.4;
      haloMesh.scale.setScalar(1 + Math.sin(elapsedTime * 2.5) * 0.02);

      // Animate Steam Particles
      const posAttr = steamGeo.attributes.position;
      for (let i = 0; i < particleCount; i++) {
        let y = posAttr.getY(i) + velocities[i].y;
        let x = posAttr.getX(i) + velocities[i].drift;

        if (y > 3.2) {
          y = 0.8;
          x = (Math.random() - 0.5) * 0.6;
        }

        posAttr.setY(i, y);
        posAttr.setX(i, x);
      }
      posAttr.needsUpdate = true;

      // Pulse the Red Cloud light subtly
      redCloudLight.intensity = 5.5 + Math.sin(elapsedTime * 2) * 1.2;

      renderer.render(scene, camera);
    };

    animate();

    // 8. Responsive Resize
    const handleResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      container.removeEventListener('mousemove', onPointerMove);
      container.removeEventListener('touchmove', onPointerMove);
      cancelAnimationFrame(animationFrameId);
      if (renderer.domElement && container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, []);

  return (
    <div className="relative w-full h-[380px] md:h-[460px] flex items-center justify-center select-none overflow-hidden">
      {/* Dynamic 3D Canvas Mount */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Floating 3D Badge Indicator */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-full bg-black/60 backdrop-blur-md border border-[#ff2e55]/30 text-xs text-gray-300 flex items-center gap-2 pointer-events-none shadow-lg shadow-black/80">
        <span className="w-2 h-2 rounded-full bg-[#ff2e55] animate-ping" />
        <span>Interactive 3D Cafe Experience • Drag to Rotate</span>
      </div>
    </div>
  );
}
