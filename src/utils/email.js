// The team rule: an email is a real address (with @) or "N/A" when the client gave none
export const EMAIL_HINT = 'Enter a valid email (with @) or N/A';
export const EMAIL_INPUT_PATTERN = '^\\s*([^\\s@]+@[^\\s@]+\\.[^\\s@]+|[Nn]/?[Aa])\\s*$';
export const isValidEmailOrNA = (v) => new RegExp(EMAIL_INPUT_PATTERN).test(v || '');
export const tidyEmail = (v) => (/^\s*n\/?a\s*$/i.test(v || '') ? 'N/A' : String(v || '').trim());
