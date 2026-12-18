import type { RoomChapter, RoomSpot } from "./type";

export const chapters: RoomChapter[] = [
  {
    id: "overview", label: "The room", subtitle: "HAU TRAN / WEB DEVELOPER", title: "Welcome to my room.",
    caption: "", techniques: [],
    camera: [11.8, 9.4, 13.6], target: [0, 1.15, 0],
  },
  {
    id: "desk", label: "Desk", subtitle: "01 / THE DESK", title: "Where the code happens.",
    caption: "The monitor and the laptop show canvas textures drawn at runtime, not screenshots. All 64 keys on the keyboard are one InstancedMesh, and the PC under the desk is built part by part behind its glass panel.",
    techniques: ["CanvasTexture", "InstancedMesh"],
    camera: [.65, 3.05, 1.75], target: [-3.2, 1.55, -.55],
  },
  {
    id: "collection", label: "Collection", subtitle: "02 / THE COLLECTION", title: "46 figures, four draw calls.",
    caption: "Every figure is spheres, boxes and cones packed into one InstancedMesh per shape. Hover to find one, click to take it off the shelf.",
    techniques: ["InstancedMesh", "Raycaster", "Custom outline shader"],
    camera: [2.8, 3.2, 3.6], target: [-.25, 1.65, -2.4],
  },
  {
    id: "keepsakes", label: "Keepsakes", subtitle: "03 / KEEPSAKES", title: "Things I keep close.",
    caption: "A Gear 5 poster split across five frames, Goku’s gi, Luffy’s straw hat and a Leaf headband — all modelled in code, no model files.",
    techniques: ["Procedural geometry", "Texture atlas"],
    camera: [7.6, 5.7, 6.7], target: [1.8, 1.15, -1],
  },
  {
    id: "corgi", label: "Say hi", subtitle: "04 / SAY HI", title: "Meet the corgi.",
    caption: "It follows your cursor around the floor — tap the floor on a phone. Leave it alone for a while and it falls asleep.",
    techniques: ["Plane raycast", "Damped steering"],
    camera: [7.2, 5.7, 8.9], target: [.6, .9, .6],
  },
];

export const spotLabels: Record<RoomSpot, string> = {
  desk: "The desk",
  collection: "The collection",
  keepsakes: "Keepsakes",
  corgi: "The corgi — say hi",
};
