import React, { useEffect, useRef } from 'react';
import { parsePhone, PHONE_HINT } from '../utils/phone';

/**
 * Phone field that tidies itself to "0917 123 4567" when the agent leaves it, and stops
 * the form if it isn't a number (a surname, an Ad ID, a missing digit).
 * `original` is the value already stored: an old booking's odd number never blocks a save
 * unless the agent changes it. `onChange` receives an event, like a plain input.
 */
export default function PhoneInput({ name, value, onChange, original, required, placeholder = '0917 123 4567 or N/A' }) {
  const ref = useRef(null);
  const text = value || '';
  const unchanged = original !== undefined && text.trim() === String(original || '').trim();
  const { value: tidy, error } = unchanged ? {} : parsePhone(text);

  useEffect(() => { ref.current?.setCustomValidity(error ? `The number ${error}` : ''); }, [error]);

  return (
    <input
      ref={ref}
      type="tel"
      name={name}
      value={text}
      onChange={onChange}
      onBlur={() => { if (tidy && tidy !== text) onChange({ target: { name, value: tidy, type: 'tel' } }); }}
      placeholder={placeholder}
      title={PHONE_HINT}
      maxLength={40}
      required={required}
    />
  );
}
