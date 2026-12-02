import type { FormEvent, InvalidEvent } from "react";

type ValidatableField = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function getValidatableField(target: EventTarget | null): ValidatableField | null {
  if (
    target instanceof HTMLInputElement
    || target instanceof HTMLSelectElement
    || target instanceof HTMLTextAreaElement
  ) {
    return target;
  }
  return null;
}

export function setPortugueseValidationMessage(event: InvalidEvent<HTMLFormElement>) {
  const field = getValidatableField(event.target);
  if (!field) return;

  if (field.validity.valueMissing) {
    const message = field instanceof HTMLInputElement && (field.type === "checkbox" || field.type === "radio")
      ? "Marque esta opção para continuar."
      : "Preencha este campo.";
    field.setCustomValidity(message);
    return;
  }

  if (field.validity.typeMismatch && field instanceof HTMLInputElement && field.type === "email") {
    field.setCustomValidity("Informe um e-mail válido.");
    return;
  }

  if (field.validity.tooShort && field instanceof HTMLInputElement) {
    field.setCustomValidity(`Use pelo menos ${field.minLength} caracteres.`);
    return;
  }

  if (field.validity.tooLong && field instanceof HTMLInputElement) {
    field.setCustomValidity(`Use no máximo ${field.maxLength} caracteres.`);
    return;
  }

  if (field.validity.patternMismatch) {
    field.setCustomValidity("Confira o formato informado.");
    return;
  }

  field.setCustomValidity("Confira o valor informado.");
}

export function clearPortugueseValidationMessage(event: FormEvent<HTMLFormElement>) {
  getValidatableField(event.target)?.setCustomValidity("");
}
