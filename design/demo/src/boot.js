// loads three.js and its model loader from the text embedded in this page (no network)
const { THREE, GLTFLoader, SkeletonUtils } = await (async () => {
  const text = (id) => JSON.parse(document.getElementById(id).textContent);
  const url = (code) => URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
  const core = url(text('three-core'));
  const three = url(text('three-module').replace(/(['"])\.\/three\.core\.js\1/g, JSON.stringify(core)));
  const fix = (code, extra = {}) => {
    let c = code.replace(/from\s+(['"])three\1/g, 'from ' + JSON.stringify(three));
    for (const k in extra) c = c.split(k).join(extra[k]);
    return c;
  };
  const bgu = url(fix(text('three-bgu')));
  const skel = url(fix(text('three-skel')));
  const gltf = url(fix(text('three-gltf'), { "'../utils/BufferGeometryUtils.js'": JSON.stringify(bgu), "'../utils/SkeletonUtils.js'": JSON.stringify(skel) }));
  const [T, G, S] = await Promise.all([import(three), import(gltf), import(skel)]);
  return { THREE: T, GLTFLoader: G.GLTFLoader, SkeletonUtils: S };
})();
