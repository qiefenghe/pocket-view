/* Offline anatomical mesh viewer. Depends on local three.js and OrbitControls (r128). */
(function () {
  'use strict';

  window.makeMeshViewer = function makeMeshViewer(container) {
    const T = window.THREE;
    if (!T || !T.OrbitControls) throw new Error('未能载入三维显示组件。');
    const renderer = new T.WebGLRenderer({antialias: true, alpha: false});
    if (!renderer.capabilities.isWebGL2 && !renderer.extensions.has('OES_element_index_uint')) {
      renderer.dispose();
      throw new Error('当前浏览器不支持此三维模型所需的 32 位索引。');
    }
    renderer.setClearColor(0x0b1923);
    const canvas = renderer.domElement;
    canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;cursor:grab;';
    canvas.setAttribute('aria-label', '三维模型。拖动旋转，右键拖动平移，滚轮或双指缩放。');
    container.appendChild(canvas);
    const scene = new T.Scene();
    const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 16);
    camera.up.set(0, 0, 1);
    camera.position.set(0, -8, 0);
    const controls = new T.OrbitControls(camera, canvas);
    controls.minZoom = 0.2;
    controls.maxZoom = 30;
    controls.rotateSpeed = 0.70;
    controls.zoomSpeed = 1.55;
    controls.screenSpacePanning = true;
    controls.addEventListener('start', () => { canvas.style.cursor = 'grabbing'; });
    controls.addEventListener('end', () => { canvas.style.cursor = 'grab'; });

    // Use a camera-relative soft key light. Keep each vertex's display RGB
    // independent of lighting and handle either triangle winding on open shells.
    const material = new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { radius: {value: 1} },
      vertexShader: [
        'varying vec3 surfaceNormal, albedo;',
        'varying float depth;',
        'void main() {',
        '  vec4 p = modelViewMatrix * vec4(position, 1.0);',
        '  surfaceNormal = normalMatrix * normal;',
        '  depth = -p.z;',
        '  #ifdef USE_COLOR',
        '    albedo = color;',
        '  #else',
        '    albedo = vec3(0.953, 0.919, 0.841);',
        '  #endif',
        '  gl_Position = projectionMatrix * p;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'varying vec3 surfaceNormal, albedo;',
        'varying float depth;',
        'uniform float radius;',
        'void main() {',
        '  vec3 n = normalize(surfaceNormal * (gl_FrontFacing ? 1.0 : -1.0) + vec3(0.0, 0.0, 0.00001));',
        '  vec3 key = normalize(vec3(-0.55, 0.76, 0.90));',
        '  float diffuse = max(0.0, dot(n, key));',
        '  float fill = max(0.0, dot(n, normalize(vec3(0.8, -0.15, 0.55))));',
        '  float edge = max(0.0, dot(n, normalize(vec3(0.63, 0.83, -0.17))));',
        '  float spec = pow(max(0.0, dot(n, normalize(key + vec3(0., 0., 1.)))), 36.0);',
        '  float shade = 0.32 + 0.45*diffuse + 0.18*fill + 0.16*max(n.z, 0.0);',
        '  float cue = clamp(0.92 + 0.13 * (8.0 - depth / radius), 0.70, 1.05);',
        '  vec3 rgb = albedo * shade + vec3(0.74, 0.85, 1.0) * (0.24*edge*edge) + 0.07*spec;',
        '  gl_FragColor = vec4(rgb * cue, 1.0);',
        '}'
      ].join('\n')
    });

    // The registered shell shares the base mesh's transform. Both faces
    // contribute a light cyan tint, with greater opacity at grazing angles.
    const shellMaterial = new T.ShaderMaterial({
      side: T.DoubleSide, transparent: true, depthWrite: false,
      uniforms: { strength: {value: 0.25} },
      vertexShader: material.vertexShader,
      fragmentShader: [
        'varying vec3 surfaceNormal, albedo;',
        'uniform float strength;',
        'void main() {',
        '  vec3 n = normalize(surfaceNormal + vec3(0.0, 0.0, 0.00001));',
        '  float rim = pow(max(0.0, 1.0 - abs(n.z)), 1.5);',
        '  vec3 tint = mix(vec3(0.34, 0.80, 0.87), vec3(0.76, 1.0, 1.0), rim);',
        '  float alpha = strength * mix(0.36 + 0.64 * rim, 1.0, strength * strength);',
        '  gl_FragColor = vec4(tint, alpha);',
        '}'
      ].join('\n')
    });
    let model = null, shell = null, frame = 0, disposed = false;
    let fitWidth = 2, fitHeight = 2;
    function invalidate() {
      if (disposed || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!disposed) renderer.render(scene, camera);
      });
    }
    function resize() {
      if (disposed) return;
      const w = container.clientWidth, h = container.clientHeight;
      if (!w || !h) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4000000 / (w * h)));
      renderer.setDrawingBufferSize(w, h, ratio);
      const half = Math.max(fitHeight, fitWidth * h / w) * 0.565;
      camera.top = half;
      camera.bottom = -half;
      camera.right = half * w / h;
      camera.left = -camera.right;
      camera.updateProjectionMatrix();
      invalidate();
    }
    const observer = window.ResizeObserver ? new ResizeObserver(resize) : null;
    if (observer) observer.observe(container);
    window.addEventListener('resize', resize);
    controls.addEventListener('change', invalidate);
    canvas.addEventListener('webglcontextrestored', invalidate);

    // Patient right = -X. Pole offsets keep the anterior (-Y) edge uppermost.
    const directions = {
      front: [0, -1, 0], right: [-1, 0, 0], left: [1, 0, 0],
      top: [0, 0.00001, 1], bottom: [0, -0.00001, -1],
      oblique: [0.53, -1, 0.32]
    };
    function view(name) {
      if (!model || disposed) return;
      const geometry = model.geometry;
      const center = geometry.boundingSphere.center;
      const r = material.uniforms.radius.value;
      const dir = new T.Vector3().fromArray(directions[name] || directions.oblique).normalize();
      const x = new T.Vector3().crossVectors(camera.up, dir).normalize();
      const y = new T.Vector3().crossVectors(dir, x).normalize();
      // Fit the actual projected surface, including cropped or asymmetric volumes.
      const p = geometry.attributes.position.array;
      let loX = Infinity, hiX = -Infinity, loY = Infinity, hiY = -Infinity;
      for (let i = 0; i < p.length; i += 3) {
        const a = p[i]*x.x + p[i+1]*x.y + p[i+2]*x.z;
        const b = p[i]*y.x + p[i+1]*y.y + p[i+2]*y.z;
        if (a < loX) loX = a;
        if (a > hiX) hiX = a;
        if (b < loY) loY = b;
        if (b > hiY) hiY = b;
      }
      fitWidth = Math.max(hiX - loX, r * 0.01);
      fitHeight = Math.max(hiY - loY, r * 0.01);
      controls.target.copy(center)
        .addScaledVector(x, (loX + hiX) / 2 - center.dot(x))
        .addScaledVector(y, (loY + hiY) / 2 - center.dot(y));
      camera.position.copy(controls.target).addScaledVector(dir, 8*r);
      camera.near = r * 0.01;
      camera.far = r * 16;
      camera.zoom = 1;
      controls.update();
      resize();
    }
    function reset() { view('oblique'); }
    function setOpacity(value) {
      const strength = Number(value);
      if (disposed || !Number.isFinite(strength)) return;
      shellMaterial.uniforms.strength.value = Math.max(0, Math.min(1, strength));
      if (shell) {
        shell.visible = strength > 0;
        invalidate();
      }
    }
    function clearModel() {
      if (shell) {
        scene.remove(shell);
        shell.geometry.dispose();
        shell = null;
      }
      if (!model) return;
      scene.remove(model);
      model.geometry.dispose();
      model = null;
    }
    function makeGeometry(mesh) {
      const {positions, indices, colors} = mesh;
      if (!positions || !indices || !positions.length || !indices.length ||
          positions.length % 3 || indices.length % 3 || (colors && colors.length !== positions.length)) {
        throw new Error('模型的顶点、三角形或颜色数据不完整。');
      }
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.BufferAttribute(positions, 3));
      geometry.setIndex(new T.BufferAttribute(indices, 1));
      if (colors) geometry.setAttribute('color', new T.BufferAttribute(colors, 3));
      geometry.computeBoundingSphere();
      const r = geometry.boundingSphere.radius;
      if (!Number.isFinite(r) || r <= 0) {
        geometry.dispose();
        throw new Error('三维模型的坐标范围无效。');
      }
      geometry.computeVertexNormals();
      return geometry;
    }
    function load(mesh) {
      if (disposed) return;
      const geometry = makeGeometry(mesh);
      let overlay;
      try {
        if (mesh.overlay) overlay = makeGeometry(mesh.overlay);
      } catch (error) {
        geometry.dispose();
        throw error;
      }
      clearModel();
      material.uniforms.radius.value = geometry.boundingSphere.radius;
      if (material.vertexColors !== !!mesh.colors) {
        material.vertexColors = !!mesh.colors;
        material.needsUpdate = true;
      }
      model = new T.Mesh(geometry, material);
      scene.add(model);
      if (overlay) {
        shell = new T.Mesh(overlay, shellMaterial);
        shell.visible = shellMaterial.uniforms.strength.value > 0;
        scene.add(shell);
      }
      reset();
    }
    function dispose() {
      if (disposed) return;
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      if (observer) observer.disconnect();
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('webglcontextrestored', invalidate);
      controls.removeEventListener('change', invalidate);
      controls.dispose();
      clearModel();
      material.dispose();
      shellMaterial.dispose();
      renderer.dispose();
      canvas.remove();
    }
    resize();
    return {load, reset, view, setOpacity, dispose};
  };
}());
