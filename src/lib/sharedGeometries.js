import * as THREE from 'three';

export const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
export const UNIT_CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
export const UNIT_ICO = new THREE.IcosahedronGeometry(0.5, 1);

export const GEOS = { box: UNIT_BOX, cyl: UNIT_CYL, ico: UNIT_ICO };
