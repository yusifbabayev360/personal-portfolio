const logicStage = document.querySelector("#logic-stage");
const logicStageViewport = document.querySelector(".logic-stage-viewport");
const logicCanvas = document.querySelector("#logic-canvas");
const fullscreenToggle = document.querySelector("#logic-fullscreen");
const logicFallbackGrid = document.querySelector("#logic-fallback-grid");
const logicStageLoading = document.querySelector("#logic-stage-loading");
const logicFallbackActions = document.querySelector("#logic-fallback-actions");
const logicInstructions = document.querySelector("#logic-instructions");
const logicStartButton = document.querySelector("#logic-start");
const logicHelpButton = document.querySelector("#logic-help");
const logicNoteDeck = document.querySelector("#logic-note-deck");
const unlockedContent = document.querySelector("#unlocked-content");
const noteTabs = [...document.querySelectorAll("[data-note-toggle]")];

if (logicStage && logicStageViewport && logicCanvas && fullscreenToggle && logicFallbackGrid && logicStageLoading && logicInstructions && logicStartButton && logicHelpButton && logicNoteDeck && unlockedContent) {
  const stagePrompt = document.querySelector("#logic-stage-prompt");
  const stageReadouts = [...document.querySelectorAll("[data-stage-gate]")];
  const gateNames = { and: "AND", or: "OR", not: "NOT" };
  const sectionByGate = { and: "education", or: "experience-skills", not: "hobbies" };
  const tabBySection = new Map(noteTabs.map((tab) => [tab.dataset.noteToggle, tab]));
  let audioErrorReported = false;

  const safelyRunLabAudio = (callback) => {
    try {
      callback();
    } catch (error) {
      if (!audioErrorReported) {
        console.error("Optional 3D lab audio failed without interrupting the lab.", error);
        audioErrorReported = true;
      }
    }
  };
  const setLabWalkingSound = (isWalking) => safelyRunLabAudio(() => window.portfolioSound?.setWalking?.(isWalking));
  const disableLabAmbientSound = () => safelyRunLabAudio(() => window.portfolioSound?.disableAmbient?.());

  const showFallback = (error) => {
    disableLabAmbientSound();
    setLabWalkingSound(false);
    console.error("The 3D logic lab could not be started. The 3D stage remains visible; switch cards are available below.", error);
    logicStage.hidden = false;
    logicStageLoading.hidden = true;
    logicInstructions.hidden = true;
    logicFallbackGrid.hidden = false;
    if (logicFallbackActions) {
      logicFallbackActions.hidden = false;
    }
    [...logicNoteDeck.querySelectorAll(".unlocked-section")].forEach((section) => {
      const gate = Object.entries(sectionByGate).find(([, sectionId]) => sectionId === section.id)?.[0];
      const output = gate && logicFallbackGrid.querySelector(`[data-gate-card="${gate}"] [data-gate-output]`);
      section.querySelector(".game-note-dismiss")?.remove();
      section.classList.remove("game-note");
      section.classList.add("page-shell");
      section.classList.remove("is-revealed");
      delete section.dataset.gameNote;
      delete section.dataset.gameNoteOpen;
      delete section.dataset.gameNoteUnlocked;
      if (output?.textContent === "1") {
        section.dataset.unlocked = "true";
      }
      section.hidden = section.dataset.unlocked !== "true";
      unlockedContent.append(section);
    });
  };

  const startLogicLab = () => {
    let renderer;
    const safelyDisposeRenderer = () => {
      if (!renderer) {
        return;
      }
      try {
        renderer.dispose();
      } catch (error) {
        console.error("The 3D renderer could not be disposed cleanly.", error);
      }
    };

    try {
      const THREE = window.THREE;
      const scene = new THREE.Scene();
      scene.background = new THREE.Color("#c8d8d0");

      const camera = new THREE.PerspectiveCamera(43, 1, 0.1, 160);
      renderer = new THREE.WebGLRenderer({ canvas: logicCanvas, antialias: true, alpha: false });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      scene.add(new THREE.HemisphereLight("#f8f6e9", "#566c5a", 0.68));

      const keyLight = new THREE.DirectionalLight("#fff5d8", 0.78);
      keyLight.position.set(-4, 9, 6);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -10;
      keyLight.shadow.camera.right = 10;
      keyLight.shadow.camera.top = 10;
      keyLight.shadow.camera.bottom = -10;
      scene.add(keyLight);

      const fillLight = new THREE.DirectionalLight("#d9e8d8", 0.24);
      fillLight.position.set(5, 5, -4);
      scene.add(fillLight);

      const roomMaterial = new THREE.MeshStandardMaterial({ color: "#e6e1d3", roughness: 0.92 });
      const floorMaterial = new THREE.MeshStandardMaterial({ color: "#b88a5f", roughness: 0.96 });
      const floorBoardMaterials = ["#b98e67", "#c49a70", "#a77a57", "#cca77f"].map((color) => (
        new THREE.MeshStandardMaterial({ color, roughness: 0.88 })
      ));
      const trimMaterial = new THREE.MeshStandardMaterial({ color: "#b9a887", roughness: 0.85 });
      const cabinetMaterial = new THREE.MeshStandardMaterial({ color: "#355944", roughness: 0.73 });
      const topMaterial = new THREE.MeshStandardMaterial({ color: "#f3f1e7", roughness: 0.78 });
      const metalMaterial = new THREE.MeshStandardMaterial({ color: "#829187", metalness: 0.48, roughness: 0.4 });

      const addBox = (parent, width, height, depth, material, x, y, z) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        parent.add(mesh);
        return mesh;
      };

      const floor = new THREE.Mesh(new THREE.PlaneGeometry(22, 26), floorMaterial);
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -0.045;
      floor.receiveShadow = true;
      scene.add(floor);

      const plankGeometry = new THREE.BoxGeometry(2.5, 0.045, 1.14);
      const plankInstances = floorBoardMaterials.map((material) => new THREE.InstancedMesh(plankGeometry, material, 42));
      const plankInstanceCounts = [0, 0, 0, 0];
      const plankTransform = new THREE.Object3D();
      for (let row = 0; row < 21; row += 1) {
        for (let column = 0; column < 8; column += 1) {
          const colorIndex = (row * 3 + column) % floorBoardMaterials.length;
          plankTransform.position.set(-9.38 + column * 2.68 + (row % 2) * 0.35, -0.002, -12.2 + row * 1.22);
          plankTransform.updateMatrix();
          plankInstances[colorIndex].setMatrixAt(plankInstanceCounts[colorIndex], plankTransform.matrix);
          plankInstanceCounts[colorIndex] += 1;
        }
      }
      plankInstances.forEach((planks) => {
        planks.instanceMatrix.needsUpdate = true;
        planks.receiveShadow = true;
        scene.add(planks);
      });

      const rugMaterial = new THREE.MeshStandardMaterial({ color: "#73816a", roughness: 0.98 });
      const rugBorderMaterial = new THREE.MeshStandardMaterial({ color: "#d9c39c", roughness: 0.95 });
      addBox(scene, 4.7, 0.035, 1.9, rugBorderMaterial, 0, 0.025, 2.45);
      addBox(scene, 4.48, 0.035, 1.68, rugMaterial, 0, 0.046, 2.45);

      const roomWidth = 22;
      const roomDepth = 26;
      const wallHeight = 5.8;
      const wallCenterY = wallHeight / 2;
      const windowWidth = 10;
      const windowHeight = 3.6;
      const windowBottom = (wallHeight - windowHeight) / 2;
      const windowTop = windowBottom + windowHeight;
      const windowCenterY = (windowTop + windowBottom) / 2;
      const yardSize = 120;
      const yardGap = 0.3;
      const outdoorGrassMaterial = new THREE.MeshStandardMaterial({ color: "#86a873", roughness: 1 });
      const addGrassPatch = (width, depth, x, z) => {
        const grass = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), outdoorGrassMaterial);
        grass.rotation.x = -Math.PI / 2;
        grass.position.set(x, -0.06, z);
        scene.add(grass);
      };
      const endYardDepth = (yardSize - roomDepth - yardGap * 2) / 2;
      const sideYardWidth = (yardSize - roomWidth - yardGap * 2) / 2;
      addGrassPatch(yardSize, endYardDepth, 0, -(roomDepth / 2 + yardGap + endYardDepth / 2));
      addGrassPatch(yardSize, endYardDepth, 0, roomDepth / 2 + yardGap + endYardDepth / 2);
      addGrassPatch(sideYardWidth, roomDepth + yardGap * 2, -(roomWidth / 2 + yardGap + sideYardWidth / 2), 0);
      addGrassPatch(sideYardWidth, roomDepth + yardGap * 2, roomWidth / 2 + yardGap + sideYardWidth / 2, 0);

      const outdoorSky = new THREE.Mesh(
        new THREE.SphereGeometry(100, 24, 16),
        new THREE.MeshBasicMaterial({ color: "#c8d8d0", side: THREE.BackSide })
      );
      scene.add(outdoorSky);

      const treeBark = new THREE.MeshStandardMaterial({ color: "#76583b", roughness: 1 });
      const leafMaterials = ["#648a58", "#78995a", "#547c50"].map((color) => (
        new THREE.MeshStandardMaterial({ color, roughness: 0.96 })
      ));
      const treeInstances = [];
      const addTree = (x, z, scale = 1) => {
        treeInstances.push({ x, z, scale });
      };

      const bushInstances = [];
      const addBush = (x, z, scale = 1) => {
        bushInstances.push({ x, z, scale });
      };

      const flowerColors = ["#d88669", "#e7c56e", "#c8799b"];
      const flowerMaterials = flowerColors.map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.78 }));
      const flowerCenterMaterial = new THREE.MeshStandardMaterial({ color: "#f4e3a1", roughness: 0.8 });
      const flowerInstances = [];
      const addFlower = (x, z, index) => {
        flowerInstances.push({ x, z, color: index % flowerMaterials.length });
      };

      addTree(-5.7, -14, 1.25);
      addTree(5.5, -15.5, 1.08);
      addTree(-3.7, -19, 0.86);
      addTree(3.2, -21, 0.92);
      addBush(-2.2, -14.4, 1.15);
      addBush(1.6, -14.5, 0.95);
      addBush(6.6, -14.4, 0.9);
      for (let index = 0; index < 17; index += 1) {
        addFlower(-6.2 + index * 0.76, -14.4 - (index % 3) * 0.38, index);
      }

      for (let index = 0; index < 5; index += 1) {
        const offset = -16 + index * 8;
        addTree(-16, offset, 0.86 + (index % 2) * 0.12);
        addTree(16, offset + 2, 0.92);
        addTree(offset, -17, 0.88);
        addTree(offset + 1, 17, 0.96);
        if (index % 2 === 0) {
          addBush(-12.2, offset, 0.92);
          addBush(12.2, offset + 1.5, 0.88);
        }
      }
      [-4.5, 4.5].forEach((offset, index) => {
        addTree(-16, offset, 0.9 + index * 0.08);
        addTree(16, offset + 0.5, 0.88 + index * 0.08);
      });
      [-4, 0, 4].forEach((offset) => {
        addBush(-12.2, offset, 1.2);
        addBush(12.2, offset + 0.5, 1.15);
        addTree(offset, -19, 0.82 + (offset === 0 ? 0.12 : 0));
        addTree(offset, 19, 0.84 + (offset === 0 ? 0.1 : 0));
        addBush(offset, -14.8, 1.1);
        addBush(offset + 0.4, 14.8, 1.08);
      });
      for (let index = 0; index < 11; index += 1) {
        const offset = -10 + index * 2;
        addFlower(offset, -14.1, index);
        addFlower(offset + 0.6, 14.1, index + 1);
        if (index % 2 === 0) {
          const sideZ = -9 + index * 1.8;
          addFlower(-11.4, sideZ, index + 2);
          addFlower(11.4, sideZ + 0.6, index + 3);
        }
      }

      const plantTransform = new THREE.Object3D();
      const treeTrunks = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.13, 0.2, 1.6, 8),
        treeBark,
        treeInstances.length
      );
      const leafGeometry = new THREE.SphereGeometry(0.58, 10, 8);
      const leafInstanceMeshes = leafMaterials.map((material, index) => (
        new THREE.InstancedMesh(leafGeometry, material, treeInstances.length * (index === 0 ? 2 : 1))
      ));
      const leafInstanceCounts = [0, 0, 0];
      const crownOffsets = [
        [-0.32, 1.58, 0],
        [0.18, 1.78, -0.08],
        [0.48, 1.46, 0.05],
        [-0.04, 2.08, 0.08]
      ];
      treeInstances.forEach(({ x, z, scale }, instanceIndex) => {
        plantTransform.position.set(x, 0.74 * scale, z);
        plantTransform.scale.setScalar(scale);
        plantTransform.updateMatrix();
        treeTrunks.setMatrixAt(instanceIndex, plantTransform.matrix);
        crownOffsets.forEach(([offsetX, height, offsetZ], index) => {
          const colorIndex = index % leafMaterials.length;
          plantTransform.position.set(x + offsetX * scale, height * scale, z + offsetZ * scale);
          plantTransform.scale.setScalar(((0.58 - index * 0.035) / 0.58) * scale);
          plantTransform.updateMatrix();
          leafInstanceMeshes[colorIndex].setMatrixAt(leafInstanceCounts[colorIndex], plantTransform.matrix);
          leafInstanceCounts[colorIndex] += 1;
        });
      });
      treeTrunks.instanceMatrix.needsUpdate = true;
      treeTrunks.castShadow = true;
      scene.add(treeTrunks);
      leafInstanceMeshes.forEach((mesh) => {
        mesh.instanceMatrix.needsUpdate = true;
        scene.add(mesh);
      });

      const bushesByMaterial = leafMaterials.map(() => []);
      bushInstances.forEach(({ x, z, scale }) => {
        [-0.28, 0, 0.3].forEach((offset, index) => {
          bushesByMaterial[(index + 1) % leafMaterials.length].push({
            x: x + offset * scale,
            y: 0.23 * scale,
            z,
            scale: ((0.38 + (index % 2) * 0.06) / 0.44) * scale
          });
        });
      });
      const bushGeometry = new THREE.SphereGeometry(0.44, 10, 8);
      bushesByMaterial.forEach((instances, index) => {
        const mesh = new THREE.InstancedMesh(bushGeometry, leafMaterials[index], instances.length);
        instances.forEach(({ x, y, z, scale }, instanceIndex) => {
          plantTransform.position.set(x, y, z);
          plantTransform.scale.setScalar(scale);
          plantTransform.updateMatrix();
          mesh.setMatrixAt(instanceIndex, plantTransform.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
        scene.add(mesh);
      });

      const flowerStems = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.018, 0.025, 1.14, 6),
        new THREE.MeshStandardMaterial({ color: "#52734c", roughness: 0.95 }),
        flowerInstances.length
      );
      const petalsByMaterial = flowerMaterials.map(() => []);
      const flowerCenters = new THREE.InstancedMesh(
        new THREE.SphereGeometry(0.065, 8, 6),
        flowerCenterMaterial,
        flowerInstances.length
      );
      flowerInstances.forEach(({ x, z, color }, flowerIndex) => {
        plantTransform.position.set(x, 0.57, z);
        plantTransform.scale.setScalar(1);
        plantTransform.updateMatrix();
        flowerStems.setMatrixAt(flowerIndex, plantTransform.matrix);

        plantTransform.position.set(x, 1.2, z);
        plantTransform.updateMatrix();
        flowerCenters.setMatrixAt(flowerIndex, plantTransform.matrix);
        for (let petal = 0; petal < 5; petal += 1) {
          const angle = (petal / 5) * Math.PI * 2;
          petalsByMaterial[color].push({
            x: x + Math.cos(angle) * 0.11,
            z: z + Math.sin(angle) * 0.11
          });
        }
      });
      const petalGeometry = new THREE.SphereGeometry(0.11, 8, 6);
      petalsByMaterial.forEach((instances, index) => {
        const mesh = new THREE.InstancedMesh(petalGeometry, flowerMaterials[index], instances.length);
        instances.forEach(({ x, z }, instanceIndex) => {
          plantTransform.position.set(x, 1.2, z);
          plantTransform.updateMatrix();
          mesh.setMatrixAt(instanceIndex, plantTransform.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
        scene.add(mesh);
      });
      flowerStems.instanceMatrix.needsUpdate = true;
      flowerCenters.instanceMatrix.needsUpdate = true;
      scene.add(flowerStems, flowerCenters);

      const wallZ = roomDepth / 2;
      const wallX = roomWidth / 2;

      [-wallZ, wallZ].forEach((z) => {
        if (z === -wallZ) {
          addBox(scene, (roomWidth - windowWidth) / 2, wallHeight, 0.22, roomMaterial, -(roomWidth + windowWidth) / 4, wallCenterY, z);
          addBox(scene, (roomWidth - windowWidth) / 2, wallHeight, 0.22, roomMaterial, (roomWidth + windowWidth) / 4, wallCenterY, z);
          addBox(scene, windowWidth, windowBottom, 0.22, roomMaterial, 0, windowBottom / 2, z);
          addBox(scene, windowWidth, wallHeight - windowTop, 0.22, roomMaterial, 0, (wallHeight + windowTop) / 2, z);
          addBox(scene, windowWidth + 0.18, 0.12, 0.2, trimMaterial, 0, windowBottom, z + 0.16);
          addBox(scene, windowWidth + 0.18, 0.12, 0.2, trimMaterial, 0, windowTop, z + 0.16);
          [-windowWidth / 2, windowWidth / 2].forEach((x) => {
            addBox(scene, 0.12, windowHeight, 0.2, trimMaterial, x, windowCenterY, z + 0.16);
          });
        } else {
          addBox(scene, roomWidth, wallHeight, 0.22, roomMaterial, 0, wallCenterY, z);
        }
        addBox(scene, roomWidth, 0.16, 0.25, trimMaterial, 0, 0.08, z);
        addBox(scene, roomWidth, 0.13, 0.25, trimMaterial, 0, wallHeight - 0.08, z);
      });

      [-wallX, wallX].forEach((x) => {
        addBox(scene, 0.22, wallHeight, (roomDepth - windowWidth) / 2, roomMaterial, x, wallCenterY, -(roomDepth + windowWidth) / 4);
        addBox(scene, 0.22, wallHeight, (roomDepth - windowWidth) / 2, roomMaterial, x, wallCenterY, (roomDepth + windowWidth) / 4);
        addBox(scene, 0.22, windowBottom, windowWidth, roomMaterial, x, windowBottom / 2, 0);
        addBox(scene, 0.22, wallHeight - windowTop, windowWidth, roomMaterial, x, (wallHeight + windowTop) / 2, 0);
        addBox(scene, 0.2, 0.12, windowWidth + 0.18, trimMaterial, x + (x < 0 ? 0.16 : -0.16), windowBottom, 0);
        addBox(scene, 0.2, 0.12, windowWidth + 0.18, trimMaterial, x + (x < 0 ? 0.16 : -0.16), windowTop, 0);
        [-windowWidth / 2, windowWidth / 2].forEach((z) => {
          addBox(scene, 0.2, windowHeight, 0.12, trimMaterial, x + (x < 0 ? 0.16 : -0.16), windowCenterY, z);
        });
        addBox(scene, 0.25, 0.16, roomDepth, trimMaterial, x, 0.08, 0);
        addBox(scene, 0.25, 0.13, roomDepth, trimMaterial, x, wallHeight - 0.08, 0);
      });

      const makeTextPanel = (text, width, height, background = "#f3f1e7", foreground = "#243b2e", subtitle = "") => {
        const panel = document.createElement("canvas");
        panel.width = 512;
        panel.height = 200;
        const context = panel.getContext("2d");
        if (!context) {
          throw new Error("Could not create a canvas texture for the 3D lab.");
        }
        context.fillStyle = background;
        context.fillRect(0, 0, panel.width, panel.height);
        context.strokeStyle = "#b9c9b5";
        context.lineWidth = 6;
        context.strokeRect(3, 3, panel.width - 6, panel.height - 6);
        context.fillStyle = foreground;
        context.textAlign = "center";
        context.textBaseline = "middle";
        if (subtitle) {
          context.font = "700 38px Segoe UI, Arial, sans-serif";
          context.fillText(text, panel.width / 2, 70, panel.width - 28);
          context.font = "600 30px Segoe UI, Arial, sans-serif";
          context.fillText(subtitle, panel.width / 2, 139, panel.width - 28);
        } else {
          context.font = "700 46px Segoe UI, Arial, sans-serif";
          context.fillText(text, panel.width / 2, panel.height / 2, panel.width - 28);
        }
        const texture = new THREE.CanvasTexture(panel);
        texture.minFilter = THREE.LinearFilter;
        const material = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide });
        return new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
      };

      const pictureFrameMaterial = new THREE.MeshStandardMaterial({ color: "#76583b", roughness: 0.72 });
      const pictureMatteMaterial = new THREE.MeshStandardMaterial({ color: "#f3f1e7", roughness: 0.9 });
      const createFramedPicture = (imageUrl, x, pictureWidth, aspectRatio) => {
        const frameBorder = 0.14;
        const pictureHeight = pictureWidth / aspectRatio;
        const frameWidth = pictureWidth + frameBorder * 2;
        const frameHeight = pictureHeight + frameBorder * 2;
        const frame = new THREE.Group();
        frame.position.set(x, 2.55, -wallZ + 0.2);
        addBox(frame, frameWidth, frameHeight, 0.12, pictureFrameMaterial, 0, 0, 0);
        addBox(frame, pictureWidth + 0.06, pictureHeight + 0.06, 0.025, pictureMatteMaterial, 0, 0, 0.073);

        const canvas = document.createElement("canvas");
        canvas.width = 840;
        canvas.height = Math.round(canvas.width * pictureHeight / pictureWidth);
        const context = canvas.getContext("2d");
        const fallbackColor = "#e8e2d5";
        const paintFallback = () => {
          if (!context) {
            return;
          }
          context.fillStyle = fallbackColor;
          context.fillRect(0, 0, canvas.width, canvas.height);
          context.fillStyle = "#d9e2d4";
          context.fillRect(0, canvas.height * 0.68, canvas.width, canvas.height * 0.32);
          context.strokeStyle = "#b9a887";
          context.lineWidth = 5;
          context.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
        };
        paintFallback();

        const pictureMaterial = new THREE.MeshBasicMaterial({ color: fallbackColor, side: THREE.DoubleSide });
        if (context) {
          const texture = new THREE.CanvasTexture(canvas);
          texture.minFilter = THREE.LinearFilter;
          pictureMaterial.map = texture;
          pictureMaterial.color.set("#ffffff");
          pictureMaterial.needsUpdate = true;

          const image = new Image();
          image.onload = () => {
            const scale = Math.min(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight);
            const width = image.naturalWidth * scale;
            const height = image.naturalHeight * scale;
            context.fillStyle = fallbackColor;
            context.fillRect(0, 0, canvas.width, canvas.height);
            context.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
            texture.needsUpdate = true;
          };
          image.onerror = () => {
            paintFallback();
            texture.needsUpdate = true;
          };
          image.src = imageUrl;
        }

        const picture = new THREE.Mesh(new THREE.PlaneGeometry(pictureWidth, pictureHeight), pictureMaterial);
        picture.position.set(0, 0, 0.09);
        frame.add(picture);
        scene.add(frame);
      };

      createFramedPicture("assets/images/arsenalp.jpeg", -8, 3.2, 1.5);
      createFramedPicture("assets/images/letterpoxdp.jpeg", 8, 1.9, 1);

      const stationPositions = [
        { gate: "and", x: -4.25, z: -1.35, inputOffsets: [-0.48, 0.15] },
        { gate: "or", x: 0, z: -1.35, inputOffsets: [-0.48, 0.15] },
        { gate: "not", x: 4.25, z: -1.35, inputOffsets: [-0.22] }
      ];
      const gateUnlockNames = { and: "Education", or: "Experience & Skills", not: "Hobbies & Interests" };
      const stations = new Map();
      const switchTargets = [];
      const switchMaterials = new Map();

      const createSwitch = (station, gate, input, x) => {
        const pivot = new THREE.Group();
        pivot.position.set(x, 0.91, 0.06);
        station.add(pivot);

        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.28, 0.12, 20), metalMaterial);
        base.position.y = 0.04;
        base.castShadow = true;
        pivot.add(base);

        const lever = new THREE.Group();
        lever.position.y = 0.1;
        pivot.add(lever);

        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.44, 10), metalMaterial);
        rod.position.y = 0.22;
        rod.castShadow = true;
        lever.add(rod);

        const knobMaterial = new THREE.MeshStandardMaterial({ color: "#aeb8af", roughness: 0.35, metalness: 0.16 });
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), knobMaterial);
        knob.position.y = 0.46;
        knob.castShadow = true;
        lever.add(knob);

        const hitArea = new THREE.Mesh(
          new THREE.SphereGeometry(0.36, 10, 8),
          new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, colorWrite: false, depthWrite: false })
        );
        hitArea.position.y = 0.42;
        hitArea.userData.interaction = { gate, input };
        lever.add(hitArea);
        switchTargets.push(hitArea);

        const inputLabel = makeTextPanel(input.toUpperCase(), 0.38, 0.22, "#edf2e9", "#355d4b");
        inputLabel.position.set(x, 1.04, 0.67);
        station.add(inputLabel);

        const switchState = { pivot, knobMaterial, worldX: station.position.x + x, worldZ: station.position.z + 0.06 };
        if (!switchMaterials.has(gate)) {
          switchMaterials.set(gate, {});
        }
        switchMaterials.get(gate)[input] = switchState;
        return switchState;
      };

      const createLamp = (station) => {
        const lamp = new THREE.Group();
        lamp.position.set(0.98, 0.9, -0.08);
        station.add(lamp);

        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.31, 0.13, 20), metalMaterial);
        foot.position.y = 0.06;
        foot.castShadow = true;
        lamp.add(foot);

        for (let ring = 0; ring < 3; ring += 1) {
          const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.16 - ring * 0.012, 0.17 - ring * 0.012, 0.045, 16), metalMaterial);
          screw.position.y = 0.16 + ring * 0.055;
          lamp.add(screw);
        }

        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.085, 0.18, 12), metalMaterial);
        stem.position.y = 0.34;
        lamp.add(stem);

        const bulbMaterial = new THREE.MeshStandardMaterial({
          color: "#718074",
          emissive: "#ffc75c",
          emissiveIntensity: 0.015,
          roughness: 0.18,
          metalness: 0.04,
          transparent: true,
          opacity: 0.92
        });
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.25, 20, 16), bulbMaterial);
        bulb.position.y = 0.59;
        bulb.castShadow = true;
        lamp.add(bulb);

        const filamentMaterial = new THREE.MeshStandardMaterial({ color: "#fff2bd", emissive: "#ffbd4a", emissiveIntensity: 0.65 });
        const filament = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.23, 8), filamentMaterial);
        filament.position.set(0, 0.59, 0.02);
        lamp.add(filament);

        const glow = new THREE.PointLight("#ffc768", 0, 3.6);
        glow.position.y = 0.59;
        lamp.add(glow);

        const plate = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.17, 0.04),
          new THREE.MeshStandardMaterial({ color: "#aeb8af", roughness: 0.5 })
        );
        plate.position.set(0, 0.14, 0.23);
        lamp.add(plate);
        return { bulbMaterial, glow };
      };

      stationPositions.forEach(({ gate, x, z, inputOffsets }) => {
        const station = new THREE.Group();
        station.position.set(x, 0, z);
        scene.add(station);
        addBox(station, 2.5, 0.78, 1.48, cabinetMaterial, 0, 0.39, 0);
        addBox(station, 2.62, 0.12, 1.6, topMaterial, 0, 0.84, 0);
        addBox(station, 2.2, 0.035, 0.045, metalMaterial, 0, 0.55, 0.755);
        addBox(station, 2.2, 0.035, 0.045, metalMaterial, 0, 0.25, 0.755);
        addBox(station, 2.05, 0.96, 0.09, trimMaterial, 0, 1.55, -0.79);

        const label = makeTextPanel(`${gate.toUpperCase()} GATE`, 1.9, 0.68, "#f3f1e7", "#243b2e", gateUnlockNames[gate]);
        label.position.set(0, 1.55, -0.73);
        station.add(label);

        inputOffsets.forEach((offset, index) => {
          createSwitch(station, gate, index === 0 ? "a" : "b", offset);
        });

        const lamp = createLamp(station);
        stations.set(gate, { gate, group: station, lamp });
      });

      const player = new THREE.Group();
      scene.add(player);
      const hoodie = new THREE.MeshStandardMaterial({ color: "#365b48", roughness: 0.85 });
      const skin = new THREE.MeshStandardMaterial({ color: "#c99470", roughness: 0.9 });
      const hair = new THREE.MeshStandardMaterial({ color: "#202621", roughness: 0.95 });
      const trousers = new THREE.MeshStandardMaterial({ color: "#4b514c", roughness: 0.9 });

      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.83, 0.4), hoodie);
      torso.position.y = 1.12;
      torso.castShadow = true;
      player.add(torso);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), skin);
      head.position.y = 1.78;
      head.castShadow = true;
      player.add(head);

      const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.245, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.54), hair);
      hairCap.position.y = 1.88;
      hairCap.castShadow = true;
      player.add(hairCap);

      const eyeMaterial = new THREE.MeshStandardMaterial({ color: "#f2eee2", roughness: 0.5 });
      [-0.075, 0.075].forEach((x) => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.027, 8, 8), eyeMaterial);
        eye.position.set(x, 1.79, 0.22);
        player.add(eye);
      });

      const armGeometry = new THREE.CylinderGeometry(0.085, 0.1, 0.55, 8);
      [-0.38, 0.38].forEach((x) => {
        const arm = new THREE.Mesh(armGeometry, hoodie);
        arm.position.set(x, 1.1, 0);
        arm.rotation.z = x < 0 ? -0.12 : 0.12;
        arm.castShadow = true;
        player.add(arm);
      });

      const legs = [];
      [-0.16, 0.16].forEach((x) => {
        const leg = new THREE.Group();
        leg.position.set(x, 0.66, 0);
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.6, 8), trousers);
        mesh.position.y = -0.28;
        mesh.castShadow = true;
        leg.add(mesh);
        player.add(leg);
        legs.push(leg);
      });

      const shadow = new THREE.Mesh(
        new THREE.CircleGeometry(0.42, 24),
        new THREE.MeshBasicMaterial({ color: "#58695a", transparent: true, opacity: 0.18 })
      );
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.005;
      player.add(shadow);
      player.position.set(0, 0, 3.25);
      player.rotation.y = Math.PI;

      const moveKeys = new Set();
      const clock = new THREE.Clock();
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      const direction = new THREE.Vector3();
      const cameraDestination = new THREE.Vector3();
      const cameraTarget = new THREE.Vector3();
      let gameStarted = false;
      let cameraYaw = 0;
      const maxCameraYaw = Math.PI / 2 - 0.1;
      let cameraPitch = 0.42;
      let targetRotation = player.rotation.y;
      let dragging = false;
      let dragX = 0;
      let dragY = 0;
      let draggedPointer = false;
      let suppressCanvasClick = false;
      camera.position.set(0, 5.3, 9.9);
      camera.lookAt(0, 1.2, 0);

      const resizeRenderer = () => {
        const width = Math.max(1, logicCanvas.clientWidth);
        const height = Math.max(1, logicCanvas.clientHeight);
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.fov = width < 650 ? 57 : 43;
        camera.updateProjectionMatrix();
      };

      let fullscreenStatusTimer;
      let statusBeforeFullscreenFailure = "";
      const reportFullscreenUnavailable = () => {
        const message = "Fullscreen is unavailable here; the lab still works in this window.";
        if (stagePrompt) {
          if (stagePrompt.textContent !== message) {
            statusBeforeFullscreenFailure = stagePrompt.textContent;
          }
          stagePrompt.textContent = message;
          window.clearTimeout(fullscreenStatusTimer);
          fullscreenStatusTimer = window.setTimeout(() => {
            if (stagePrompt.textContent === message) {
              stagePrompt.textContent = statusBeforeFullscreenFailure;
            }
          }, 4500);
        }
      };
      const syncFullscreenToggle = () => {
        const isFullscreen = document.fullscreenElement === logicStageViewport;
        fullscreenToggle.textContent = isFullscreen ? "Exit Fullscreen" : "Fullscreen";
        fullscreenToggle.setAttribute("aria-label", isFullscreen ? "Exit fullscreen mode" : "Enter fullscreen mode");
        fullscreenToggle.setAttribute("aria-pressed", String(isFullscreen));
        resizeRenderer();
      };
      fullscreenToggle.addEventListener("click", async () => {
        try {
          if (document.fullscreenElement === logicStageViewport) {
            if (typeof document.exitFullscreen !== "function") {
              reportFullscreenUnavailable();
              return;
            }
            await document.exitFullscreen();
            return;
          }
          if (typeof logicStageViewport.requestFullscreen !== "function") {
            reportFullscreenUnavailable();
            return;
          }
          await logicStageViewport.requestFullscreen();
        } catch {
          reportFullscreenUnavailable();
        }
      });
      document.addEventListener("fullscreenchange", syncFullscreenToggle);

      const gateStateFromControls = (gate) => {
        const card = logicFallbackGrid.querySelector(`[data-gate-card="${gate}"]`);
        const a = card.querySelector('[data-input="a"]').getAttribute("aria-checked") === "true";
        const bButton = card.querySelector('[data-input="b"]');
        const b = bButton ? bButton.getAttribute("aria-checked") === "true" : false;
        return { gate, inputs: { a, b }, output: gate === "and" ? a && b : gate === "or" ? a || b : !a };
      };

      const renderGateState = ({ gate, inputs, output }) => {
        const station = stations.get(gate);
        if (!station) {
          return;
        }

        Object.entries(inputs).forEach(([input, isOn]) => {
          const toggle = switchMaterials.get(gate)?.[input];
          if (!toggle) {
            return;
          }
          toggle.pivot.rotation.z = isOn ? 0.42 : -0.42;
          toggle.knobMaterial.color.set(isOn ? "#d4ed9c" : "#aeb8af");
        });

        station.lamp.bulbMaterial.color.set(output ? "#fff0bc" : "#b69b64");
        station.lamp.bulbMaterial.emissiveIntensity = output ? 2.4 : 0.015;
        station.lamp.glow.intensity = output ? 2.2 : 0;

        const readout = stageReadouts.find((item) => item.dataset.stageGate === gate);
        if (readout) {
          Object.entries(inputs).forEach(([input, isOn]) => {
            const control = readout.querySelector(`[data-stage-input="${input}"]`);
            if (control) {
              const value = isOn ? "1" : "0";
              control.setAttribute("aria-pressed", String(isOn));
              control.setAttribute("aria-label", `${gateNames[gate]} gate input ${input.toUpperCase()}, ${value}`);
              control.querySelector("span").textContent = value;
            }
          });
          readout.querySelector("[data-stage-result]").textContent = `${output ? "1" : "0"} · ${output ? "Unlocked" : "Locked"}`;
          readout.classList.toggle("is-unlocked", output);
        }

        const sectionId = sectionByGate[gate];
        const section = document.getElementById(sectionId);
        const noteTab = tabBySection.get(sectionId);
        if (section && noteTab) {
          const isUnlocked = section.dataset.unlocked === "true";
          if (isUnlocked && noteTab.dataset.unlocked !== "true") {
            noteTab.classList.add("is-new");
            noteTab.dataset.unlocked = "true";
          }
          noteTab.hidden = !isUnlocked;
          section.dataset.gameNoteUnlocked = String(isUnlocked);
          noteTab.setAttribute("aria-expanded", String(!section.hidden));
        }
      };

      const inputFromMesh = (mesh) => {
        const interaction = mesh.userData.interaction;
        if (!interaction) {
          return;
        }
        const card = logicFallbackGrid.querySelector(`[data-gate-card="${interaction.gate}"]`);
        const switchButton = card?.querySelector(`[data-input="${interaction.input}"]`);
        if (switchButton) {
          window.dispatchEvent(new CustomEvent("logic-lab:input", {
            detail: {
              gate: interaction.gate,
              input: interaction.input,
              isOn: switchButton.getAttribute("aria-checked") !== "true"
            }
          }));
        }
      };

      let nearestSwitch = null;
      let lastPrompt = "";
      const updatePrompt = (candidate) => {
        const message = candidate
          ? `Near ${gateNames[candidate.gate]} input ${candidate.input.toUpperCase()} — press E or click the switch. Drag to look around.`
          : "WASD / arrows to move · drag to look · E or click to interact";
        if (message !== lastPrompt) {
          stagePrompt.textContent = message;
          lastPrompt = message;
        }
      };

      const findNearbySwitch = () => {
        let closest = null;
        let closestDistance = 1.6;
        switchMaterials.forEach((inputs, gate) => {
          Object.entries(inputs).forEach(([input, toggle]) => {
            const distance = Math.hypot(player.position.x - toggle.worldX, player.position.z - toggle.worldZ);
            if (distance < closestDistance) {
              closest = { gate, input, distance };
              closestDistance = distance;
            }
          });
        });
        return closest;
      };

      const interactNearby = () => {
        if (!nearestSwitch) {
          return;
        }
        const card = logicFallbackGrid.querySelector(`[data-gate-card="${nearestSwitch.gate}"]`);
        const switchButton = card?.querySelector(`[data-input="${nearestSwitch.input}"]`);
        if (switchButton) {
          window.dispatchEvent(new CustomEvent("logic-lab:input", {
            detail: {
              gate: nearestSwitch.gate,
              input: nearestSwitch.input,
              isOn: switchButton.getAttribute("aria-checked") !== "true"
            }
          }));
        }
      };

      const attachGameNotes = () => {
        unlockedContent.querySelectorAll(".unlocked-section").forEach((section) => {
          section.classList.remove("page-shell");
          section.classList.add("game-note");
          section.dataset.gameNote = "true";
          section.dataset.gameNoteUnlocked = String(section.dataset.unlocked === "true");
          section.dataset.gameNoteOpen = "false";

          const dismissButton = document.createElement("button");
          dismissButton.className = "game-note-dismiss";
          dismissButton.type = "button";
          dismissButton.textContent = "Hide";
          dismissButton.setAttribute("aria-label", `Hide ${section.querySelector("h2").textContent} note`);
          section.querySelector(".unlocked-heading").append(dismissButton);
          logicNoteDeck.append(section);
        });
      };

      const syncNoteTab = (sectionId) => {
        const section = document.getElementById(sectionId);
        const tab = tabBySection.get(sectionId);
        if (section && tab) {
          tab.hidden = section.dataset.gameNoteUnlocked !== "true";
          tab.setAttribute("aria-expanded", String(!section.hidden));
        }
      };

      noteTabs.forEach((tab) => {
        tab.addEventListener("click", () => {
          const section = document.getElementById(tab.dataset.noteToggle);
          if (!section) {
            return;
          }
          const shouldOpen = section.hidden;
          logicNoteDeck.querySelectorAll(".unlocked-section").forEach((note) => {
            const isOpen = note === section && shouldOpen;
            note.dataset.gameNoteOpen = String(isOpen);
            note.hidden = !isOpen;
            note.classList.toggle("is-revealed", isOpen);
            syncNoteTab(note.id);
          });
          tab.classList.remove("is-new");
        });
      });

      logicNoteDeck.addEventListener("click", (event) => {
        const dismissButton = event.target.closest(".game-note-dismiss");
        const section = dismissButton?.closest(".game-note");
        if (!section) {
          return;
        }
        section.dataset.gameNoteOpen = "false";
        section.hidden = true;
        section.classList.remove("is-revealed");
        tabBySection.get(section.id)?.classList.remove("is-new");
        syncNoteTab(section.id);
        tabBySection.get(section.id)?.focus();
      });

      const showInstructions = () => {
        gameStarted = false;
        moveKeys.clear();
        setLabWalkingSound(false);
        logicInstructions.hidden = false;
        logicStartButton.focus({ preventScroll: true });
      };

      logicStartButton.addEventListener("click", () => {
        logicInstructions.hidden = true;
        logicStageLoading.hidden = true;
        gameStarted = true;
        logicCanvas.focus({ preventScroll: true });
      });
      logicHelpButton.addEventListener("click", showInstructions);

      const collidesWithStation = (x, z) => stationPositions.some((position) => (
        Math.abs(x - position.x) < 1.38 && Math.abs(z - position.z) < 0.91
      ));

      const animate = () => {
        const delta = Math.min(clock.getDelta(), 0.05);
        direction.set(0, 0, 0);
        if (gameStarted) {
          const forward = Number(moveKeys.has("w") || moveKeys.has("arrowup")) - Number(moveKeys.has("s") || moveKeys.has("arrowdown"));
          const strafe = Number(moveKeys.has("d") || moveKeys.has("arrowright")) - Number(moveKeys.has("a") || moveKeys.has("arrowleft"));
          direction.x = -Math.sin(cameraYaw) * forward + Math.cos(cameraYaw) * strafe;
          direction.z = -Math.cos(cameraYaw) * forward - Math.sin(cameraYaw) * strafe;
        }

        const walking = direction.lengthSq() > 0;
        setLabWalkingSound(gameStarted && walking);
        if (walking) {
          direction.normalize();
          const speed = 3.1 * delta;
          const nextX = THREE.MathUtils.clamp(player.position.x + direction.x * speed, -6.15, 6.15);
          const nextZ = THREE.MathUtils.clamp(player.position.z + direction.z * speed, -3.8, 4.25);
          if (!collidesWithStation(nextX, nextZ)) {
            player.position.set(nextX, 0, nextZ);
          } else if (!collidesWithStation(nextX, player.position.z)) {
            player.position.x = nextX;
          } else if (!collidesWithStation(player.position.x, nextZ)) {
            player.position.z = nextZ;
          }
          targetRotation = Math.atan2(direction.x, direction.z);
        }
        const turnDelta = Math.atan2(Math.sin(targetRotation - player.rotation.y), Math.cos(targetRotation - player.rotation.y));
        player.rotation.y += turnDelta * (1 - Math.exp(-10 * delta));

        const walkCycle = walking ? Math.sin(clock.elapsedTime * 10) * 0.42 : 0;
        legs[0].rotation.x = walkCycle;
        legs[1].rotation.x = -walkCycle;

        nearestSwitch = findNearbySwitch();
        updatePrompt(nearestSwitch);

        const cameraDistance = 8.5;
        const horizontalDistance = Math.cos(cameraPitch) * cameraDistance;
        cameraDestination.set(
          THREE.MathUtils.clamp(player.position.x + Math.sin(cameraYaw) * horizontalDistance, -10.45, 10.45),
          player.position.y + 1.3 + Math.sin(cameraPitch) * cameraDistance,
          THREE.MathUtils.clamp(player.position.z + Math.cos(cameraYaw) * horizontalDistance, -12.45, 12.45)
        );
        cameraTarget.set(
          player.position.x - Math.sin(cameraYaw) * 1.25,
          1.15,
          player.position.z - Math.cos(cameraYaw) * 1.25
        );
        camera.position.lerp(cameraDestination, 1 - Math.exp(-4.2 * delta));
        camera.lookAt(cameraTarget);

        try {
          renderer.render(scene, camera);
        } catch (error) {
          window.cancelAnimationFrame(animationFrame);
          safelyDisposeRenderer();
          showFallback(error);
        }
      };

      let animationFrame;
      const runFrame = () => {
        animationFrame = window.requestAnimationFrame(runFrame);
        try {
          animate();
        } catch (error) {
          window.cancelAnimationFrame(animationFrame);
          safelyDisposeRenderer();
          showFallback(error);
        }
      };

      logicStage.hidden = false;
      logicStageLoading.hidden = true;
      logicInstructions.hidden = false;
      attachGameNotes();
      resizeRenderer();
      window.addEventListener("resize", resizeRenderer);
      window.addEventListener("blur", () => {
        moveKeys.clear();
        setLabWalkingSound(false);
      });
      window.addEventListener("logic-lab:statechange", (event) => renderGateState(event.detail));
      document.addEventListener("keydown", (event) => {
        if (logicInstructions.hidden) {
          return;
        }
        if (event.key === "Escape") {
          event.preventDefault();
        }
        if (event.key === "Tab") {
          event.preventDefault();
          logicStartButton.focus();
        }
      });

      logicStage.addEventListener("keydown", (event) => {
        if (!gameStarted) {
          return;
        }
        const key = event.key.toLowerCase();
        if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
          event.preventDefault();
          moveKeys.add(key);
        } else if (key === "e" && !event.repeat) {
          event.preventDefault();
          interactNearby();
        }
      });
      document.addEventListener("keyup", (event) => {
        if (gameStarted) {
          moveKeys.delete(event.key.toLowerCase());
          if (moveKeys.size === 0) {
            setLabWalkingSound(false);
          }
        }
      });
      logicCanvas.addEventListener("pointerdown", (event) => {
        logicCanvas.focus({ preventScroll: true });
        if (event.button !== undefined && event.button !== 0) {
          return;
        }
        dragging = true;
        draggedPointer = false;
        dragX = event.clientX;
        dragY = event.clientY;
        logicCanvas.setPointerCapture(event.pointerId);
      });
      logicCanvas.addEventListener("pointermove", (event) => {
        if (!dragging || !gameStarted) {
          return;
        }
        const deltaX = event.clientX - dragX;
        const deltaY = event.clientY - dragY;
        if (Math.abs(deltaX) + Math.abs(deltaY) > 2) {
          draggedPointer = true;
          cameraYaw = THREE.MathUtils.clamp(cameraYaw - deltaX * 0.006, -maxCameraYaw, maxCameraYaw);
          cameraPitch = THREE.MathUtils.clamp(cameraPitch + deltaY * 0.0045, 0.08, 0.48);
        }
        dragX = event.clientX;
        dragY = event.clientY;
      });
      const finishPointerDrag = (event) => {
        if (dragging && draggedPointer) {
          suppressCanvasClick = true;
        }
        dragging = false;
        if (logicCanvas.hasPointerCapture(event.pointerId)) {
          logicCanvas.releasePointerCapture(event.pointerId);
        }
      };
      logicCanvas.addEventListener("pointerup", finishPointerDrag);
      logicCanvas.addEventListener("pointercancel", (event) => {
        finishPointerDrag(event);
        suppressCanvasClick = false;
      });
      logicCanvas.addEventListener("click", (event) => {
        if (suppressCanvasClick) {
          suppressCanvasClick = false;
          return;
        }
        const bounds = logicCanvas.getBoundingClientRect();
        pointer.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
        pointer.y = -((event.clientY - bounds.top) / bounds.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hit = raycaster.intersectObjects(switchTargets, false)[0];
        if (hit) {
          inputFromMesh(hit.object);
        }
      });
      logicCanvas.addEventListener("webglcontextlost", (event) => {
        event.preventDefault();
        window.cancelAnimationFrame(animationFrame);
        safelyDisposeRenderer();
        showFallback(new Error("The browser lost the 3D lab graphics context."));
      });

      logicStage.addEventListener("click", (event) => {
        const control = event.target.closest("[data-stage-input]");
        const readout = control?.closest("[data-stage-gate]");
        if (!control || !readout) {
          return;
        }
        window.dispatchEvent(new CustomEvent("logic-lab:input", {
          detail: {
            gate: readout.dataset.stageGate,
            input: control.dataset.stageInput,
            isOn: control.getAttribute("aria-pressed") !== "true"
          }
        }));
      });

      logicFallbackGrid.hidden = true;
      if (logicFallbackActions) {
        logicFallbackActions.hidden = true;
      }
      stationPositions.forEach(({ gate }) => renderGateState(gateStateFromControls(gate)));
      logicStartButton.focus({ preventScroll: true });
      runFrame();
    } catch (error) {
      safelyDisposeRenderer();
      showFallback(error);
    }
  };

  const waitForDomReady = () => {
    if (document.readyState !== "loading") {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      document.addEventListener("DOMContentLoaded", resolve, { once: true });
    });
  };

  const waitForStageDimensions = () => new Promise((resolve) => {
    const checkDimensions = () => {
      const { width, height } = logicStageViewport.getBoundingClientRect();
      if (width > 0 && height > 0) {
        resolve();
        return;
      }
      window.requestAnimationFrame(checkDimensions);
    };
    checkDimensions();
  });

  const loadThreeScript = () => new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const fail = (error) => {
      script.remove();
      reject(error);
    };

    script.src = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";
    script.async = true;
    script.crossOrigin = "anonymous";
    script.onload = () => {
      if (window.THREE) {
        resolve();
      } else {
        fail(new Error("Three.js loaded without exposing its global API."));
      }
    };
    script.onerror = () => fail(new Error("Three.js did not load from the CDN."));
    document.head.append(script);
  });

  const loadThreeWithRetry = async () => {
    let lastError;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      if (window.THREE) {
        return;
      }
      try {
        await loadThreeScript();
        return;
      } catch (error) {
        lastError = error;
        if (attempt < 2) {
          await new Promise((resolve) => window.setTimeout(resolve, 150 * (attempt + 1)));
        }
      }
    }
    throw lastError || new Error("Three.js could not be loaded.");
  };

  const bootLogicLab = async () => {
    try {
      await waitForDomReady();
      await waitForStageDimensions();
      await loadThreeWithRetry();
      await waitForStageDimensions();
      startLogicLab();
    } catch (error) {
      showFallback(error);
    }
  };

  bootLogicLab();
}
