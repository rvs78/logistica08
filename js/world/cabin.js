// Vista del conductor. Coordenades locals de l'ambulància (+Z endavant, +X a l'esquerra).
import * as THREE from 'three';

export function makeCabin() {
  const group = new THREE.Group();
  const plastic = new THREE.MeshStandardMaterial({ color: '#232935', roughness: .88, emissive: '#111722' });
  const rubber = new THREE.MeshStandardMaterial({ color: '#151923', roughness: .8, emissive: '#0c111a' });
  const trim = new THREE.MeshStandardMaterial({ color: '#666e78', roughness: .52, metalness: .45 });
  const box = (w, h, d, x, y, z, mat, parent = group) => {
    const obj = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    obj.position.set(x, y, z); parent.add(obj);
    return obj;
  };
  // Muntants i davantal, per sota de la línia de visió de la carretera.
  for (const x of [-1, 1]) box(.078, 1.65, .1, x * 1.04, 2.03, 1.6, plastic).rotation.x = -.35;
  box(2.15, .12, .48, 0, 2.64, 1.24, rubber);
  box(2.12, .56, .88, 0, 1.125, 1.56, plastic);
  box(2.15, .06, .92, 0, 1.405, 1.56, rubber);
  box(2.1, .018, .02, 0, 1.369, 1.115, trim);
  // Sortides d'aire i comandaments de la consola.
  box(.445, .178, .2, -.107, 1.398, 1.36, plastic);
  for (const x of [-.212, -.002]) {
    box(.16, .084, .014, x, 1.43, 1.254, trim);
    box(.15, .076, .012, x, 1.43, 1.246, rubber);
    for (let k = -1; k <= 1; k++) box(.14, .006, .012, x, 1.43 + k * .018, 1.236, plastic);
    box(.018, .01, .012, x, 1.43, 1.228, trim);
  }
  box(.03, .03, .012, -.107, 1.43, 1.254, new THREE.MeshBasicMaterial({ color: '#b41c20' }));

  // El volant gira sobre l'eix de la columna, incloent-hi els radis i el botó central.
  const column = new THREE.Group(), wheel = new THREE.Group();
  column.position.set(.45, 1.59, .98); column.rotation.x = .27;
  column.add(wheel); group.add(column);
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(.205, .021, 12, 48), rubber));
  box(.396, .038, .034, 0, 0, 0, plastic, wheel);
  box(.045, .18, .04, 0, -.106, 0, plastic, wheel);
  box(.32, .009, .008, 0, -.012, -.018, trim, wheel);
  box(.14, .095, .06, 0, -.006, -.012, rubber, wheel);
  box(.055, .009, .003, 0, .003, -.043, trim, wheel);

  // La mateixa velocitat i el mateix estat de marxa que al model físic.
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 192;
  const c = canvas.getContext('2d');
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
  const display = new THREE.Mesh(new THREE.PlaneGeometry(.46, .1725), new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  display.rotation.set(.32, Math.PI, 0); display.position.set(.45, 1.55, 1.29);
  group.add(display);
  box(.495, .21, .08, .45, 1.532, 1.34, rubber).rotation.x = .32;
  box(.53, .028, .23, .45, 1.652, 1.37, plastic).rotation.x = .08;
  let previous;
  const update = (car, siren) => {
    wheel.rotation.z = -car.steer * 1.6;
    const speed = car.kmh, gear = car.v < -.14 ? 'R' : car.v > .14 ? 'D' : 'N';
    const state = speed + gear + siren;
    if (previous === state) return;
    previous = state;
    c.fillStyle = '#06101a'; c.fillRect(0, 0, 512, 192);
    c.textAlign = 'center';
    c.font = 'bold 92px Arial'; c.fillStyle = '#ffffff'; c.fillText(speed, 256, 112);
    c.font = 'bold 28px Arial'; c.fillStyle = '#b8d2de'; c.fillText('km/h', 256, 144);
    c.lineWidth = 12; c.lineCap = 'round';
    const arc = (level, color) => {
      c.strokeStyle = color; c.beginPath();
      c.arc(103, 99, 68, .75 * Math.PI, (.75 + 1.5 * level) * Math.PI); c.stroke();
    };
    arc(1, '#3c5365'); if (speed) arc(speed / 80, '#5fc6ff');
    c.font = 'bold 58px Arial'; c.fillStyle = gear === 'R' ? '#ffd250' : '#f1f5ff'; c.fillText(gear, 103, 120);
    c.fillStyle = siren ? '#5fc6ff' : '#7695ad';
    c.font = 'bold 42px Arial'; c.fillText('SVB', 404, 96);
    c.font = 'bold 25px Arial'; c.fillText(siren ? 'SIRENA' : '0512', 404, 133);
    map.needsUpdate = true;
  };
  return { group, update };
}
