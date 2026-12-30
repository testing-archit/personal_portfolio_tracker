// The server speaks base64url text; the browser's passkey functions want bytes.
const bytes = (text: string) => Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (letter) => letter.charCodeAt(0));
const text = (buffer: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buffer))).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");

type Listed = { id: string; type: "public-key" }[];
/* eslint-disable @typescript-eslint/no-explicit-any -- the shapes are the WebAuthn standard's own. */
const inner = (options: any) => options.publicKey ?? options;
const ids = (list?: Listed) => list?.map((item) => ({ ...item, id: bytes(item.id) }));

export async function createPasskey(options: unknown) {
  const ask = inner(options);
  const made = (await navigator.credentials.create({ publicKey: { ...ask, challenge: bytes(ask.challenge), user: { ...ask.user, id: bytes(ask.user.id) }, excludeCredentials: ids(ask.excludeCredentials) } })) as PublicKeyCredential;
  const answer = made.response as AuthenticatorAttestationResponse;
  return { id: made.id, rawId: text(made.rawId), type: made.type, clientExtensionResults: made.getClientExtensionResults(), response: { clientDataJSON: text(answer.clientDataJSON), attestationObject: text(answer.attestationObject), transports: answer.getTransports?.() ?? [] } };
}

export async function askPasskey(options: unknown) {
  const ask = inner(options);
  const used = (await navigator.credentials.get({ publicKey: { ...ask, challenge: bytes(ask.challenge), allowCredentials: ids(ask.allowCredentials) } })) as PublicKeyCredential;
  const answer = used.response as AuthenticatorAssertionResponse;
  return { id: used.id, rawId: text(used.rawId), type: used.type, clientExtensionResults: used.getClientExtensionResults(), response: { clientDataJSON: text(answer.clientDataJSON), authenticatorData: text(answer.authenticatorData), signature: text(answer.signature), userHandle: answer.userHandle ? text(answer.userHandle) : undefined } };
}
