export type Chapter = { id: string; title: string; content: string };
export type Character = { id: string; name: string; age: string; description: string; backstory?: string; personality?: string; goals?: string; voice?: string; relationships?: string };
export type WorldNote = { id: string; title: string; content: string };
export type TimelineEvent = { id: string; date: string; title: string; description: string };
export type StudioData = { title: string; chapters: Chapter[]; characters: Character[]; world: WorldNote[]; timeline: TimelineEvent[] };
