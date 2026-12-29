import type {Edit} from './files';

// `edit` is a proposed file change, shown as a diff in the history.
export type Message = {role: 'user' | 'assistant'; content: string; edit?: Edit};
