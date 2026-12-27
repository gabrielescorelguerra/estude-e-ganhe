import { geoCentroid, geoMercator, geoPath, type GeoPath, type GeoProjection } from 'd3-geo';
import type { GeoFC } from '../data/loader';

export interface Forma { id: string; d: string; c: [number, number]; b: [[number, number], [number, number]] }
/** contorno de cada estado num quadro de 400 × 400; preenchido uma vez, antes da primeira tela */
export const FORMAS: Forma[] = [];
let cam: GeoPath | null = null;

export function prepararFormas(fc: GeoFC) {
  if (FORMAS.length) return;
  const proj: GeoProjection = geoMercator().fitExtent([[6, 6], [394, 394]], fc);
  cam = geoPath(proj);
  // o centro do Amapá em esfera cai fora do desenho: ali vale o centro do contorno
  for (const f of fc.features) FORMAS.push({ id: f.properties.id, d: cam(f) ?? '', c: f.properties.id === 'AP' ? cam.centroid(f) : (proj(geoCentroid(f)) as [number, number]), b: cam.bounds(f) });
}
export const forma = (uf: string) => FORMAS.find((f) => f.id === uf);
/** desenha os municípios na mesma escala do mapa do país */
export const contornos = (fc: GeoFC) => fc.features.map((f) => ({ id: f.properties.id, d: cam?.(f) ?? '' }));

const ARTIGO: Record<string, string> = {
  AC: 'o Acre', AL: 'Alagoas', AP: 'o Amapá', AM: 'o Amazonas', BA: 'a Bahia', CE: 'o Ceará', DF: 'o Distrito Federal', ES: 'o Espírito Santo', GO: 'Goiás',
  MA: 'o Maranhão', MT: 'o Mato Grosso', MS: 'o Mato Grosso do Sul', MG: 'Minas Gerais', PA: 'o Pará', PB: 'a Paraíba', PR: 'o Paraná', PE: 'Pernambuco', PI: 'o Piauí',
  RJ: 'o Rio de Janeiro', RN: 'o Rio Grande do Norte', RS: 'o Rio Grande do Sul', RO: 'Rondônia', RR: 'Roraima', SC: 'Santa Catarina', SP: 'São Paulo', SE: 'Sergipe', TO: 'o Tocantins',
};
export const comArtigo = (uf: string) => ARTIGO[uf] ?? uf;
