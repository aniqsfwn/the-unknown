export type InteractId =
  | "host" | "board" | "notebook" | "case_file" | "intake_photo" | "cabinet" | "drawer" | "seal_note" | "clock"
  | "terminal" | "stills" | "monitor" | "newspaper" | "chamber" | "final" | "window" | "coat";

export type Vec3 = [number, number, number];
export type FocusPose = { position: Vec3; target: Vec3 };

export type InteractInfo = { verb: string; label: string; important?: boolean };

export const ROOM = { width: 9, depth: 7, height: 3.2 };
export const SPAWN: Vec3 = [1.6, 1, 2.6];
export const SPAWN_YAW = 0.35;

export const INTERACTIONS: Record<InteractId, InteractInfo> = {
  host: { verb: "Question", label: "the Warden", important: true },
  board: { verb: "Review", label: "evidence board", important: true },
  notebook: { verb: "Open", label: "your notebook" },
  case_file: { verb: "Read", label: "case file", important: true },
  intake_photo: { verb: "Examine", label: "intake photograph", important: true },
  cabinet: { verb: "Open", label: "filing cabinet", important: true },
  drawer: { verb: "Inspect", label: "locked drawer", important: true },
  seal_note: { verb: "Read", label: "note", important: true },
  clock: { verb: "Examine", label: "wall clock" },
  terminal: { verb: "Use", label: "lab terminal", important: true },
  stills: { verb: "Examine", label: "security stills", important: true },
  monitor: { verb: "Watch", label: "security feed" },
  newspaper: { verb: "Read", label: "newspaper clipping" },
  chamber: { verb: "Examine", label: "containment chamber" },
  final: { verb: "Make", label: "your final conclusion", important: true },
  window: { verb: "Look", label: "outside" },
  coat: { verb: "Check", label: "coat pockets" },
};

export const LAYOUT = {
  chamber: [0, 0, -2.35] as Vec3,
  host: [-2.35, 0, -2.25] as Vec3,
  final: [1.45, 0, -1.55] as Vec3,
  board: [-4.47, 1.6, -0.2] as Vec3,
  cabinet: [-4.05, 0, 2.35] as Vec3,
  desk: [3.85, 0, 0] as Vec3,
  window: [4.49, 1.65, -1.1] as Vec3,
  securityTable: [3.55, 0, -2.75] as Vec3,
  clock: [2.35, 2.35, -3.47] as Vec3,
  shelves: [-1.9, 0, 3.32] as Vec3,
  door: [2.4, 0, 3.49] as Vec3,
  coat: [3.85, 0, 3.05] as Vec3,
  counter: [0, 2.72, -3.46] as Vec3,
};

export const FOCUS: Partial<Record<InteractId | "reveal" | "final_dark", FocusPose>> = {
  host: { position: [-1.35, 1.6, -0.75], target: [-2.35, 1.75, -2.25] },
  board: { position: [-2.72, 1.6, -0.78], target: [-4.47, 1.55, -0.62] },
  terminal: { position: [3.2, 1.12, 0.62], target: [3.74, 1.04, 0.62] },
  drawer: { position: [2.85, 1.05, 1.5], target: [3.45, 0.62, 1.5] },
  stills: { position: [3.37, 1.4, -1.95], target: [3.37, 0.77, -2.63] },
  final: { position: [1.0, 1.55, -0.55], target: [0.1, 1.35, -2.35] },
  reveal: { position: [0.0, 1.5, -0.35], target: [0, 1.3, -2.35] },
};

export const CASE_FILE = {
  title: "Case file 001",
  lines: [
    "Reference: K-47",
    "At 04:17 the Hollow Street laboratory lost power for ninety seconds. When the lights returned, the containment chamber was occupied.",
    "The subject is unidentified. The sensors cannot resolve its form.",
    "Assignment: determine what the subject is. The Warden system knows. Under protocol it answers twenty questions, with one word each.",
    "Evidence from the night is filed around this room. Some of it was sealed after the incident.",
  ],
};

export const DOCUMENTS: Partial<Record<InteractId, { title: string; text: string; hand?: boolean }>> = {
  seal_note: { title: "Note taped to the drawer", text: "Witness statement sealed in here.\nLock set to the minute it happened.\n— K.", hand: true },
  clock: { title: "Wall clock", text: "The clock stopped when the power went out. Its hands still read 4:17." },
  newspaper: {
    title: "Hollow Street Gazette",
    text: "LAB GOES DARK FOR NINETY SECONDS\n\nEvery light on Hollow Street flickered at once early on Tuesday. Staff at the laboratory would not say what was being studied. \"Then it was quiet,\" said a neighbour. \"Too quiet.\"",
  },
  monitor: { title: "Security feed, camera 2", text: "The feed shows the containment chamber. The picture is grainy, and the shape inside never quite comes into focus." },
  chamber: { title: "Containment chamber", text: "The glass is cold to the touch. Something inside shifts whenever you look away. Only a correct conclusion will open it." },
  window: { title: "Window", text: "Rain runs down the glass. Somewhere below, a car passes and its lights sweep across the ceiling." },
  coat: {
    title: "Your coat",
    text: "A pencil, a train ticket, and the card the lab gave you on arrival: \"Ask good questions. Waste none.\"",
    hand: true,
  },
};

export const TERMINAL_FILES = [
  { name: "ANALYSIS_K-14.LOG", decoy: "Subject: soil sample from Pier 9.\nResult: ordinary river silt.\nStatus: closed." },
  { name: "ANALYSIS_K-41.LOG", decoy: "Subject: a pocket watch.\nResult: stopped at 11:02, mainspring broken.\nStatus: closed." },
  { name: "ANALYSIS_K-47.LOG", decoy: null },
  { name: "ANALYSIS_R-47.LOG", decoy: "Subject: radio interference, roof antenna.\nResult: a loose cable.\nStatus: closed." },
  { name: "INCIDENT_0417.TXT", decoy: "Power lost   04:17:03\nPower back   04:18:33\nChamber sensor: OCCUPIED\nAnalysis filed under the case reference." },
];

export const STILLS = [
  { id: "A", time: "04:12" },
  { id: "B", time: "04:17" },
  { id: "C", time: "04:09" },
  { id: "D", time: "04:15" },
];

export type ObjectiveKey = "look" | "evidence" | "question" | "connect" | "hypothesis" | "conclude";

export const OBJECTIVES: { key: ObjectiveKey; text: string }[] = [
  { key: "look", text: "Investigate the unknown" },
  { key: "evidence", text: "Examine the evidence around the room" },
  { key: "question", text: "Question the Warden about the subject" },
  { key: "connect", text: "Connect two pieces of evidence on the board" },
  { key: "hypothesis", text: "Write a hypothesis in your notebook" },
  { key: "conclude", text: "Determine the identity of the unknown" },
];

export const QUESTION_STARTERS = [
  { label: "Nature", text: "Is it alive?" },
  { label: "Origin", text: "Was it made by people?" },
  { label: "Function", text: "Is it mainly used for " },
  { label: "Location", text: "Would you normally find it outdoors?" },
  { label: "Material", text: "Is it mostly made of " },
  { label: "Time", text: "Did people use it hundreds of years ago?" },
  { label: "Size", text: "Is it bigger than a person?" },
];
