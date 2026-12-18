export const halls = [
  ["Frontier Hall", "Independent", 450],
  ["Regent Theatre", "Regional", 1800],
  ["The Meridian", "National", 8000],
  ["Crown Stadium", "Global", 58000],
];
export const cameras = [
  "Hard camera",
  "Entrance",
  "Ringside",
  "Wide",
  "Upper deck",
  "Opening crane",
];
export const names = ["Atlas", "Frontier"];
export const colors = ["#59dffa", "#ff714d"];
export const events = ["Renegade TV", "The Grand Stage"];
export const logo = (b) =>
  "branding/" + names[b].toLowerCase() + "-wrestling-emblem.svg";
export const art = (p) =>
  "assets/mpr2-tv/" + (p ? "the-grand-stage" : "renegade-tv") + ".jpg";
export const plate = (t, b, p, c) =>
  "frames/" + [t, b, p, c].join("") + ".webp";
export async function identity(b, p, url) {
  const load = async (path) => {
    const i = new Image();
    i.src = url(path);
    await i.decode();
    return i;
  };
  return {
    name: names[b],
    accent: colors[b],
    event: events[p],
    logo: await load(logo(b)),
    art: await load(art(p)),
  };
}
