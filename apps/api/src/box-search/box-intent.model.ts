/** A box as the model sees it: what it is for, never a price, stock or contents. */
export interface BoxForModel {
  urlName: string;
  title: string;
  description: string;
  fixedParticipants: number | null;
}

/**
 * Turns the shopper's text into a raw intent. A port, so the service is
 * tested with a fake and the provider can change; the answer is `unknown`
 * because nothing from a model is trusted until `parseIntent` checks it.
 */
export interface BoxIntentModel {
  intent(text: string, boxes: BoxForModel[]): Promise<unknown>;
}

export const BOX_INTENT_MODEL = Symbol('BOX_INTENT_MODEL');

/** Thrown when there is no model to ask (no key); the service answers 503. */
export class ModelUnavailableError extends Error {
  constructor() {
    super('No model configured');
  }
}

/** Stands in when `GEMINI_API_KEY` is missing, so the API starts without it. */
export class NoBoxIntentModel implements BoxIntentModel {
  intent(): Promise<unknown> {
    return Promise.reject(new ModelUnavailableError());
  }
}
