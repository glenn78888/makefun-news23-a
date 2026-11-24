// A world map drawn in code: simplified continent outlines, projected with a
// plain equirectangular projection, with a numbered pin for every story.
//
// Nothing is downloaded; the outlines below are hand-written coarse polygons
// in longitude/latitude, enough to place the pins of the day.

const LAND = [
  // North America
  [[-168, 66], [-160, 71], [-140, 70], [-125, 70], [-100, 73], [-85, 70], [-80, 63],
   [-64, 60], [-55, 52], [-65, 45], [-70, 42], [-75, 35], [-81, 25], [-88, 30],
   [-97, 26], [-105, 22], [-110, 24], [-115, 30], [-124, 40], [-124, 48], [-135, 58],
   [-150, 60], [-160, 58]],
  // Central America
  [[-105, 22], [-95, 16], [-88, 16], [-83, 9], [-77, 8], [-83, 15], [-90, 18], [-97, 20]],
  // South America
  [[-81, 8], [-75, 11], [-60, 10], [-52, 5], [-44, -2], [-35, -6], [-39, -15], [-48, -25],
   [-53, -34], [-58, -38], [-62, -40], [-65, -45], [-68, -52], [-70, -55], [-75, -50],
   [-73, -40], [-71, -30], [-70, -18], [-76, -14], [-81, -6], [-80, 0], [-78, 2]],
  // Greenland
  [[-45, 60], [-52, 68], [-58, 75], [-45, 83], [-25, 82], [-20, 70], [-30, 62]],
  // Europe
  [[-10, 36], [-9, 43], [-2, 43], [-1, 48], [2, 51], [4, 53], [8, 54], [10, 57], [13, 55],
   [19, 54], [21, 56], [24, 60], [28, 60], [30, 65], [25, 71], [15, 69], [10, 63], [5, 60],
   [8, 57], [3, 52], [-5, 48], [-10, 43]],
  // Africa
  [[-17, 15], [-16, 22], [-10, 28], [0, 32], [10, 34], [20, 32], [32, 31], [35, 24],
   [39, 15], [43, 11], [51, 12], [48, 5], [41, -2], [40, -10], [35, -20], [32, -26],
   [27, -34], [20, -35], [18, -30], [14, -22], [12, -16], [9, -1], [3, 5], [-4, 5], [-13, 9]],
  // Asia
  [[30, 70], [60, 73], [75, 73], [100, 76], [130, 73], [160, 70], [170, 66], [178, 65],
   [170, 60], [160, 58], [155, 50], [142, 45], [135, 35], [129, 35], [122, 30], [120, 22],
   [108, 18], [105, 10], [100, 8], [98, 16], [92, 21], [88, 21], [80, 15], [77, 8], [72, 20],
   [68, 24], [62, 25], [57, 25], [52, 28], [45, 30], [40, 36], [30, 36], [28, 41], [23, 38],
   [20, 40], [15, 38], [12, 45], [8, 44], [3, 42], [-2, 36]],
  // Japan
  [[130, 31], [135, 34], [140, 36], [142, 40], [141, 45], [138, 37], [133, 34]],
  // Australia
  [[113, -22], [114, -34], [129, -32], [138, -35], [147, -38], [150, -37], [153, -28],
   [146, -19], [142, -11], [136, -12], [130, -12], [125, -14], [122, -17]],
  // New Zealand
  [[173, -35], [178, -38], [176, -41], [171, -44], [167, -46], [166, -44], [172, -40]],
  // Madagascar
  [[43, -12], [50, -15], [50, -25], [45, -25], [43, -18]],
  // Indonesia and the Philippines, roughly
  [[95, 5], [104, 2], [106, -6], [114, -8], [120, -9], [128, -8], [132, -4], [126, 1], [116, 3], [104, 2]],
  [[120, 18], [125, 13], [124, 6], [121, 6], [119, 14]],
  // Iceland
  [[-24, 65], [-14, 65], [-14, 66], [-22, 66]],
  // Sri Lanka
  [[80, 9], [82, 7], [81, 6], [80, 8]],
];

const WIDTH = 316;
const HEIGHT = 140;
const LON_MIN = -180;
const LON_MAX = 180;
const LAT_MAX = 80;
const LAT_MIN = -60;

function project(lon, lat) {
  const x = ((lon - LON_MIN) / (LON_MAX - LON_MIN)) * WIDTH;
  const y = ((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * HEIGHT;
  return [x, y];
}

function polygon(points) {
  return points
    .map(([lon, lat], i) => {
      const [x, y] = project(lon, lat);
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ") + " Z";
}

/**
 * Builds the map SVG.
 *
 * @param {Array} items  the day's items, each with n, lat, lon and a region colour
 * @param {Object} colours  region id to hex colour
 */
export function mapSvg(items, colours) {
  const land = LAND.map((points) => `<path d="${polygon(points)}"/>`).join("");

  const graticule = [];
  for (let lon = -180; lon <= 180; lon += 30) {
    const [x] = project(lon, 0);
    graticule.push(`<line x1="${x.toFixed(1)}" y1="0" x2="${x.toFixed(1)}" y2="${HEIGHT}"/>`);
  }
  for (let lat = -60; lat <= 80; lat += 20) {
    const [, y] = project(0, lat);
    graticule.push(`<line x1="0" y1="${y.toFixed(1)}" x2="${WIDTH}" y2="${y.toFixed(1)}"/>`);
  }

  const pins = items
    .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lon))
    .map((item) => {
      const [x, y] = project(item.lon, item.lat);
      const fill = colours[item.region] ?? "#16130f";
      return (
        `<g class="pin"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6" fill="${fill}"/>` +
        `<text x="${x.toFixed(1)}" y="${(y + 2.4).toFixed(1)}">${item.n}</text></g>`
      );
    })
    .join("");

  return (
    `<svg viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}" ` +
    `class="worldmap" xmlns="http://www.w3.org/2000/svg">` +
    `<rect width="${WIDTH}" height="${HEIGHT}" fill="#f7f3e9"/>` +
    `<g class="grat">${graticule.join("")}</g>` +
    `<g class="land">${land}</g>` +
    `<g class="pins">${pins}</g>` +
    `</svg>`
  );
}
