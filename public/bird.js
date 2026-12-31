/* The phoenix on the public pages, half graphite and half fire: <div class="fx-net" data-bird="<shift>">. The links are the ones
   app/js/fenix.js finds in the syllabus, written here because the content is only served with a session. */
import { phoenix } from './phoenix.js';
const links = [[0,1],[0,2],[0,3],[0,5],[0,12],[0,13],[0,16],[1,4],[1,5],[1,14],[2,5],[3,14],[3,23],[4,5],[4,6],[4,7],[4,13],[4,14],[4,22],[5,14],[5,22],[6,14],[6,21],[7,8],[7,14],[7,23],[8,9],[8,22],[9,10],[9,14],[9,19],[9,21],[10,14],[10,20],[11,14],[11,21],[12,16],[12,17],[13,14],[13,21],[14,22],[14,23],[15,17],[16,17],[16,22],[17,18],[17,22],[18,19],[20,21],[22,23]];
const nodes = Array.from({ length: 24 }, () => ({ title: '', lit: 0.5 }));
for (const el of document.querySelectorAll('[data-bird]')) phoenix(el, { nodes, links, shift: () => (innerWidth > 860 ? Number(el.dataset.bird) : 0), zoom: Number(el.dataset.zoom) || 1 }).catch(() => {});
