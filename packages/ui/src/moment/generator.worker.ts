import { generateMatchMoment } from '@pk/bots';
import type { MomentSetup } from '@pk/core';

/** The slice of the worker scope used here; the project is typed for pages, not workers. */
interface WorkerScope {
  onmessage: ((event: MessageEvent<MomentSetup>) => void) | null;
  postMessage(message: MomentSetup): void;
}

const scope = globalThis as unknown as WorkerScope;

scope.onmessage = ({ data }) => scope.postMessage(generateMatchMoment(data).setup);
