import '@testing-library/jest-dom/vitest';

// jsdom has <dialog> but not its modal methods; open/close it the way a browser shows it
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
  this.open = true;
};
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
  this.open = false;
};
