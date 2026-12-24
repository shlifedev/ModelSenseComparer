// Shareable URL hash encoding/decoding (zero external deps, works on file:// too)

function toBase64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export function encodeCodeSync(code) {
  const utf8 = new TextEncoder().encode(code);
  return 'u_' + toBase64Url(utf8);
}

export function decodeCodeSync(token) {
  if (!token) return null;
  if (token.startsWith('u_')) {
    const bytes = fromBase64Url(token.slice(2));
    return new TextDecoder().decode(bytes);
  }
  return null;
}

export async function encodeCodeForUrl(code) {
  const utf8 = new TextEncoder().encode(code);
  if (typeof CompressionStream !== 'undefined' && utf8.length > 180) {
    try {
      const cs = new CompressionStream('deflate-raw');
      const writer = cs.writable.getWriter();
      writer.write(utf8);
      writer.close();
      const buf = await new Response(cs.readable).arrayBuffer();
      const deflated = new Uint8Array(buf);
      if (deflated.length < utf8.length) {
        return 'z_' + toBase64Url(deflated);
      }
    } catch {
      // fall through to uncompressed base64url
    }
  }
  return 'u_' + toBase64Url(utf8);
}

export async function decodeCodeFromUrlHash() {
  const hash = window.location.hash || '';
  const m = hash.match(/(?:^|[#&])code=([^&]+)/);
  if (!m) return null;
  const raw = decodeURIComponent(m[1]);
  try {
    if (raw.startsWith('u_')) {
      return decodeCodeSync(raw);
    }
    if (raw.startsWith('z_') && typeof DecompressionStream !== 'undefined') {
      const bytes = fromBase64Url(raw.slice(2));
      const ds = new DecompressionStream('deflate-raw');
      const writer = ds.writable.getWriter();
      writer.write(bytes);
      writer.close();
      const buf = await new Response(ds.readable).arrayBuffer();
      return new TextDecoder().decode(new Uint8Array(buf));
    }
  } catch {
    return null;
  }
  return null;
}

export async function buildShareUrl(code) {
  const encoded = await encodeCodeForUrl(code);
  const url = new URL(window.location.href);
  url.searchParams.delete('demo');
  url.searchParams.delete('verify');
  url.hash = `code=${encoded}`;
  return url.toString();
}

export async function copyTextWithFallback(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // file:// often blocks navigator.clipboard; use fallback textarea
    }
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
